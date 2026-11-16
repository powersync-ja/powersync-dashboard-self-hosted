# Self-hosted Dashboard

The dashboard for a self-hosted PowerSync Service. To build and run the container, see
[docker/README.md](./docker/README.md).

## Running locally

Copy `.env.example` to `.env`, point it at a Service and give it one of the Service's `api.tokens`.
Then start the dev server on http://localhost:5174:

```bash
cp apps/self-hosted/.env.example apps/self-hosted/.env
```

```bash
pnpm --filter @powersync-dashboard/self-hosted dev
```

To run against a Service below the Minimum Service Version, such as a `0.0.0-dev` build, set
`POWERSYNC_SKIP_SERVICE_VERSION_CHECK=true` in `.env`.

## Tests

```bash
pnpm --filter @powersync-dashboard/self-hosted test
```

## Releases

The image is published to `ghcr.io/powersync-ja/powersync-dashboard` for `linux/amd64` and
`linux/arm64`. It has its own version in `apps/self-hosted/package.json` and releases independently
of the Cloud dashboard. The package is private for now; there is no `latest` tag.

| Image tag | Purpose |
| --- | --- |
| `X.Y.Z` | Fixed release; never rebuilt or replaced. Pin this tag or its digest for reproducible deployments. |
| `X.Y` | Tracks the newest patch in that minor version; moves forward only. |
| `dev-<YYYYMMDDHHMMSS>` | Dev build from a manually triggered workflow, named by its UTC build time. Cannot be promoted to a release. |

### Cutting a release

1. On a branch, bump the version and open a pull request:

   ```bash
   pnpm bump:self-hosted patch
   ```

   Use `minor` or `major` as appropriate. Raising `MINIMUM_SERVICE_VERSION` in
   `apps/self-hosted/src/service/service-status.ts` requires at least a minor release;
   announce a planned increase in the previous release's notes.

2. Merge the pull request.
3. Create and push the release tag from the repository root:

   ```bash
   pnpm release:tag:self-hosted --push
   ```

   This tags `origin/main` as `@powersync-dashboard/self-hosted@X.Y.Z`, using the version in that
   commit's `package.json`.
4. Check the `Self-hosted Release` workflow and review the generated GitHub Release notes.
   Add any customer-facing guidance beyond the generated changes and compatibility information.

The release workflow builds the tagged commit's image with the same checks and container tests as
a pull request, and pushes it untagged. It then validates that image's commit, version and
platforms, checks compatibility against the previous published image, and exports the
per-platform SBOMs (software bills of materials). Only then does it tag that same digest `X.Y.Z`
and `X.Y`, and publish a draft GitHub Release with the Minimum Service Version, compatibility
changes and SBOMs.

To preview a release, run `Self-hosted Release` from the Actions tab with the release tag and
`dry_run` enabled: it builds and tests the image and previews the notes, publishing nothing. To
retry a failed release, re-run the workflow. A version already published is not rebuilt: the
re-run promotes the image `X.Y.Z` already names, `X.Y` never moves backward, and existing release
notes are preserved.

### Dev builds

To publish an unmerged branch, run `Self-hosted` from the Actions tab or use:

```bash
gh workflow run self-hosted.yml --ref <branch>
```

The run summary includes the image's pull command, branch and commit. The app displays
`X.Y.Z-dev.<YYYYMMDDHHMMSS>` as its version. Each run gets a separate image tag.

For a local dev image, set `VERSION` to the version in `apps/self-hosted/package.json` with a
`-dev.<id>` suffix, for example:

```bash
docker build -f apps/self-hosted/docker/Dockerfile --build-arg VERSION=0.1.0-dev.local -t powersync-self-hosted-dashboard:dev .
```
