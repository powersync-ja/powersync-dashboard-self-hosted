<p align="center">
  <a href="https://www.powersync.com" target="_blank"><img src="https://github.com/powersync-ja/.github/assets/7372448/d2538c43-c1a0-4c47-9a76-41462dba484f"/></a>
</p>

_The Self-hosted PowerSync Dashboard is a web UI for a [self-hosted PowerSync Service](https://docs.powersync.com/intro/self-hosting)._

# Quick reference

Where to get help:

- [Discord](https://discord.gg/powersync)
- [Email](mailto:support@powersync.com)

Where to file issues:
https://github.com/powersync-ja/powersync-dashboard-self-hosted/issues

Supported architectures: ([more info](https://github.com/docker-library/official-images#architectures-other-than-amd64))
amd64, arm64

Source of this description:
[Github link](https://github.com/powersync-ja/powersync-dashboard-self-hosted/blob/main/apps/self-hosted/docker/README.md)

# Supported tags

- `X.Y.Z`: a fixed release. Pin this in production.
- `X.Y`: the newest patch of that minor version.
- `latest`: the newest release across all release lines.
- `dev-<YYYYMMDDHHMMSS>`: a development build of `main`, named by its UTC build time. Never a release.

# How to use this image

The dashboard needs a running self-hosted PowerSync Service. Give the dashboard its own entry in the Service's `api.tokens`, so it can be rotated without touching CLI or CI tokens, and save that token in a file named `powersync_admin_token` in the directory you run this from. Keep the file out of version control.

```bash
docker run --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
  -p 8090:8080 \
  -e POWERSYNC_ADMIN_URL=http://powersync:8080 \
  -e POWERSYNC_CLIENT_URL=https://sync.example.com \
  -e POWERSYNC_ADMIN_TOKEN_FILE=/run/secrets/powersync_admin_token \
  -v ./powersync_admin_token:/run/secrets/powersync_admin_token:ro \
  --network <service-network> \
  --name powersync-self-hosted-dashboard powersync/powersync-dashboard:latest
```

The dashboard is then at `http://localhost:8090`.

`--network` must be a network the Service's container is on, so `powersync` resolves: Docker's default `bridge` network does not resolve container names. For a Compose project it is `<project>_default`; `docker network ls` lists them.

The container runs as the unprivileged `nginx` user (uid 101) on port 8080 and writes only under `/tmp`, so the root filesystem can be read-only. In Kubernetes, set `readOnlyRootFilesystem: true` and mount an `emptyDir` at `/tmp`.

# Configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `POWERSYNC_ADMIN_URL` | Yes | Internal URL of the Service API, e.g. `http://powersync:8080`. Used only by the proxy. |
| `POWERSYNC_CLIENT_URL` | Yes | Public URL client SDKs connect to. Used by Read Setup, Write Setup and Sync Test, which connects from the browser with a client JWT issued by your auth provider. |
| `POWERSYNC_ADMIN_TOKEN_FILE` | One of these | Path to a file holding the dashboard's Service token (recommended). |
| `POWERSYNC_ADMIN_TOKEN` | One of these | The token itself. |
| `POWERSYNC_ADMIN_CA_FILE` | No | CA bundle to verify an `https` Service. Defaults to the system bundle. |
| `POWERSYNC_SKIP_SERVICE_VERSION_CHECK` | No | `true` runs the dashboard against a Service below its Minimum Service Version, such as a development build. `false` by default. |

Both URLs are `http://` or `https://` with a host, optional port and optional path; no credentials, query string or fragment.

## Reaching the Service

The dashboard starts even when the Service is unavailable and reconnects automatically. The proxy uses the container's DNS, caching answers for at most 10 seconds. Unresolved hosts return 502.

For `POWERSYNC_ADMIN_URL`:

- **Docker Compose:** use the Service's Compose service name, e.g. `http://powersync:8080`.
- **Kubernetes:** use a fully qualified name, e.g. `http://powersync.<namespace>.svc.cluster.local:8080`, so resolution works even if the Service does not exist at dashboard startup.
- **Hosts-file entries:** `localhost`, `--add-host` and `hostAliases` are resolved once at startup.

The original host is preserved for the `Host` header and TLS certificate verification.

# License

This image is published under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).

View [license information](https://github.com/powersync-ja/powersync-dashboard-self-hosted/blob/main/LICENSE) for the software contained in this image.

As with all Docker images, these likely also contain other software which may be under other licenses (such as Bash, etc from the base distribution, along with any direct or indirect dependencies of the primary software being contained).

As for any pre-built image usage, it is the image user's responsibility to ensure that any use of this image complies with any relevant licenses for all software contained within.