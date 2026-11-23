#!/usr/bin/env bash
# Prints the GitHub Release notes for a Self-hosted Dashboard release, as Markdown:
#
#   apps/self-hosted/docker/release/release-notes.sh --version X.Y.Z --sha <commit> --image <repository> --digest <digest> --previous-version <version>
#
# Every release states its Minimum Service Version, read from the source at the released commit, and
# says what changed for compatibility since the previous release: the Minimum Service Version and
# the Service API allowlist, which is the dashboard's declared Service API dependency. Fails when a
# patch release raises the Minimum Service Version, which takes at least a minor release.
#
# Run from a clone with the release tags fetched. previous-release.sh resolves the previous
# published image version; pass an empty --previous-version explicitly for the first release.

set -euo pipefail

TAG_PREFIX="v"
MSV_SOURCE="apps/self-hosted/src/service/service-status.ts"
ALLOWLIST="apps/self-hosted/docker/nginx"
# What a release ships: the app, the image, and the workspace packages it builds from.
SHIPPED=(apps/self-hosted packages/instance packages/ui)

VERSION=""
SHA=""
IMAGE=""
DIGEST=""
PREVIOUS=""
PREVIOUS_SET=false
USAGE="Usage: release-notes.sh --version X.Y.Z --sha <commit> --image <repository> --digest <digest> --previous-version <version>"

while [ $# -gt 0 ]; do
  case "$1" in
    --version) VERSION=${2:-}; shift 2 ;;
    --sha) SHA=${2:-}; shift 2 ;;
    --image) IMAGE=${2:-}; shift 2 ;;
    --digest) DIGEST=${2:-}; shift 2 ;;
    --previous-version) PREVIOUS=${2-}; PREVIOUS_SET=true; shift 2 ;;
    *)
      echo "Error: unknown argument '$1'" >&2
      echo "$USAGE" >&2
      exit 1
      ;;
  esac
done

if [ -z "$VERSION" ] || [ -z "$SHA" ] || [ -z "$IMAGE" ] || [ -z "$DIGEST" ] || [ "$PREVIOUS_SET" != true ]; then
  echo "$USAGE" >&2
  exit 1
fi

# msv_at COMMIT: prints the Minimum Service Version in the source at COMMIT.
msv_at() {
  git show "$1:$MSV_SOURCE" | sed -nE "s/^export const MINIMUM_SERVICE_VERSION = '([0-9]+\.[0-9]+\.[0-9]+)';$/\1/p"
}

# version_lt A B: whether version A sorts before version B.
version_lt() {
  [ "$1" != "$2" ] && [ "$(printf '%s\n%s\n' "$1" "$2" | sort -V | head -1)" = "$1" ]
}

MSV=$(msv_at "$SHA")
if [ -z "$MSV" ]; then
  echo "::error::Could not read MINIMUM_SERVICE_VERSION from $MSV_SOURCE at $SHA." >&2
  exit 1
fi

if [ -n "$PREVIOUS" ] && { ! [[ "$PREVIOUS" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || ! version_lt "$PREVIOUS" "$VERSION"; }; then
  echo "::error::Previous version '$PREVIOUS' must precede $VERSION." >&2
  exit 1
fi

MINOR=${VERSION%.*}

# Everything is worked out before anything is printed, so a failed check prints no partial notes.
MSV_NOTE=""
ALLOWLIST_CHANGES=""
if [ -n "$PREVIOUS" ]; then
  PREVIOUS_TAG="$TAG_PREFIX$PREVIOUS"
  PREVIOUS_MSV=$(msv_at "$PREVIOUS_TAG")
  if [ -z "$PREVIOUS_MSV" ]; then
    echo "::error::Could not read MINIMUM_SERVICE_VERSION from $MSV_SOURCE at $PREVIOUS_TAG." >&2
    exit 1
  fi

  if [ "$MSV" = "$PREVIOUS_MSV" ]; then
    MSV_NOTE=" unchanged since $PREVIOUS."
  elif version_lt "$PREVIOUS_MSV" "$MSV"; then
    if [ "${PREVIOUS%.*}" = "$MINOR" ]; then
      echo "::error::$VERSION raises the Minimum Service Version from $PREVIOUS_MSV to $MSV in a patch release. Raising it takes at least a minor release." >&2
      exit 1
    fi
    MSV_NOTE=" raised from $PREVIOUS_MSV. Upgrade the Service before upgrading the dashboard; on an older Service, stay on \`${PREVIOUS%.*}\`."
  else
    MSV_NOTE=" lowered from $PREVIOUS_MSV."
  fi

  if ! git diff --quiet "$PREVIOUS_TAG" "$SHA" -- "$ALLOWLIST"; then
    ALLOWLIST_CHANGES=$(git log --format='- %s (%h)' "$PREVIOUS_TAG..$SHA" -- "$ALLOWLIST")
  fi

  CHANGES=$(git log --no-merges --format='- %s (%h)' "$PREVIOUS_TAG..$SHA" -- "${SHIPPED[@]}")
fi

echo "## PowerSync Self-hosted Dashboard $VERSION"
echo ""
if [ -z "$PREVIOUS" ]; then
  echo "First release. Requires PowerSync Service $MSV or later."
else
  echo "### Changes since $PREVIOUS"
  echo ""
  echo "${CHANGES:-- No changes to the app, image, or the packages it builds from.}"
fi
echo ""
echo "---"
echo "**Minimum Service Version: $MSV**$MSV_NOTE"
echo ""
if [ -n "$ALLOWLIST_CHANGES" ]; then
  echo "**Service API allowlist changed since $PREVIOUS:**"
  echo ""
  echo "$ALLOWLIST_CHANGES"
  echo ""
fi
echo "<details>"
echo "  <summary>Click to see image details</summary>"
echo ""
echo "| Image | |"
echo "| --- | --- |"
echo "| Tags | \`$IMAGE:$VERSION\`, \`$IMAGE:$MINOR\` |"
echo "| Digest | \`$DIGEST\` |"
echo "| Platforms | \`linux/amd64\`, \`linux/arm64\` |"
echo "| Source | $SHA |"
echo ""
echo "Pin \`$VERSION\` or the digest for a fixed image; \`$MINOR\` moves to each patch release in this line."
echo "The \`latest\` tag tracks the newest release across all lines."
echo "The SPDX SBOM for each platform is attached to this release and to the image."
echo "</details>"
