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

The image is published to Docker Hub as `powersync/powersync-dashboard` for `linux/amd64` and
`linux/arm64`. It has its own version in `apps/self-hosted/package.json` and releases independently
of the Cloud dashboard.

Images are built and published from the public repository,
[powersync-ja/powersync-dashboard-self-hosted](https://github.com/powersync-ja/powersync-dashboard-self-hosted),
by its `Release` and `Dev Build` workflows. That repository also holds the release tags (`vX.Y.Z`)
and the GitHub Releases.

| Image tag | Purpose |
| --- | --- |
| `X.Y.Z` | Fixed release; never rebuilt or replaced. Pin this tag or its digest for reproducible deployments. |
| `X.Y` | Tracks the newest patch in that minor version; moves forward only. |
| `latest` | Tracks the newest release across all release lines; moves forward only. |
| `dev-<YYYYMMDDHHMMSS>` | Dev build of `main` from a manually triggered workflow, named by its UTC build time. Cannot be promoted to a release. |

### Cutting a release

1. On a branch, bump the version and open a pull request:

   ```bash
   pnpm bump:self-hosted patch
   ```

   Use `minor` or `major` as appropriate. Raising `MINIMUM_SERVICE_VERSION` in
   `apps/self-hosted/src/service/service-status.ts` requires at least a minor release;
   announce a planned increase in the previous release's notes.

2. Merge the pull request and wait for it to reach the public repository's `main`.
3. In the public repository, run the `Release` workflow on `main` with `dry_run` enabled, which is
   its default. It builds and tests the image and previews the notes, publishing nothing.
4. Run `Release` again with `dry_run` disabled. It publishes the image tags and creates a draft
   GitHub Release.
5. Review the draft's notes, add any customer-facing guidance beyond the generated changes and
   compatibility information, and publish it. Publishing creates the tag `vX.Y.Z` on the released
   commit. Publish it before the next release: the next release compares against it.

The release workflow releases the version in `package.json` on `main`. It builds that commit's
image with the same checks and container tests as a pull request, and pushes it untagged. It then
validates that image's commit, version and platforms, checks compatibility against the previous
published image, and exports the per-platform SBOMs (software bills of materials). Only then does
it tag that same digest `X.Y.Z`, update `X.Y` and `latest` when the release is newer, and create
the draft GitHub Release with the Minimum Service Version, compatibility changes and SBOMs.

To retry a failed release, run the workflow again. A version already published is not rebuilt: the
re-run promotes the image `X.Y.Z` already names, `X.Y` and `latest` move forward only, and existing
release notes are preserved.

### Dev builds

To publish a dev build of `main`, run `Dev Build` from the public repository's Actions tab. The
run summary includes the image's pull command and commit. The app displays
`X.Y.Z-dev.<YYYYMMDDHHMMSS>` as its version. Each run gets a separate image tag.

An unmerged branch cannot be published: build its image locally instead.

For a local dev image, set `VERSION` to the version in `apps/self-hosted/package.json` with a
`-dev.<id>` suffix, for example:

```bash
docker build -f apps/self-hosted/docker/Dockerfile --build-arg VERSION=0.1.0-dev.local -t powersync-self-hosted-dashboard:dev .
```
