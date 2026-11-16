#!/usr/bin/env bash
# Validates the image built for a release, prepares its release artifacts, then promotes exactly
# that digest. CI and the local registry tests use this same sequence. GitHub Release
# publication follows it.
#
#   release.sh --image <repository> --sha <commit> --version X.Y.Z --output-dir <directory> [--digest <digest>] [--dry-run]
#
# --digest is the release's build, pushed untagged, or the image X.Y.Z already names on a re-run.
# --dry-run performs all validation and writes artifacts, but changes no image tags. A dry run
# without --digest has no pushed image to check: it previews the notes, with the digest still to be
# assigned, and skips the SBOMs.

set -euo pipefail

RELEASE_DIR=$(cd "$(dirname "$0")" && pwd)
IMAGE=""
SHA=""
VERSION=""
DIGEST=""
OUT_DIR=""
DRY_RUN=false
USAGE="Usage: release.sh --image <repository> --sha <commit> --version X.Y.Z --output-dir <directory> [--digest <digest>] [--dry-run]"

while [ $# -gt 0 ]; do
  case "$1" in
    --image) IMAGE=${2:-}; shift 2 ;;
    --sha) SHA=${2:-}; shift 2 ;;
    --version) VERSION=${2:-}; shift 2 ;;
    --digest) DIGEST=${2:-}; shift 2 ;;
    --output-dir) OUT_DIR=${2:-}; shift 2 ;;
    --dry-run) DRY_RUN=true; shift ;;
    *) echo "$USAGE" >&2; exit 1 ;;
  esac
done

if [ -z "$IMAGE" ] || [ -z "$SHA" ] || [ -z "$VERSION" ] || [ -z "$OUT_DIR" ]; then
  echo "$USAGE" >&2
  exit 1
fi
if [ -z "$DIGEST" ] && [ "$DRY_RUN" != true ]; then
  echo "A release needs --digest, the image to promote; only a dry run can go without one." >&2
  echo "$USAGE" >&2
  exit 1
fi

args=(--image "$IMAGE" --sha "$SHA" --version "$VERSION")
if [ -n "$DIGEST" ]; then
  "$RELEASE_DIR/promote.sh" "${args[@]}" --digest "$DIGEST" --dry-run
fi

PREVIOUS=$("$RELEASE_DIR/previous-release.sh" "$IMAGE" "$VERSION")
mkdir -p "$OUT_DIR"
"$RELEASE_DIR/release-notes.sh" "${args[@]}" --digest "${DIGEST:-assigned at release}" \
  --previous-version "$PREVIOUS" >"$OUT_DIR/notes.md"

if [ -z "$DIGEST" ]; then
  echo "Dry run without a pushed image: previewed the notes; SBOMs and tags are left to the release."
  exit 0
fi

"$RELEASE_DIR/export-sbom.sh" "$IMAGE@$DIGEST" "$OUT_DIR/sbom" "powersync-dashboard-$VERSION"

# All checks have passed: promote the digest they validated.
args+=(--digest "$DIGEST")
if [ "$DRY_RUN" = true ]; then args+=(--dry-run); fi
"$RELEASE_DIR/promote.sh" "${args[@]}"
