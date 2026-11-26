#!/usr/bin/env bash
# Container tests for the Self-hosted Dashboard image: the Service allowlist, the
# same-origin check on mutating routes, token handling, resolving the Service's host, configuration
# errors, and running as non-root on a read-only root filesystem.
#
#   apps/self-hosted/docker/test/container-test.sh
#
# Builds the image unless IMAGE names one already built. Needs docker and curl.

# `$([ "$method" = POST ] && echo --data '{}')` deliberately splits into curl arguments; an empty
# array would trip `set -u` in the bash 3.2 macOS ships.
# shellcheck disable=SC2046

set -euo pipefail

DOCKER_DIR=$(cd "$(dirname "$0")/.." && pwd)
REPO_ROOT=$(cd "$DOCKER_DIR/../../.." && pwd)
IMAGE=${IMAGE:-}
NGINX_IMAGE=nginx:1.31.9-alpine
PREFIX=psd-test-$$
NETWORK=$PREFIX-net
MOCK=$PREFIX-service
TOKEN='dashboard-token_9f8e+/=:abc'
ENV_TOKEN='env-token_1234567890'
WORK=$(mktemp -d)
FAILURES=0
PASSES=0

cleanup() {
  docker ps -aq --filter "name=^$PREFIX-" | xargs docker rm -f >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

pass() {
  PASSES=$((PASSES + 1))
  echo "  ok    $1"
}

fail() {
  FAILURES=$((FAILURES + 1))
  echo "  FAIL  $1" >&2
  [ $# -lt 2 ] || echo "        $2" >&2
}

# The hardened run flags every dashboard container uses.
HARDENED=(--read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges)

# Starts a dashboard container and prints its published host port.
start_dashboard() {
  local name=$1
  shift
  docker run -d --name "$PREFIX-$name" --network "$NETWORK" -p 127.0.0.1::8080 "${HARDENED[@]}" "$@" "$IMAGE" >/dev/null
  local port=""
  for _ in $(seq 1 50); do
    port=$(docker port "$PREFIX-$name" 8080/tcp 2>/dev/null | head -1 | sed 's/.*://') || true
    if [ -n "$port" ] && curl -s -o /dev/null "http://127.0.0.1:$port/"; then
      echo "$port"
      return 0
    fi
    sleep 0.2
  done
  echo "dashboard $name did not start:" >&2
  docker logs "$PREFIX-$name" >&2 || true
  return 1
}

# request METHOD PATH [curl args...]: sets STATUS, BODY and HEADERS. Responses are kept in
# $WORK/responses for the token check at the end, except the mock Service's echoes, which repeat
# the Authorization header the Service received by design.
request() {
  local method=$1 path=$2
  shift 2
  local method_args=(-X "$method")
  # `-X HEAD` would wait for a body that never comes.
  [ "$method" != HEAD ] || method_args=(--head)
  STATUS=$(curl -s --path-as-is "${method_args[@]}" -D "$WORK/headers" -o "$WORK/body" -w '%{http_code}' \
    "$@" "http://127.0.0.1:$PORT$path")
  HEADERS=$(cat "$WORK/headers")
  BODY=$(cat "$WORK/body")
  [[ "$BODY" == *'"authorization":"'* ]] || printf '%s\n%s\n' "$HEADERS" "$BODY" >>"$WORK/responses"
}

expect_status() {
  local label=$1 expected=$2
  if [ "$STATUS" = "$expected" ]; then pass "$label"; else fail "$label" "expected $expected, got $STATUS: $BODY"; fi
}

expect_body() {
  local label=$1 needle=$2
  if [[ "$BODY" == *"$needle"* ]]; then pass "$label"; else fail "$label" "body lacks '$needle': $BODY"; fi
}

expect_no_body() {
  local label=$1 needle=$2
  if [[ "$BODY" != *"$needle"* ]]; then pass "$label"; else fail "$label" "body contains '$needle'"; fi
}

expect_header() {
  local label=$1 pattern=$2
  if grep -qi "$pattern" <<<"$HEADERS"; then pass "$label"; else fail "$label" "no header matching '$pattern'"; fi
}

expect_no_header() {
  local label=$1 pattern=$2
  if ! grep -qi "$pattern" <<<"$HEADERS"; then pass "$label"; else fail "$label" "header matching '$pattern' present"; fi
}

# expect_startup_failure LABEL MESSAGE [docker run args...]: the container must exit non-zero,
# say MESSAGE, and never print a token.
expect_startup_failure() {
  local label=$1 message=$2
  shift 2
  local output code=0
  output=$(docker run --rm --network "$NETWORK" "${HARDENED[@]}" "$@" "$IMAGE" 2>&1) || code=$?
  if [ "$code" -eq 0 ]; then
    fail "$label" "container started"
  elif [[ "$output" != *"$message"* ]]; then
    fail "$label" "output lacks '$message': $output"
  elif [[ "$output" == *"$TOKEN"* || "$output" == *"$ENV_TOKEN"* ]]; then
    fail "$label" "output contains the token"
  else
    pass "$label"
  fi
}

# --- Setup ------------------------------------------------------------------------------------

if [ -z "$IMAGE" ]; then
  IMAGE=powersync-self-hosted-dashboard:test
  echo "Building $IMAGE"
  docker build -q -f "$DOCKER_DIR/Dockerfile" -t "$IMAGE" "$REPO_ROOT" >/dev/null
fi

docker network create "$NETWORK" >/dev/null
# The alias stands in for a Kubernetes Service's fully qualified name, for the search-domain test.
docker run -d --name "$MOCK" --network "$NETWORK" --network-alias "$PREFIX-short.svc.cluster.test" \
  -v "$DOCKER_DIR/test/mock-service.conf:/etc/nginx/conf.d/default.conf:ro" "$NGINX_IMAGE" >/dev/null

# A secret file as an orchestrator mounts it: trailing newline, readable by the nginx user.
printf '%s\n' "$TOKEN" >"$WORK/token"
chmod 644 "$WORK/token"
SECRET=(-v "$WORK/token:/run/secrets/powersync_admin_token:ro" -e POWERSYNC_ADMIN_TOKEN_FILE=/run/secrets/powersync_admin_token)
CONFIG=(-e "POWERSYNC_ADMIN_URL=http://$MOCK:8080/" -e POWERSYNC_CLIENT_URL=https://sync.example.com)

# Both token sources are set, to check the file wins.
PORT=$(start_dashboard main "${CONFIG[@]}" "${SECRET[@]}" -e "POWERSYNC_ADMIN_TOKEN=$ENV_TOKEN")

# --- Allowlisted routes -----------------------------------------------------------------------

echo "Allowlisted routes"

for route in 'POST /api/admin/v1/diagnostics' 'POST /api/admin/v1/schema' 'POST /api/admin/v1/validate' \
  'GET /api/sync-rules/v1/current'; do
  method=${route%% *}
  path=${route#* }
  request "$method" "$path" -H 'Authorization: Bearer browser-token' -H 'Cookie: session=gateway' \
    -H 'Content-Type: application/json' $([ "$method" = POST ] && echo --data '{}')
  expect_status "$route is forwarded" 200
  expect_body "$route reaches the same Service path" "\"method\":\"$method\",\"uri\":\"$path\""
  expect_body "$route carries the token from the file, not the browser's" "\"authorization\":\"Bearer $TOKEN\""
  expect_body "$route drops the browser's cookies" '"cookie":""'
  expect_body "$route sends the Service's own host" "\"host\":\"$MOCK:8080\""
  expect_no_header "$route drops the Service's CORS header" '^access-control-allow-origin'
  expect_header "$route is not cached" '^cache-control: no-store'
done

for route in 'POST /api/sync-rules/v1/deploy' 'POST /api/admin/v1/reprocess'; do
  path=${route#* }
  request POST "$path" -H 'Sec-Fetch-Site: same-origin' -H 'Content-Type: application/json' --data '{}'
  expect_status "$route is forwarded from the same origin" 200
  expect_body "$route reaches the same Service path" "\"method\":\"POST\",\"uri\":\"$path\""
  expect_body "$route carries the token" "\"authorization\":\"Bearer $TOKEN\""
done

for probe in startup liveness readiness; do
  request GET "/api/probes/$probe" -H 'Authorization: Bearer browser-token'
  expect_status "GET /api/probes/$probe is forwarded" 200
  expect_body "GET /api/probes/$probe reaches the Service probe" "\"uri\":\"/probes/$probe\""
  expect_body "GET /api/probes/$probe is sent without any token" '"authorization":""'
done

request GET /api/sync-rules/v1/current -H 'X-Mock-Status: 422'
expect_status "a Service error keeps its status" 422
expect_body "a Service error keeps its body" '"code":"PSYNC_S4104"'

# --- Rejected routes --------------------------------------------------------------------------

echo "Rejected routes"

for route in \
  'GET /api/admin/v1/diagnostics' 'PUT /api/admin/v1/diagnostics' 'OPTIONS /api/admin/v1/diagnostics' \
  'POST /api/sync-rules/v1/current' 'HEAD /api/sync-rules/v1/current' 'DELETE /api/sync-rules/v1/current' \
  'GET /api/sync-rules/v1/deploy' 'GET /api/admin/v1/reprocess' 'POST /api/probes/liveness' \
  'POST /api/admin/v1/execute-sql' 'GET /api/admin/v1/execute-sql' 'POST /api/admin/v1/%65xecute-sql' \
  'POST /api/sync-rules/v1/validate' 'POST /api/sync-rules/v1/reprocess' \
  'POST /api/admin/v1/diagnostics/' 'POST /API/admin/v1/diagnostics' 'POST /Api/admin/v1/execute-sql' \
  'POST /api/admin/v1/../v1/execute-sql' 'GET /api/probes/../admin/v1/execute-sql' \
  'GET /api' 'GET /api/' 'GET /api/unknown' 'POST /api/sync/stream' 'GET /api/write-checkpoint2.json'; do
  method=${route%% *}
  path=${route#* }
  request "$method" "$path" -H 'Sec-Fetch-Site: same-origin' -H 'Content-Type: application/json' \
    $([ "$method" = POST ] && echo --data '{}')
  expect_status "$route is a 404" 404
  if [ "$method" != HEAD ]; then
    expect_body "$route gets the proxy's error, not the SPA or the Service" DASHBOARD_PROXY_ROUTE_NOT_ALLOWED
  fi
done

# Service routes outside /api are the SPA, never proxied.
for path in /probes/liveness /sync/stream /write-checkpoint2.json; do
  request GET "$path"
  expect_no_body "GET $path is not proxied" '"uri"'
done

# --- Same-origin check on mutating routes ----------------------------------------------------

echo "Same-origin check"

origin="http://127.0.0.1:$PORT"
for path in /api/sync-rules/v1/deploy /api/admin/v1/reprocess; do
  while IFS='|' read -r expected label sec_fetch_site origin_header; do
    args=(-H 'Content-Type: application/json' --data '{}')
    [ -z "$sec_fetch_site" ] || args+=(-H "Sec-Fetch-Site: $sec_fetch_site")
    [ -z "$origin_header" ] || args+=(-H "Origin: $origin_header")
    request POST "$path" "${args[@]}"
    expect_status "POST $path $label" "$expected"
    if [ "$expected" = 403 ]; then
      expect_body "POST $path $label gets the proxy's error" DASHBOARD_PROXY_CROSS_ORIGIN_REJECTED
    fi
  done <<EOF
200|with Sec-Fetch-Site: same-origin is allowed|same-origin|
200|with a matching Origin and no Sec-Fetch-Site is allowed||$origin
200|with a matching https Origin behind a TLS gateway is allowed||https://127.0.0.1:$PORT
200|with a matching Origin in another letter case is allowed||HTTP://127.0.0.1:$PORT
403|with neither header is rejected||
403|with Sec-Fetch-Site: cross-site is rejected, whatever the Origin|cross-site|$origin
403|with Sec-Fetch-Site: same-site is rejected|same-site|
403|with Sec-Fetch-Site: none is rejected|none|
403|with another Origin is rejected||https://attacker.example
403|with an Origin on another port is rejected||http://127.0.0.1:1
403|with an Origin that only starts with the host is rejected||http://127.0.0.1:$PORT.attacker.example
403|with Origin: null is rejected||null
EOF
done

request POST /api/admin/v1/diagnostics -H 'Sec-Fetch-Site: cross-site' -H 'Content-Type: application/json' --data '{}'
expect_status "a cross-site read-only POST is forwarded (CORS keeps its response unreadable)" 200

# --- SPA --------------------------------------------------------------------------------------

echo "SPA"

for path in / /instance/health /instance/sync-streams /instance/client-sdk-setup /instance/write-endpoint /instance/settings; do
  request GET "$path"
  expect_status "GET $path serves the SPA" 200
  expect_body "GET $path is index.html" '<meta name="description" content="PowerSync Self-hosted Dashboard"'
done
expect_header "the SPA is revalidated on every load" '^cache-control: no-cache'
expect_header "the SPA cannot be framed" '^x-frame-options: DENY'
expect_header "the SPA sets frame-ancestors" "^content-security-policy: frame-ancestors 'none'"

# The entry script index.html loads, whatever its content hash.
asset=$(printf '%s' "$BODY" | grep -Eo '/assets/[^"]+\.js' | head -1)
request GET "$asset"
expect_status "a built asset is served" 200
expect_header "a built asset is cached" '^cache-control: public, max-age=31536000, immutable'

request GET /__powersync-diagnostics/index.html
expect_status "the embedded DevTools page is served" 200
expect_header "DevTools can be framed by the dashboard" '^x-frame-options: SAMEORIGIN'
expect_header "DevTools allows only same-origin ancestors" "^content-security-policy: frame-ancestors 'self'"

request GET /__powersync-diagnostics/missing.js
expect_status "missing DevTools files do not load the SPA" 404

request GET /assets/missing-chunk.js
expect_status "a missing asset is a 404, not the SPA" 404

# The SPA shows the version the image is labelled with, a dev build's included; an image built
# without a VERSION shows package.json's.
version=$(docker inspect -f '{{ index .Config.Labels "org.opencontainers.image.version" }}' "$IMAGE")
if [ -z "$version" ]; then
  version=$(sed -nE 's/^  "version": "([^"]+)".*/\1/p' "$REPO_ROOT/apps/self-hosted/package.json")
fi
if docker exec "$PREFIX-main" grep -rqF "$version" /usr/share/nginx/html/assets; then
  pass "the SPA shows the image's version ($version)"
else
  fail "the SPA shows the image's version ($version)" "no built asset contains it"
fi

request GET /runtime-config.js
expect_status "the runtime config is served" 200
expect_body "the runtime config has the public client URL" '"clientUrl": "https://sync.example.com"'
expect_body "the runtime config checks the Service version by default" '"skipServiceVersionCheck": false'
expect_no_body "the runtime config has no admin URL" "$MOCK"
expect_header "the runtime config is not cached" '^cache-control: no-store'

# --- Container --------------------------------------------------------------------------------

echo "Container"

license=$(docker inspect -f '{{ index .Config.Labels "org.opencontainers.image.licenses" }}' "$IMAGE")
if [ "$license" = Apache-2.0 ]; then
  pass "the image declares its Apache-2.0 license"
else
  fail "the image declares its Apache-2.0 license" "got '$license'"
fi
license_file="$REPO_ROOT/LICENSE.public"
[ -f "$license_file" ] || license_file="$REPO_ROOT/LICENSE"
if docker exec "$PREFIX-main" cat /usr/share/licenses/powersync-dashboard/LICENSE >"$WORK/LICENSE" &&
  cmp -s "$license_file" "$WORK/LICENSE"; then
  pass "the image includes the complete dashboard license"
else
  fail "the image includes the complete dashboard license" "missing or different from $license_file"
fi

uid=$(docker exec "$PREFIX-main" id -u)
if [ "$uid" != 0 ]; then pass "nginx runs as non-root (uid $uid)"; else fail "nginx runs as non-root"; fi
if [ "$(docker inspect -f '{{.HostConfig.ReadonlyRootfs}}' "$PREFIX-main")" = true ]; then
  pass "the container runs with a read-only root filesystem"
else
  fail "the container runs with a read-only root filesystem"
fi
if docker exec "$PREFIX-main" sh -c 'tr "\0" "\n" </proc/1/environ' | grep -q "$ENV_TOKEN"; then
  fail "the token variable is removed from nginx's environment"
else
  pass "the token variable is removed from nginx's environment"
fi

# Neither authentication, telemetry, nor customer-stack observability: no such directives or
# dynamic modules in the effective configuration.
config=$(docker exec "$PREFIX-main" nginx -T -q -e stderr -c /etc/nginx/nginx.conf 2>/dev/null)
forbidden=$(grep -nE '^\s*(auth_basic|auth_request|auth_jwt|satisfy|load_module|otel_|opentelemetry|stub_status|vhost_traffic_status|mirror|js_|perl)\b' <<<"$config" || true)
if [ -z "$forbidden" ]; then
  pass "the configuration adds no authentication, telemetry or observability"
else
  fail "the configuration adds no authentication, telemetry or observability" "$forbidden"
fi

# --- Image layers -----------------------------------------------------------------------------

echo "Image layers"

# Nothing that could hold a credential reaches the image: no registry config, env file, source
# control or dependency tree, and no token in any file or build step.
docker create --name "$PREFIX-layers" "$IMAGE" >/dev/null
docker export "$PREFIX-layers" >"$WORK/rootfs.tar"
leaked=$(tar -tf "$WORK/rootfs.tar" | grep -E '(^|/)(\.npmrc|\.yarnrc(\.yml)?|\.env(\.[^/]*)?|\.git|node_modules|\.pnpm-store)(/|$)' |
  grep -v '\.env\.example$' || true)
if [ -z "$leaked" ]; then
  pass "the image has no registry config, env file, .git or node_modules"
else
  fail "the image has no registry config, env file, .git or node_modules" "$(head -5 <<<"$leaked")"
fi
# A registry token is a scoped `.npmrc` entry, `//<registry>/:_authToken=<token>`; npm also accepts
# spaces around the `=`. Matching that form, rather than any `_authToken`, keeps the bundled connector
# snippets (a `_authToken` field in the Dart and .NET connectors) from failing the scan.
token_pattern='/:_authToken[[:space:]]*=|gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{20,}|npm_[A-Za-z0-9]{36}'
# The pattern must still catch every leak form and pass the snippets, or the scan below means nothing.
for leak in '//npm.pkg.github.com/:_authToken=ghp_x' '//registry.npmjs.org/:_authToken = x'; do
  if ! grep -qE "$token_pattern" <<<"$leak"; then fail "the token scan catches $leak"; fi
done
for snippet in 'private string? _authToken;' '_authToken = null;' 'return _authToken ??= await FetchAuthToken();'; do
  if grep -qE "$token_pattern" <<<"$snippet"; then fail "the token scan passes the connector snippet line: $snippet"; fi
done
if grep -aqE "$token_pattern" "$WORK/rootfs.tar"; then
  fail "no file in the image holds a registry or GitHub token"
else
  pass "no file in the image holds a registry or GitHub token"
fi
history=$(docker history --no-trunc --format '{{.CreatedBy}}' "$IMAGE")
if grep -qiE "$token_pattern|GITHUB_TOKEN|NPM_TOKEN|NODE_AUTH_TOKEN|POWERSYNC_ADMIN_TOKEN=" <<<"$history"; then
  fail "no build step carries a token"
else
  pass "no build step carries a token"
fi
rm -f "$WORK/rootfs.tar"

# --- Token sources ----------------------------------------------------------------------------

echo "Token sources"

PORT=$(start_dashboard env-token "${CONFIG[@]}" -e "POWERSYNC_ADMIN_TOKEN=$ENV_TOKEN")
request POST /api/admin/v1/diagnostics -H 'Content-Type: application/json' --data '{}'
expect_body "without a file, the token comes from POWERSYNC_ADMIN_TOKEN" "\"authorization\":\"Bearer $ENV_TOKEN\""

printf '%s\r\n' "$TOKEN" >"$WORK/token-crlf"
chmod 644 "$WORK/token-crlf"
PORT=$(start_dashboard crlf-token "${CONFIG[@]}" -v "$WORK/token-crlf:/run/secrets/token:ro" \
  -e POWERSYNC_ADMIN_TOKEN_FILE=/run/secrets/token)
request POST /api/admin/v1/diagnostics -H 'Content-Type: application/json' --data '{}'
expect_body "a secret file with a Windows line ending works" "\"authorization\":\"Bearer $TOKEN\""

PORT=$(start_dashboard unreachable -e "POWERSYNC_ADMIN_URL=http://$MOCK:9" -e POWERSYNC_CLIENT_URL=https://sync.example.com \
  "${SECRET[@]}")
request POST /api/admin/v1/diagnostics -H 'Content-Type: application/json' --data '{}'
expect_status "an unreachable Service is a 502" 502
expect_body "an unreachable Service gets the proxy's error" DASHBOARD_PROXY_SERVICE_UNREACHABLE
expect_no_body "the proxy error names no internal host" "$MOCK"

# --- Service host -----------------------------------------------------------------------------

echo "Service host"

CLIENT=(-e POWERSYNC_CLIENT_URL=https://sync.example.com)

# expect_unreachable LABEL: the dashboard serves the SPA and answers diagnostics with the proxy's
# 502, naming no host.
expect_unreachable() {
  local label=$1
  request GET /
  expect_status "$label: the SPA is served" 200
  request POST /api/admin/v1/diagnostics -H 'Content-Type: application/json' --data '{}'
  expect_status "$label: diagnostics is a 502" 502
  expect_body "$label: diagnostics gets the proxy's error" DASHBOARD_PROXY_SERVICE_UNREACHABLE
  expect_no_body "$label: the proxy error names no internal host" "$PREFIX"
}

# A Compose Service container that is stopped or not yet created: its name does not resolve.
LATE=$PREFIX-late
PORT=$(start_dashboard late-service -e "POWERSYNC_ADMIN_URL=http://$LATE:8080" "${CLIENT[@]}" "${SECRET[@]}")
pass "the dashboard starts while the Service host does not resolve"
expect_unreachable "a Service host that does not resolve"

docker run -d --name "$LATE" --network "$NETWORK" \
  -v "$DOCKER_DIR/test/mock-service.conf:/etc/nginx/conf.d/default.conf:ro" "$NGINX_IMAGE" >/dev/null
# A failed lookup is cached for at most the resolver's `valid` time.
for _ in $(seq 1 30); do
  request POST /api/admin/v1/diagnostics -H 'Content-Type: application/json' --data '{}'
  [ "$STATUS" != 200 ] || break
  sleep 1
done
expect_status "the Service is reached once its host resolves" 200
expect_body "the late Service gets the same path and token" \
  "\"uri\":\"/api/admin/v1/diagnostics\",\"authorization\":\"Bearer $TOKEN\""
expect_body "the late Service gets its own host" "\"host\":\"$LATE:8080\""

# A path prefix on the admin URL is kept, before every route's Service path.
PORT=$(start_dashboard prefixed -e "POWERSYNC_ADMIN_URL=http://$MOCK:8080/powersync/" "${CLIENT[@]}" "${SECRET[@]}")
request POST /api/admin/v1/diagnostics -H 'Content-Type: application/json' --data '{}'
expect_body "a path prefix is kept" '"uri":"/powersync/api/admin/v1/diagnostics"'
request GET /api/probes/liveness
expect_body "a path prefix is kept for probes" '"uri":"/powersync/probes/liveness"'
request POST '/api/admin/v1/diagnostics?debug=1' -H 'Content-Type: application/json' --data '{}'
expect_body "a query string is not forwarded" '"uri":"/powersync/api/admin/v1/diagnostics"'

# A short name that resolves only with a search domain, as Kubernetes' `powersync` does.
PORT=$(start_dashboard search-domain -e "POWERSYNC_ADMIN_URL=http://$PREFIX-short:8080" "${CLIENT[@]}" "${SECRET[@]}" \
  --dns-search svc.cluster.test --dns-option ndots:5)
request POST /api/admin/v1/diagnostics -H 'Content-Type: application/json' --data '{}'
expect_status "a short host name resolves with a search domain" 200
expect_body "a short host name is still sent as written" "\"host\":\"$PREFIX-short:8080\""

# A name in /etc/hosts, which nginx's resolver does not read.
mock_ip=$(docker inspect -f "{{(index .NetworkSettings.Networks \"$NETWORK\").IPAddress}}" "$MOCK")
PORT=$(start_dashboard hosts-file -e "POWERSYNC_ADMIN_URL=http://service-alias:8080" "${CLIENT[@]}" "${SECRET[@]}" \
  --add-host "service-alias:$mock_ip")
request POST /api/admin/v1/diagnostics -H 'Content-Type: application/json' --data '{}'
expect_status "a host name from /etc/hosts resolves" 200
expect_body "a host name from /etc/hosts is still sent as written" '"host":"service-alias:8080"'

PORT=$(start_dashboard ip-address -e "POWERSYNC_ADMIN_URL=http://$mock_ip:8080" "${CLIENT[@]}" "${SECRET[@]}")
request POST /api/admin/v1/diagnostics -H 'Content-Type: application/json' --data '{}'
expect_status "an IPv4 address is reached" 200

PORT=$(start_dashboard ipv6-address -e "POWERSYNC_ADMIN_URL=http://[::1]:9" "${CLIENT[@]}" "${SECRET[@]}")
expect_unreachable "an IPv6 address with nothing listening"

# --- Startup failures -------------------------------------------------------------------------

echo "Startup failures"

expect_startup_failure "a missing admin URL fails startup" 'POWERSYNC_ADMIN_URL is required' \
  -e POWERSYNC_CLIENT_URL=https://sync.example.com "${SECRET[@]}"
expect_startup_failure "a missing client URL fails startup" 'POWERSYNC_CLIENT_URL is required' \
  -e "POWERSYNC_ADMIN_URL=http://$MOCK:8080" "${SECRET[@]}"
expect_startup_failure "an admin URL with credentials fails startup" 'POWERSYNC_ADMIN_URL must be' \
  -e "POWERSYNC_ADMIN_URL=http://user:pass@$MOCK:8080" -e POWERSYNC_CLIENT_URL=https://sync.example.com "${SECRET[@]}"
expect_startup_failure "a client URL with script fails startup" 'POWERSYNC_CLIENT_URL must be' \
  "${SECRET[@]}" -e "POWERSYNC_ADMIN_URL=http://$MOCK:8080" -e 'POWERSYNC_CLIENT_URL=https://x"});alert(1)//'
expect_startup_failure "no token fails startup" 'Set POWERSYNC_ADMIN_TOKEN_FILE' "${CONFIG[@]}"
expect_startup_failure "a missing token file fails startup" 'POWERSYNC_ADMIN_TOKEN_FILE does not name a file' \
  "${CONFIG[@]}" -e POWERSYNC_ADMIN_TOKEN_FILE=/run/secrets/missing -e "POWERSYNC_ADMIN_TOKEN=$ENV_TOKEN"
# Mounting a host path that does not exist: Docker creates a directory there.
expect_startup_failure "a token file mount with no host file fails startup" 'its source file does not exist on the host' \
  "${CONFIG[@]}" -v "$WORK/no-such-token:/run/secrets/token:ro" -e POWERSYNC_ADMIN_TOKEN_FILE=/run/secrets/token
# /etc/shadow is root-only in the base image: an unreadable file without depending on the host's
# file-sharing permissions.
expect_startup_failure "an unreadable token file fails startup" 'POWERSYNC_ADMIN_TOKEN_FILE is not readable' \
  "${CONFIG[@]}" -e POWERSYNC_ADMIN_TOKEN_FILE=/etc/shadow
: >"$WORK/empty"
chmod 644 "$WORK/empty"
expect_startup_failure "an empty token file fails startup" 'POWERSYNC_ADMIN_TOKEN_FILE is empty' \
  "${CONFIG[@]}" -v "$WORK/empty:/run/secrets/token:ro" -e POWERSYNC_ADMIN_TOKEN_FILE=/run/secrets/token
# shellcheck disable=SC2016 # a literal nginx variable
expect_startup_failure "a token nginx cannot carry fails startup" 'POWERSYNC_ADMIN_TOKEN contains characters' \
  "${CONFIG[@]}" -e 'POWERSYNC_ADMIN_TOKEN=abc$host'
expect_startup_failure "a token with a newline fails startup" 'POWERSYNC_ADMIN_TOKEN contains characters' \
  "${CONFIG[@]}" -e "POWERSYNC_ADMIN_TOKEN=$(printf 'abc\nproxy_pass')"
expect_startup_failure "a skip flag other than true or false fails startup" \
  'POWERSYNC_SKIP_SERVICE_VERSION_CHECK must be true or false' \
  "${CONFIG[@]}" "${SECRET[@]}" -e POWERSYNC_SKIP_SERVICE_VERSION_CHECK=yes
expect_startup_failure "an unreadable CA bundle fails startup" 'POWERSYNC_ADMIN_CA_FILE is not a readable file' \
  "${CONFIG[@]}" "${SECRET[@]}" -e POWERSYNC_ADMIN_CA_FILE=/missing/ca.pem

# Read-only, but without the writable /tmp.
code=0
output=$(docker run --rm --network "$NETWORK" --read-only --cap-drop ALL "${CONFIG[@]}" "${SECRET[@]}" "$IMAGE" 2>&1) || code=$?
if [ "$code" -ne 0 ] && [[ "$output" == *'mount a writable volume (e.g. tmpfs) at /tmp'* ]]; then
  pass "a read-only root filesystem without a writable /tmp fails startup clearly"
else
  fail "a read-only root filesystem without a writable /tmp fails startup clearly" "exit $code: $output"
fi

# --- Token exposure ---------------------------------------------------------------------------

echo "Token exposure"

if grep -qF -e "$TOKEN" -e "$ENV_TOKEN" "$WORK/responses"; then
  fail "no response carried the token"
else
  pass "no response carried the token ($(grep -c '^HTTP/' "$WORK/responses") responses)"
fi
logs=$(for c in $(docker ps -aq --filter "name=^$PREFIX-"); do docker logs "$c" 2>&1; done)
if grep -qF -e "$TOKEN" -e "$ENV_TOKEN" <<<"$logs"; then
  fail "no container log carried the token"
else
  pass "no container log carried the token"
fi

echo
echo "$PASSES passed, $FAILURES failed"
[ "$FAILURES" -eq 0 ]
