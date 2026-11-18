# Self-hosted Dashboard container

The Self-hosted Dashboard is served with nginx.

Build it from the repository root:

```bash
docker build -f apps/self-hosted/docker/Dockerfile -t powersync-self-hosted-dashboard .
```

## Configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `POWERSYNC_ADMIN_URL` | Yes | Internal URL of the Service API, e.g. `http://powersync:8080`. Used only by the proxy. |
| `POWERSYNC_CLIENT_URL` | Yes | Public URL client SDKs connect to. Shown on Client SDK setup. |
| `POWERSYNC_ADMIN_TOKEN_FILE` | One of these | Path to a file holding the dashboard's Service token (recommended). |
| `POWERSYNC_ADMIN_TOKEN` | One of these | The token itself. |
| `POWERSYNC_ADMIN_CA_FILE` | No | CA bundle to verify an `https` Service. Defaults to the system bundle. |
| `POWERSYNC_SKIP_SERVICE_VERSION_CHECK` | No | `true` runs the dashboard against a Service below its Minimum Service Version, such as a development build. `false` by default. |

Both URLs are `http://` or `https://` with a host, optional port and optional path; no
credentials, query string or fragment.

**Skipping the Service version check.** Below the Minimum Service Version, or when the Service
doesn't report its version, the dashboard shows Unsupported Service Version instead of its pages.
`POWERSYNC_SKIP_SERVICE_VERSION_CHECK=true` runs it anyway, untested: some features may not work,
the header says the check is skipped, and so do the versions copied for a support request. Any
value other than `true` or `false` fails startup.

**Token precedence.** `POWERSYNC_ADMIN_TOKEN_FILE` wins. `POWERSYNC_ADMIN_TOKEN` is used only when
no file is set; when both are set, the container logs a warning and ignores the variable.

Give the dashboard its own entry in the Service's `api.tokens`, so it can be rotated without
touching CLI or CI tokens. Rotating it means restarting the Service and the dashboard.

## Running

nginx runs as the image's unprivileged `nginx` user (uid 101) on port 8080 and writes only under
`/tmp`, so the root filesystem can be read-only. First save the dashboard's Service token in a
file named `powersync_admin_token` in the directory you run this from, and keep it out of version
control:

```bash
docker run --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
  -p 8090:8080 \
  --network <service-network> \
  -e POWERSYNC_ADMIN_URL=http://powersync:8080 \
  -e POWERSYNC_CLIENT_URL=https://sync.example.com \
  -e POWERSYNC_ADMIN_TOKEN_FILE=/run/secrets/powersync_admin_token \
  -v ./powersync_admin_token:/run/secrets/powersync_admin_token:ro \
  powersync-self-hosted-dashboard
```

The dashboard is then at `http://localhost:8090`.

`--network` must be a network the Service's container is on, so `powersync` resolves: Docker's
default `bridge` network does not resolve container names. For a Compose project it is
`<project>_default`; `docker network ls` lists them.

In Kubernetes, set `readOnlyRootFilesystem: true` and mount an `emptyDir` at `/tmp`.

### Reaching the Service

The dashboard starts even when the Service is unavailable and reconnects automatically. The proxy
uses the container's DNS, caching answers for at most 10 seconds. Unresolved hosts return 502.

For `POWERSYNC_ADMIN_URL`:

- **Docker Compose:** use the Service's Compose service name, e.g. `http://powersync:8080`.
- **Kubernetes:** use a fully qualified name, e.g. `http://powersync.<namespace>.svc.cluster.local:8080`,
  so resolution works even if the Service does not exist at dashboard startup.
- **Hosts-file entries:** `localhost`, `--add-host` and `hostAliases` are resolved once at startup.

The original host is preserved for the `Host` header and TLS certificate verification.

## Image tags

Images are published to Docker Hub as `powersync/powersync-dashboard` for `linux/amd64` and
`linux/arm64`.

- `X.Y.Z` pins a fixed release; `X.Y` tracks the newest patch in that minor version.
- `latest` tracks the newest release across all release lines.
- `dev-<YYYYMMDDHHMMSS>` identifies a dev build of `main`, which is never released.

# License

This image is published under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).

View [license information](https://github.com/powersync-ja/powersync-dashboard-self-hosted/blob/main/LICENSE) for the software contained in this image.

The dashboard license text is included at `/usr/share/licenses/powersync-dashboard/LICENSE`.
The image declares `Apache-2.0` in its `org.opencontainers.image.licenses` label.

As with all Docker images, these likely also contain other software which may be under other licenses (such as Bash, etc from the base distribution, along with any direct or indirect dependencies of the primary software being contained).

As for any pre-built image usage, it is the image user's responsibility to ensure that any use of this image complies with any relevant licenses for all software contained within.
