# Self-hosted Dashboard image: nginx serving the SPA and proxying the Service allowlist. See
# README.md. The SPA is built from the workspace, so build from the repository root:
#
#   docker build -f apps/self-hosted/docker/Dockerfile -t powersync-self-hosted-dashboard .
#
# Only public packages are installed: the image needs no registry credentials.
#
# The SPA is static, so the node stages run on the build machine's own platform and build it once
# for every target platform; only the nginx stage is per platform.

FROM --platform=$BUILDPLATFORM node:24.22.3-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /app

# The app and the workspace packages it depends on, with a lockfile pruned to match.
FROM base AS prune
COPY . .
# Copybara publishes LICENSE.public as LICENSE; retain the text outside the pruned workspace.
RUN if [ -f LICENSE.public ]; then cp LICENSE.public /dashboard-LICENSE; else cp LICENSE /dashboard-LICENSE; fi
RUN TURBO_VERSION=$(node -p "require('./package.json').devDependencies.turbo") && \
    pnpm dlx turbo@${TURBO_VERSION} prune @powersync-dashboard/self-hosted --docker

# Dependencies first, so a source change does not reinstall them.
FROM base AS deps
COPY --from=prune /app/out/json/ ./

RUN pnpm install --frozen-lockfile

FROM deps AS builder
COPY --from=prune /app/out/full/ ./
ENV NODE_OPTIONS="--max-old-space-size=4096"
# The version the SPA shows, the same as the image's version label CI sets. Empty builds
# package.json's; a dev build passes `<package version>-dev.<id>`, and anything else fails.
ARG VERSION
RUN DASHBOARD_VERSION="$VERSION" pnpm --filter @powersync-dashboard/self-hosted build

# Pinned like apps/web's image, so rebuilding a commit does not silently pick up a new nginx.
FROM nginx:1.31.9-alpine AS production
LABEL org.opencontainers.image.licenses="Apache-2.0"

# The pinned tag only moves when Docker rebuilds it, which lags Alpine's security fixes. Upgrade
# the OS packages (openssl, zlib, musl, ...) on every build; nginx itself stays at the pinned
# version, because the base image installs it from nginx.org's repo without keeping that repo.
RUN apk upgrade --no-cache

# The base image's entrypoint renders templates into /etc/nginx/conf.d as root; this image renders
# its own config into /tmp/nginx instead, so start from an empty conf.d.
RUN rm -f /etc/nginx/conf.d/*.conf

COPY apps/self-hosted/docker/nginx/nginx.conf /etc/nginx/nginx.conf
COPY apps/self-hosted/docker/nginx/dashboard.conf.template /etc/nginx/dashboard/dashboard.conf.template
COPY apps/self-hosted/docker/nginx/snippets/ /etc/nginx/dashboard/snippets/
COPY apps/self-hosted/docker/docker-start.sh /usr/local/bin/docker-start.sh
COPY --from=builder /app/apps/self-hosted/dist/ /usr/share/nginx/html/
COPY --from=prune /dashboard-LICENSE /usr/share/licenses/powersync-dashboard/LICENSE

# The official image's unprivileged `nginx` user. Nothing it owns is written at runtime: generated
# files go to /tmp, which may be the only writable path (`--read-only --tmpfs /tmp`).
USER 101
EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/docker-start.sh"]
