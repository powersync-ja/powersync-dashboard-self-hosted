#!/usr/bin/env bash
# Tests Self-hosted Dashboard image promotion against a throwaway local registry and release
# notes against a throwaway git repository.
#
#   apps/self-hosted/docker/test/release-test.sh
#
# The release builds are small multi-platform images labelled like real ones, with SBOMs attached,
# and pushed untagged by digest as the release workflow pushes them, so the test covers the
# promotion rules rather than the dashboard's build. Needs docker with buildx, jq and git.

set -euo pipefail

DOCKER_DIR=$(cd "$(dirname "$0")/.." && pwd)
RELEASE_DIR="$DOCKER_DIR/release"
PREFIX=psd-release-test-$$
REGISTRY_CONTAINER=$PREFIX-registry
BUILDER=$PREFIX-builder
WORK=$(mktemp -d)
# Set for the whole job in GitHub Actions; each case below sets its own.
unset GITHUB_OUTPUT
FAILURES=0
PASSES=0

cleanup() {
  docker buildx rm "$BUILDER" >/dev/null 2>&1 || true
  docker rm -f "$REGISTRY_CONTAINER" >/dev/null 2>&1 || true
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

# run COMMAND...: runs a command, setting CODE and OUTPUT (stdout and stderr together).
run() {
  CODE=0
  OUTPUT=$("$@" 2>&1) || CODE=$?
}

expect_success() {
  if [ "$CODE" -eq 0 ]; then pass "$1"; else fail "$1" "exit $CODE: $OUTPUT"; fi
}

# expect_failure LABEL MESSAGE: the last command failed and said MESSAGE.
expect_failure() {
  if [ "$CODE" -eq 0 ]; then
    fail "$1" "succeeded: $OUTPUT"
  elif [[ "$OUTPUT" != *"$2"* ]]; then
    fail "$1" "output lacks '$2': $OUTPUT"
  else
    pass "$1"
  fi
}

expect_output() {
  if [[ "$OUTPUT" == *"$2"* ]]; then pass "$1"; else fail "$1" "output lacks '$2': $OUTPUT"; fi
}

expect_no_output() {
  if [[ "$OUTPUT" != *"$2"* ]]; then pass "$1"; else fail "$1" "output contains '$2'"; fi
}

# --- Promotion --------------------------------------------------------------------------------

docker run -d --name "$REGISTRY_CONTAINER" -p 127.0.0.1::5000 registry:2 >/dev/null
REGISTRY_PORT=$(docker port "$REGISTRY_CONTAINER" 5000/tcp | head -1 | sed 's/.*://')
IMAGE=127.0.0.1:$REGISTRY_PORT/powersync-dashboard
# The builder shares the host's network, to push to the registry on its loopback address.
docker buildx create --name "$BUILDER" --driver docker-container --driver-opt network=host >/dev/null

# A release build's Dockerfile: the release labels on a multi-platform base, and no RUN, so no
# platform needs emulating.
mkdir -p "$WORK/build"
cat >"$WORK/build/Dockerfile" <<'EOF'
FROM alpine:3.22
ARG VERSION
ARG REVISION
LABEL org.opencontainers.image.version=$VERSION
LABEL org.opencontainers.image.revision=$REVISION
EOF

# sha N: a full commit SHA, distinct per N.
sha() {
  printf 'c0ffee%034d' "$1"
}

# release_build SHA VERSION [PLATFORMS [REVISION [SBOM]]]: builds an image of SHA labelled VERSION,
# pushes it to IMAGE untagged, by digest, as the release workflow does, and prints its digest.
release_build() {
  local platforms=${3:-linux/amd64,linux/arm64}
  docker buildx build --builder "$BUILDER" --platform "$platforms" --sbom="${5:-true}" --provenance=mode=max \
    --build-arg "VERSION=$2" --build-arg "REVISION=${4:-$1}" \
    --output "type=image,name=$IMAGE,push-by-digest=true,name-canonical=true,push=true" \
    --metadata-file "$WORK/metadata.json" "$WORK/build" >"$WORK/build.log" 2>&1 || {
    cat "$WORK/build.log" >&2
    exit 1
  }
  jq -r '."containerimage.digest"' "$WORK/metadata.json"
}

digest_of() {
  docker buildx imagetools inspect "$1" --format '{{json .Manifest}}' 2>/dev/null | jq -r '.digest'
}

# tags: the repository's tags. Before anything is tagged the registry answers 404 with a JSON error,
# which has no tags either.
tags() {
  curl -sS "http://127.0.0.1:$REGISTRY_PORT/v2/powersync-dashboard/tags/list" | jq -r '.tags // [] | sort | join(" ")'
}

promote() {
  run "$RELEASE_DIR/promote.sh" --image "$IMAGE" "$@"
}

echo "Building release images"
A=$(release_build "$(sha 1)" 0.1.0)
B=$(release_build "$(sha 2)" 0.1.0)
C=$(release_build "$(sha 3)" 0.1.1)
D=$(release_build "$(sha 4)" 0.2.0)
OLDER_LINE_PATCH=$(release_build "$(sha 10)" 0.1.2)
SINGLE_PLATFORM=$(release_build "$(sha 5)" 0.3.0 linux/amd64)
OTHER_REVISION=$(release_build "$(sha 6)" 0.3.0 linux/amd64,linux/arm64 "$(sha 7)")
# Dev builds are only ever pushed as dev-*; this checks their version label alone would stop one.
DEV=$(release_build "$(sha 8)" 0.1.0-dev.20261026143012)
MISSING=sha256:$(printf '%064d' 0)

[ -z "$(tags)" ] && pass "release builds are pushed untagged" || fail "release builds are pushed untagged" "tags: $(tags)"

echo "Rejected images"

promote --sha "$(sha 1)" --version 0.1.0
expect_failure "promoting without a digest fails" "Usage: promote.sh"

promote --sha "$(sha 9)" --version 0.1.0 --digest "$MISSING"
expect_failure "a digest missing from the registry fails the release" "No image $IMAGE@$MISSING"

promote --sha "$(sha 1)" --version 0.1.1 --digest "$A"
expect_failure "an image built as another version fails the release" "built as version '0.1.0', not 0.1.1"

promote --sha "$(sha 8)" --version 0.1.0 --digest "$DEV"
expect_failure "a dev build fails the release of its version" "built as version '0.1.0-dev.20261026143012', not 0.1.0"

promote --sha "$(sha 5)" --version 0.3.0 --digest "$SINGLE_PLATFORM"
expect_failure "an image missing a platform fails the release" "not linux/arm64"

promote --sha "$(sha 6)" --version 0.3.0 --digest "$OTHER_REVISION"
expect_failure "an image built from another revision fails the release" "built from revision '$(sha 7)'"

promote --sha "$(sha 2)" --version 0.1.0 --digest "$A"
expect_failure "another commit's image fails the release" "not $(sha 2)"

promote --sha "$(sha 1)" --version 0.1 --digest "$A"
expect_failure "a version that is not X.Y.Z fails the release" "not a plain X.Y.Z version"

promote --sha "$(sha 1)" --version 0.1.0 --digest "$A" --dry-run
expect_success "a dry run of a valid image succeeds"
expect_output "a dry run says what it would tag" "would tag $IMAGE:0.1.0"
expect_output "a dry run previews publishing latest" "would tag $IMAGE:latest"

[ -z "$(tags)" ] && pass "rejected images and dry runs tag nothing" || fail "rejected images and dry runs tag nothing" "tags: $(tags)"

echo "First release"

GITHUB_OUTPUT=$WORK/github-output promote --sha "$(sha 1)" --version 0.1.0 --digest "$A"
expect_success "a valid image is released"
[ "$(digest_of "$IMAGE:0.1.0")" = "$A" ] && pass "X.Y.Z is the release build's digest" || fail "X.Y.Z is the release build's digest"
[ "$(digest_of "$IMAGE:0.1")" = "$A" ] && pass "X.Y is the release build's digest" || fail "X.Y is the release build's digest"
[ "$(digest_of "$IMAGE:latest")" = "$A" ] && pass "latest is the release build's digest" || fail "latest is the release build's digest"
if grep -qx "digest=$A" "$WORK/github-output" && grep -qx 'minor_moved=true' "$WORK/github-output"; then
  pass "the digest and X.Y move are written to GITHUB_OUTPUT"
else
  fail "the digest and X.Y move are written to GITHUB_OUTPUT" "$(cat "$WORK/github-output")"
fi

run docker buildx imagetools inspect "$IMAGE:0.1.0" --format '{{json .Manifest}}'
platforms=$(jq -r '[.manifests[] | select(.platform.os != "unknown") | "\(.platform.os)/\(.platform.architecture)"] | sort | join(" ")' <<<"$OUTPUT")
[ "$platforms" = "linux/amd64 linux/arm64" ] && pass "the release keeps both platforms" || fail "the release keeps both platforms" "$platforms"

run "$RELEASE_DIR/export-sbom.sh" "$IMAGE@$A" "$WORK/sbom" powersync-dashboard-0.1.0
expect_success "the release's SBOMs are exported"
for platform in linux-amd64 linux-arm64; do
  file="$WORK/sbom/powersync-dashboard-0.1.0-$platform.spdx.json"
  if [ "$(jq -r '.spdxVersion' "$file" 2>/dev/null)" = SPDX-2.3 ]; then
    pass "the $platform SBOM is SPDX"
  else
    fail "the $platform SBOM is SPDX" "$file"
  fi
done

echo "Re-running"

GITHUB_OUTPUT=$WORK/rerun-output promote --sha "$(sha 1)" --version 0.1.0 --digest "$A"
expect_success "re-running the same release succeeds"
expect_output "re-running the same release leaves X.Y.Z as it is" "$IMAGE:0.1.0 is already $A"
expect_output "re-running the same release leaves latest as it is" "$IMAGE:latest is already $A"
grep -qx 'minor_moved=false' "$WORK/rerun-output" && pass "re-running does not move X.Y" || fail "re-running does not move X.Y"

promote --sha "$(sha 1)" --version 0.1.0 --digest "$B" --dry-run
expect_failure "a second image for a commit fails the release" "built from revision '$(sha 2)'"

# A rebuild of a released commit has its own digest, as provenance records each build.
REBUILD=$(release_build "$(sha 1)" 0.1.0)
promote --sha "$(sha 1)" --version 0.1.0 --digest "$REBUILD"
expect_failure "a rebuild of a released version fails" "already released as $A"
[ "$(digest_of "$IMAGE:0.1.0")" = "$A" ] && pass "a released version is never re-pointed" || fail "a released version is never re-pointed"

echo "Release lines"

promote --sha "$(sha 3)" --version 0.1.1 --digest "$C"
expect_success "a patch release is released"
[ "$(digest_of "$IMAGE:0.1")" = "$C" ] && pass "X.Y moves to the newer patch" || fail "X.Y moves to the newer patch"
[ "$(digest_of "$IMAGE:latest")" = "$C" ] && pass "latest moves to the newer patch" || fail "latest moves to the newer patch"
[ "$(digest_of "$IMAGE:0.1.0")" = "$A" ] && pass "the older patch keeps its tag" || fail "the older patch keeps its tag"

promote --sha "$(sha 1)" --version 0.1.0 --digest "$A"
expect_success "re-running an older patch's release succeeds"
expect_output "re-running an older patch's release says X.Y stays" "stays on the newer 0.1.1"
[ "$(digest_of "$IMAGE:0.1")" = "$C" ] && pass "X.Y never moves back to an older patch" || fail "X.Y never moves back to an older patch"
[ "$(digest_of "$IMAGE:latest")" = "$C" ] && pass "latest stays on the newer patch" || fail "latest stays on the newer patch"

promote --sha "$(sha 4)" --version 0.2.0 --digest "$D"
expect_success "a minor release is released"
[ "$(digest_of "$IMAGE:0.2")" = "$D" ] && pass "a minor release starts its own X.Y" || fail "a minor release starts its own X.Y"
[ "$(digest_of "$IMAGE:0.1")" = "$C" ] && pass "a minor release leaves the older X.Y" || fail "a minor release leaves the older X.Y"
[ "$(digest_of "$IMAGE:latest")" = "$D" ] && pass "latest moves to the newer minor" || fail "latest moves to the newer minor"

promote --sha "$(sha 10)" --version 0.1.2 --digest "$OLDER_LINE_PATCH"
expect_success "a patch in an older line is released"
[ "$(digest_of "$IMAGE:0.1")" = "$OLDER_LINE_PATCH" ] && pass "the older line advances to its newest patch" || fail "the older line advances to its newest patch"
[ "$(digest_of "$IMAGE:latest")" = "$D" ] && pass "latest stays on the newer minor" || fail "latest stays on the newer minor"

[ "$(tags)" = "0.1 0.1.0 0.1.1 0.1.2 0.2 0.2.0 latest" ] && pass "version tags and latest are published" || fail "version tags and latest are published" "tags: $(tags)"

echo "Published versions"

run "$RELEASE_DIR/published-digest.sh" "$IMAGE" 0.1.0
expect_success "a published version's digest is read"
[ "$OUTPUT" = "$A" ] && pass "a published version resolves to its digest" || fail "a published version resolves to its digest" "$OUTPUT"

run "$RELEASE_DIR/published-digest.sh" "$IMAGE" 0.9.0
expect_success "an unpublished version is not an error"
[ -z "$OUTPUT" ] && pass "an unpublished version resolves to nothing" || fail "an unpublished version resolves to nothing" "$OUTPUT"

run "$RELEASE_DIR/published-digest.sh" "$IMAGE" 0.1
expect_failure "published-digest.sh needs an X.Y.Z version" "Usage: published-digest.sh"

# --- Release notes ----------------------------------------------------------------------------

echo "Release notes"

REPO=$WORK/repo
git init -q "$REPO"
git -C "$REPO" config user.email test@example.com
git -C "$REPO" config user.name test
git -C "$REPO" config commit.gpgsign false
git -C "$REPO" config tag.gpgsign false
mkdir -p "$REPO/apps/self-hosted/src/service" "$REPO/apps/self-hosted/docker/nginx"

# release VERSION MSV MESSAGE [ALLOWLIST]: commits a release with that Minimum Service Version and
# tags it, printing its SHA.
release() {
  printf "export const MINIMUM_SERVICE_VERSION = '%s';\n" "$2" >"$REPO/apps/self-hosted/src/service/service-status.ts"
  printf '%s\n' "$3" >"$REPO/apps/self-hosted/src/change.ts"
  [ -z "${4:-}" ] || printf '%s\n' "$4" >"$REPO/apps/self-hosted/docker/nginx/dashboard.conf.template"
  git -C "$REPO" add apps/self-hosted/src/service/service-status.ts apps/self-hosted/src/change.ts \
    apps/self-hosted/docker/nginx/dashboard.conf.template
  git -C "$REPO" commit -q -m "$3"
  git -C "$REPO" tag "v$1"
  git -C "$REPO" rev-parse HEAD
}

notes() {
  run bash -c 'cd "$1" && shift && "$@"' _ "$REPO" "$RELEASE_DIR/release-notes.sh" \
    --image example/powersync-dashboard --digest sha256:abc "$@"
}

first=$(release 0.1.0 1.27.0 'feat: first release' 'location = /api/admin/v1/diagnostics {}')
notes --version 0.1.0 --sha "$first" --previous-version ''
expect_success "the first release's notes are written"
expect_output "the notes state the Minimum Service Version" '**Minimum Service Version: 1.27.0**'
expect_output "the notes name both tags" '`example/powersync-dashboard:0.1.0`, `example/powersync-dashboard:0.1`'
expect_output "the first release's notes say it is the first" 'First release. Requires PowerSync Service 1.27.0'

patch=$(release 0.1.1 1.27.0 'fix: a patch')
notes --version 0.1.1 --sha "$patch" --previous-version 0.1.0
expect_success "a patch release's notes are written"
expect_output "an unchanged Minimum Service Version is stated" '**Minimum Service Version: 1.27.0** unchanged since 0.1.0.'
expect_no_output "an unchanged allowlist is not called out" 'Service API allowlist'
expect_output "image details are collapsed" '<summary>Click to see image details</summary>'
expect_output "the SBOMs are mentioned" 'The SPDX SBOM for each platform is attached to this release and to the image.'
expect_output "the changes since the previous release are listed" '- fix: a patch'
expect_no_output "changes in the previous release are not listed" 'feat: first release'

raised=$(release 0.2.0 1.28.0 'feat: needs a newer Service' 'location = /api/admin/v1/new-route {}')
notes --version 0.2.0 --sha "$raised" --previous-version 0.1.1
expect_success "a minor release raising the Minimum Service Version is written"
expect_output "a raised Minimum Service Version is called out" '**Minimum Service Version: 1.28.0** raised from 1.27.0.'
expect_output "a changed allowlist is called out with its commits" '**Service API allowlist changed since 0.1.1:**'

bad=$(release 0.2.1 1.29.0 'fix: raises it in a patch')
notes --version 0.2.1 --sha "$bad" --previous-version 0.2.0
expect_failure "a patch release raising the Minimum Service Version fails" 'in a patch release'

# --- The complete release sequence used by CI -------------------------------------------------

echo "Release validation before publication"

# Separate registry repository: the Git tags above exist, but none of these versions is published.
IMAGE=127.0.0.1:$REGISTRY_PORT/release-flow
release_image() {
  run bash -c 'cd "$1" && shift && "$@"' _ "$REPO" "$RELEASE_DIR/release.sh" \
    --image "$IMAGE" --output-dir "$WORK/artifacts" "$@"
}

expect_unpublished_patch() {
  run docker buildx imagetools inspect "$IMAGE:$1"
  expect_failure "$1 was not published" 'not found'
  [ "$(digest_of "$IMAGE:0.2")" = "$BASELINE" ] && pass "failed release leaves X.Y unchanged" || fail "failed release leaves X.Y unchanged"
  [ "$(digest_of "$IMAGE:latest")" = "$BASELINE" ] && pass "failed release leaves latest unchanged" || fail "failed release leaves latest unchanged"
}

# A release workflow dry run builds and tests the image but pushes nothing, so has no digest.
release_image --version 0.2.0 --sha "$raised" --dry-run
expect_success "a dry run without an image previews the notes"
expect_output "a dry run without an image says what it skipped" 'previewed the notes'
grep -q 'Digest | `assigned at release`' "$WORK/artifacts/notes.md" &&
  pass "the previewed notes leave the digest to the release" || fail "the previewed notes leave the digest to the release"
[ ! -d "$WORK/artifacts/sbom" ] && pass "a dry run without an image exports no SBOMs" || fail "a dry run without an image exports no SBOMs"

release_image --version 0.2.0 --sha "$raised"
expect_failure "a release without a digest fails" 'A release needs --digest'

RAISED=$(release_build "$raised" 0.2.0)
release_image --version 0.2.0 --sha "$raised" --digest "$RAISED" --dry-run
expect_success "first-release dry run validates and prepares artifacts"
run docker buildx imagetools inspect "$IMAGE:0.2.0"
expect_failure "dry run does not publish X.Y.Z" 'not found'
run docker buildx imagetools inspect "$IMAGE:0.2"
expect_failure "dry run does not publish X.Y" 'not found'
run docker buildx imagetools inspect "$IMAGE:latest"
expect_failure "dry run does not publish latest" 'not found'
release_image --version 0.2.0 --sha "$raised" --digest "$RAISED"
expect_success "the complete release sequence publishes a valid first release"
BASELINE=$(digest_of "$IMAGE:0.2.0")
for platform in linux-amd64 linux-arm64; do
  [ "$(jq -r '.spdxVersion' "$WORK/artifacts/sbom/powersync-dashboard-0.2.0-$platform.spdx.json")" = SPDX-2.3 ] &&
    pass "release prepares the $platform SBOM" || fail "release prepares the $platform SBOM"
done

release_image --version 0.2.1 --sha "$bad" --dry-run
expect_failure "a dry run without an image still checks the minimum version" 'in a patch release'
release_image --version 0.2.1 --sha "$bad" --digest "$(release_build "$bad" 0.2.1)"
expect_failure "the complete release sequence rejects a raised minimum" 'in a patch release'
expect_unpublished_patch 0.2.1

retry=$(release 0.2.2 1.29.0 'fix: retry the raised minimum')
run bash -c 'cd "$1" && shift && "$@"' _ "$REPO" "$RELEASE_DIR/previous-release.sh" "$IMAGE" 0.2.2
expect_success "the previous release is resolved from published images"
[ "$OUTPUT" = 0.2.0 ] && pass "the unpublished Git tag is skipped" || fail "the unpublished Git tag is skipped" "$OUTPUT"
release_image --version 0.2.2 --sha "$retry" --digest "$(release_build "$retry" 0.2.2)"
expect_failure "an abandoned tag cannot bypass the minimum version guard" 'from 1.28.0 to 1.29.0 in a patch release'
expect_unpublished_patch 0.2.2

fixed=$(release 0.2.3 1.28.0 'fix: keep the supported Service version')
release_image --version 0.2.3 --sha "$fixed" --digest "$(release_build "$fixed" 0.2.3 linux/amd64,linux/arm64 "$fixed" false)"
expect_failure "an image without SBOMs fails before publishing" 'has no SBOM'
expect_unpublished_patch 0.2.3

FIXED=$(release_build "$fixed" 0.2.3)
release_image --version 0.2.3 --sha "$fixed" --digest "$FIXED"
expect_success "a compatible patch publishes after every preflight check passes"
[ "$(digest_of "$IMAGE:0.2")" = "$FIXED" ] && [ "$(digest_of "$IMAGE:0.2.3")" = "$FIXED" ] &&
  pass "the validated patch is X.Y.Z and advances X.Y" || fail "the validated patch is X.Y.Z and advances X.Y"
[ "$(digest_of "$IMAGE:latest")" = "$FIXED" ] && pass "the validated patch advances latest" || fail "the validated patch advances latest"
grep -qF '**Minimum Service Version: 1.28.0** unchanged since 0.2.0.' "$WORK/artifacts/notes.md" &&
  pass "notes compare against the published version" || fail "notes compare against the published version"

# A re-run of a published release skips the build and promotes the digest X.Y.Z already names.
release_image --version 0.2.3 --sha "$fixed" --digest "$("$RELEASE_DIR/published-digest.sh" "$IMAGE" 0.2.3)"
expect_success "the complete release sequence can be re-run on the published digest"
release_image --version 0.2.3 --sha "$fixed" --digest "$(release_build "$fixed" 0.2.3)"
expect_failure "a rebuild cannot replace a published release" 'already released as'

echo ""
echo "$PASSES passed, $FAILURES failed"
[ "$FAILURES" -eq 0 ]
