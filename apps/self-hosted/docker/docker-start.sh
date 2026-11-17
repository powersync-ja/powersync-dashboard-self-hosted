#!/bin/sh
# Starts the Self-hosted Dashboard: validates configuration, renders the nginx config and the
# public runtime config into the writable /tmp/nginx, then runs nginx in the foreground.
#
# Configuration (see apps/self-hosted/docker/README.md):
#   POWERSYNC_ADMIN_URL          required  Internal URL of the Service API, used only by the proxy.
#   POWERSYNC_CLIENT_URL         required  Public URL client SDKs connect to; shown in the browser.
#   POWERSYNC_ADMIN_TOKEN_FILE   one of    File holding the dashboard's dedicated Service token.
#   POWERSYNC_ADMIN_TOKEN        these     The token itself; used only when no _FILE is set.
#   POWERSYNC_ADMIN_CA_FILE      optional  CA bundle for an https Service; defaults to the system's.
#   POWERSYNC_SKIP_SERVICE_VERSION_CHECK
#                                optional  `true` runs against a Service below the Minimum Service
#                                          Version, untested; `false` by default.
#
# Never print the token: every message below names the variable, not its value.

set -eu
umask 077

RUNTIME_DIR=/tmp/nginx
TEMPLATE=/etc/nginx/dashboard/dashboard.conf.template
DEFAULT_CA_FILE=/etc/ssl/certs/ca-certificates.crt

fail() {
  echo "dashboard: $*" >&2
  echo "dashboard: startup aborted." >&2
  exit 1
}

# Rejects anything but a single-line http(s) URL with a host, an optional port and an optional
# path, so the value is safe to render into nginx config and into JavaScript.
require_url() {
  name=$1
  value=$2
  [ -n "$value" ] || fail "$name is required."
  if [ "$(printf '%s' "$value" | wc -l)" -ne 0 ] ||
    ! printf '%s' "$value" | grep -Eq '^https?://([A-Za-z0-9.-]+|\[[0-9A-Fa-f:.]+\])(:[0-9]{1,5})?(/[A-Za-z0-9._~%/-]*)?$'; then
    fail "$name must be an http:// or https:// URL with no query string, fragment or credentials."
  fi
}

# --- URLs -------------------------------------------------------------------------------------

admin_url=${POWERSYNC_ADMIN_URL:-}
client_url=${POWERSYNC_CLIENT_URL:-}
require_url POWERSYNC_ADMIN_URL "$admin_url"
require_url POWERSYNC_CLIENT_URL "$client_url"
# Route paths are appended to the admin URL, so drop a trailing slash.
admin_url=${admin_url%/}

# --- Service address --------------------------------------------------------------------------
# nginx resolves the Service's host name per request instead of once at startup, so the dashboard
# starts, and serves its troubleshooting screen, while the host does not resolve (its container is
# stopped or not yet created), and follows the Service when its address changes. nginx's resolver
# reads neither /etc/hosts nor the search domains, so both are applied here, once.

scheme=${admin_url%%://*}
rest=${admin_url#*://}
authority=${rest%%/*}
service_path=${rest#"$authority"}
case $authority in
  \[*) service_host="${authority%%]*}]" ;;
  *) service_host=${authority%%:*} ;;
esac
service_port=${authority#"$service_host"}
service_port=${service_port#:}

# The Host header and TLS name the Service has always been sent: the host as written, with the
# port unless it is the scheme's default.
case "$scheme:$service_port" in
  http: | http:80 | https: | https:443) service_host_header=$service_host ;;
  *) service_host_header=$service_host:$service_port ;;
esac

# Wraps an IPv6 address in brackets, as a URL and nginx's `resolver` take it.
bracket_ipv6() {
  case $1 in
    *:*) echo "[$1]" ;;
    *) echo "$1" ;;
  esac
}

needs_resolver=false
resolves_now=true
if printf '%s' "$service_host" | grep -Eq '^(\[.*\]|[0-9]+(\.[0-9]+){3})$'; then
  connect_host=$service_host
else
  # A name in /etc/hosts (localhost, --add-host, Kubernetes hostAliases) is fixed for the
  # container's life, so connect to its address.
  hosts_address=$(awk -v name="$service_host" '
    BEGIN { name = tolower(name) }
    /^[[:space:]]*(#|$)/ { next }
    $1 !~ /%/ { for (i = 2; i <= NF && $i !~ /^#/; i++) if (tolower($i) == name) { print $1; exit } }
  ' /etc/hosts 2>/dev/null || true)
  if [ -n "$hosts_address" ]; then
    connect_host=$(bracket_ipv6 "$hosts_address")
  else
    # A short name such as Kubernetes' `powersync` only resolves with a search domain. Pick the
    # first candidate that resolves now, in the order the system resolver would try them. If none
    # does yet, keep the name as written: Docker's DNS answers Compose service names as they are.
    needs_resolver=true
    name=${service_host%.}
    connect_host=$name
    ndots=$(awk '$1 == "options" { for (i = 2; i <= NF; i++) if ($i ~ /^ndots:[0-9]+$/) n = substr($i, 7) }
      END { print (n == "" ? 1 : n) }' /etc/resolv.conf 2>/dev/null || echo 1)
    search=$(awk '$1 == "search" || $1 == "domain" { s = ""; for (i = 2; i <= NF; i++) s = s " " $i } END { print s }' \
      /etc/resolv.conf 2>/dev/null || true)
    resolves_now=false
    candidates=""
    if [ "$name" = "$service_host" ]; then
      for domain in $search; do candidates="$candidates $name.${domain%.}"; done
    fi
    if [ "$(printf '%s' "$name" | tr -cd . | wc -c)" -ge "$ndots" ]; then
      candidates="$name $candidates"
    else
      candidates="$candidates $name"
    fi
    for candidate in $candidates; do
      if timeout 3 getent hosts "$candidate." >/dev/null 2>&1; then
        connect_host=$candidate
        resolves_now=true
        break
      fi
    done
  fi
fi
service_url=$scheme://$connect_host${service_port:+:$service_port}$service_path

resolver=""
if [ "$needs_resolver" = true ]; then
  # The container's own nameservers: Docker's 127.0.0.11, or the cluster DNS in Kubernetes. nginx
  # cannot use an IPv6 address with a zone index.
  for nameserver in $(awk '$1 == "nameserver" && $2 !~ /%/ { print $2 }' /etc/resolv.conf 2>/dev/null || true); do
    resolver="$resolver $(bracket_ipv6 "$nameserver")"
  done
  [ -n "$resolver" ] ||
    fail "/etc/resolv.conf names no nameserver to resolve the host in POWERSYNC_ADMIN_URL; use an IP address or a name in /etc/hosts."
  # `valid` caps how long an answer is kept, below the TTL of 600s Docker's DNS gives, so a
  # recreated Service container is found again within seconds.
  resolver="resolver$resolver valid=10s;"
fi

# --- Token ------------------------------------------------------------------------------------
# Precedence: POWERSYNC_ADMIN_TOKEN_FILE wins. POWERSYNC_ADMIN_TOKEN is the fallback, used only
# when no file is configured; setting both logs a warning and ignores the variable.

token_file=${POWERSYNC_ADMIN_TOKEN_FILE:-}
if [ -n "$token_file" ]; then
  if [ -n "${POWERSYNC_ADMIN_TOKEN:-}" ]; then
    echo "dashboard: both POWERSYNC_ADMIN_TOKEN_FILE and POWERSYNC_ADMIN_TOKEN are set; using POWERSYNC_ADMIN_TOKEN_FILE." >&2
  fi
  # Docker creates a directory for a bind mount whose source does not exist, so a mistyped host
  # path arrives as an empty directory rather than a missing file.
  [ ! -d "$token_file" ] ||
    fail "POWERSYNC_ADMIN_TOKEN_FILE names a directory. If it is a bind mount, its source file does not exist on the host: Docker creates a directory in its place."
  [ -f "$token_file" ] || fail "POWERSYNC_ADMIN_TOKEN_FILE does not name a file."
  [ -r "$token_file" ] || fail "POWERSYNC_ADMIN_TOKEN_FILE is not readable by the dashboard user (uid $(id -u))."
  token=$(cat "$token_file") || fail "POWERSYNC_ADMIN_TOKEN_FILE could not be read."
  token_source=POWERSYNC_ADMIN_TOKEN_FILE
elif [ -n "${POWERSYNC_ADMIN_TOKEN:-}" ]; then
  token=$POWERSYNC_ADMIN_TOKEN
  token_source=POWERSYNC_ADMIN_TOKEN
else
  fail "Set POWERSYNC_ADMIN_TOKEN_FILE (recommended) or POWERSYNC_ADMIN_TOKEN to the dashboard's Service token."
fi
# The process environment is inherited by nginx; keep the token out of it.
unset POWERSYNC_ADMIN_TOKEN

# A secret file usually ends in a newline, which command substitution already dropped; drop a
# Windows line ending too.
token=${token%"$(printf '\r')"}
[ -n "$token" ] || fail "$token_source is empty."
# The token is rendered into a double-quoted nginx string and sent as a header, so allow printable
# ASCII except space, ", \ and $. Counting the characters left after deleting the allowed ones
# also catches embedded newlines.
if [ "$(printf '%s' "$token" | LC_ALL=C tr -d '\041\043\045-\133\135-\176' | wc -c)" -ne 0 ]; then
  fail "$token_source contains characters the dashboard cannot send: use printable ASCII without spaces, quotes, backslashes or \$."
fi

# --- CA bundle --------------------------------------------------------------------------------

ca_file=${POWERSYNC_ADMIN_CA_FILE:-$DEFAULT_CA_FILE}
printf '%s' "$ca_file" | grep -Eqx '/[A-Za-z0-9._/-]+' || fail "POWERSYNC_ADMIN_CA_FILE must be an absolute path."
[ -r "$ca_file" ] || fail "POWERSYNC_ADMIN_CA_FILE is not a readable file."

# --- Service version check --------------------------------------------------------------------

skip_version_check=${POWERSYNC_SKIP_SERVICE_VERSION_CHECK:-false}
case $skip_version_check in
  true | false) ;;
  *) fail "POWERSYNC_SKIP_SERVICE_VERSION_CHECK must be true or false." ;;
esac

# --- Render -----------------------------------------------------------------------------------

mkdir -p "$RUNTIME_DIR/conf.d" "$RUNTIME_DIR/www" \
  "$RUNTIME_DIR/client_temp" "$RUNTIME_DIR/proxy_temp" "$RUNTIME_DIR/fastcgi_temp" \
  "$RUNTIME_DIR/uwsgi_temp" "$RUNTIME_DIR/scgi_temp" ||
  fail "Could not create $RUNTIME_DIR. With a read-only root filesystem, mount a writable volume (e.g. tmpfs) at /tmp."

# The single quotes are deliberate: envsubst takes the list of variables to substitute.
# shellcheck disable=SC2016
SERVICE_URL=$service_url SERVICE_HOST_HEADER=$service_host_header SERVICE_SSL_NAME=$service_host \
  SERVICE_RESOLVER=$resolver POWERSYNC_ADMIN_CA_FILE=$ca_file \
  envsubst '${SERVICE_URL} ${SERVICE_HOST_HEADER} ${SERVICE_SSL_NAME} ${SERVICE_RESOLVER} ${POWERSYNC_ADMIN_CA_FILE}' \
  <"$TEMPLATE" >"$RUNTIME_DIR/conf.d/dashboard.conf"

printf 'proxy_set_header Authorization "Bearer %s";\n' "$token" >"$RUNTIME_DIR/service-token.conf"
unset token

# Only public values reach the browser. Both are validated above, so they need no escaping.
printf 'window.__POWERSYNC_DASHBOARD_CONFIG__ = Object.freeze({ "clientUrl": "%s", "skipServiceVersionCheck": %s });\n' \
  "$client_url" "$skip_version_check" >"$RUNTIME_DIR/www/runtime-config.js"

echo "dashboard: proxying to the Service at $admin_url; token from $token_source." >&2
if [ "$skip_version_check" = true ]; then
  echo "dashboard: POWERSYNC_SKIP_SERVICE_VERSION_CHECK is set; an unsupported Service version runs untested." >&2
fi
if [ "$connect_host" != "$service_host" ]; then
  echo "dashboard: connecting to the Service host $service_host as $connect_host." >&2
elif [ "$resolves_now" = false ]; then
  echo "dashboard: the Service host $service_host does not resolve yet; Service requests answer 502 until it does." >&2
fi

exec nginx -e stderr -c /etc/nginx/nginx.conf
