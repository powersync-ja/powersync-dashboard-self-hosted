#!/usr/bin/env bash
# Tags the Self-hosted Dashboard release image without rebuilding it:
#
#   apps/self-hosted/docker/release/promote.sh --image <repository> --sha <commit> --version X.Y.Z --digest <digest> [--dry-run]
#
# The image is <repository>@<digest>: the release's build, pushed untagged by digest, or the image
# X.Y.Z already names when a release is re-run. It is tagged X.Y.Z, X.Y when it is the newest patch
# in that line, and latest when it is the newest release across all lines. Every tag names the
# image's own index, so the release keeps its digest, platforms and SBOM. Use release.sh to
# validate compatibility and SBOMs before promotion.
#
# Fails, changing nothing, when the image is missing, is not built for every release platform, or
# is labelled with a version other than X.Y.Z or a revision other than <commit>. Safe to re-run:
# X.Y.Z already on the image's digest is left as it is, and X.Y.Z on any other digest is an error,
# because a release is never re-pointed.
#
# Writes digest=<digest> and minor_moved=<true|false> to $GITHUB_OUTPUT when it is set. Needs
# docker with buildx, jq, and a login to the registry.

set -euo pipefail

# The platforms of the PowerSync Service image, which a release must match.
PLATFORMS=(linux/amd64 linux/arm64)

IMAGE=""
SHA=""
VERSION=""
DIGEST=""
DRY_RUN=false
USAGE="Usage: promote.sh --image <repository> --sha <commit> --version X.Y.Z --digest <digest> [--dry-run]"

while [ $# -gt 0 ]; do
  case "$1" in
    --image) IMAGE=${2:-}; shift 2 ;;
    --sha) SHA=${2:-}; shift 2 ;;
    --version) VERSION=${2:-}; shift 2 ;;
    --digest) DIGEST=${2:?Missing digest}; shift 2 ;;
    --dry-run) DRY_RUN=true; shift ;;
    *)
      echo "Error: unknown argument '$1'" >&2
      echo "$USAGE" >&2
      exit 1
      ;;
  esac
done

if [ -z "$IMAGE" ] || [ -z "$SHA" ] || [ -z "$VERSION" ] || [ -z "$DIGEST" ]; then
  echo "$USAGE" >&2
  exit 1
fi

error() {
  # Annotates the run in GitHub Actions, and reads as a plain error anywhere else.
  echo "::error::$1" >&2
  exit 1
}

if ! [[ "$VERSION" =~ ^([0-9]+)\.([0-9]+)\.([0-9]+)$ ]]; then
  error "'$VERSION' is not a plain X.Y.Z version."
fi
MINOR="${BASH_REMATCH[1]}.${BASH_REMATCH[2]}"

if ! [[ "$SHA" =~ ^[0-9a-f]{40}$ ]]; then
  error "'$SHA' is not a full commit SHA. Images are labelled with the full SHA of their revision."
fi

if ! [[ "$DIGEST" =~ ^sha256:[0-9a-f]{64}$ ]]; then
  error "'$DIGEST' is not a SHA-256 image digest."
fi
BUILD="$IMAGE@$DIGEST"

# inspect REF: prints REF's index as JSON, or nothing when REF does not exist. Any other failure,
# such as a missing login, is an error rather than "does not exist".
inspect() {
  local output
  if output=$(docker buildx imagetools inspect "$1" --format '{{json .Manifest}}' 2>&1); then
    printf '%s' "$output"
  elif [[ "$output" == *"not found"* ]]; then
    return 0
  else
    error "Could not read $1: $output"
  fi
}

# labels REF: prints a JSON object of platform -> image labels.
labels() {
  docker buildx imagetools inspect "$1" --format '{{json .Image}}' | jq -c 'map_values(.config.Labels // {})'
}

# distinct_label LABELS NAME: prints the distinct values of label NAME across platforms, joined by
# commas, so a value that differs between platforms never matches a single expected value.
distinct_label() {
  jq -r --arg name "$2" '[.[] | .[$name] // ""] | unique | join(",")' <<<"$1"
}

# --- The image ------------------------------------------------------------------------------------

echo "Image $BUILD"

INDEX=$(inspect "$BUILD")
if [ -z "$INDEX" ]; then
  error "No image $BUILD. The release workflow pushes it before promoting it; did its build job finish?"
fi

MEDIA_TYPE=$(jq -r '.mediaType' <<<"$INDEX")
if [[ "$MEDIA_TYPE" != *index* && "$MEDIA_TYPE" != *manifest.list* ]]; then
  error "$BUILD is a single-platform image ($MEDIA_TYPE). A release needs ${PLATFORMS[*]}."
fi

BUILT=$(jq -r '[.manifests[] | select(.platform.os != "unknown") | "\(.platform.os)/\(.platform.architecture)"] | sort | join(" ")' <<<"$INDEX")
for platform in "${PLATFORMS[@]}"; do
  if [[ " $BUILT " != *" $platform "* ]]; then
    error "$BUILD is built for '$BUILT', not $platform. A release needs ${PLATFORMS[*]}."
  fi
done

LABELS=$(labels "$BUILD")
BUILT_VERSION=$(distinct_label "$LABELS" org.opencontainers.image.version)
if [ "$BUILT_VERSION" != "$VERSION" ]; then
  error "$BUILD was built as version '$BUILT_VERSION', not $VERSION. A release is of the version in apps/self-hosted/package.json at the released commit."
fi
BUILT_REVISION=$(distinct_label "$LABELS" org.opencontainers.image.revision)
if [ "$BUILT_REVISION" != "$SHA" ]; then
  error "$BUILD was built from revision '$BUILT_REVISION', not $SHA."
fi

echo "  digest    $DIGEST"
echo "  platforms $BUILT"
echo "  version   $BUILT_VERSION"

# --- Tagging --------------------------------------------------------------------------------------

# retag TAG: points IMAGE:TAG at the image's index, and checks the digest was kept.
retag() {
  if [ "$DRY_RUN" = true ]; then
    echo "  dry run: would tag $IMAGE:$1 -> $DIGEST"
    return 0
  fi
  docker buildx imagetools create --tag "$IMAGE:$1" "$IMAGE@$DIGEST" >/dev/null 2>&1 ||
    error "Could not tag $IMAGE:$1 -> $DIGEST."
  local tagged
  tagged=$(inspect "$IMAGE:$1" | jq -r '.digest')
  [ "$tagged" = "$DIGEST" ] || error "$IMAGE:$1 is $tagged after tagging, not the release build's $DIGEST."
  echo "  tagged $IMAGE:$1 -> $DIGEST"
}

echo "Release $VERSION"

RELEASED=$(inspect "$IMAGE:$VERSION")
if [ -z "$RELEASED" ]; then
  retag "$VERSION"
else
  RELEASED_DIGEST=$(jq -r '.digest' <<<"$RELEASED")
  if [ "$RELEASED_DIGEST" != "$DIGEST" ]; then
    error "$IMAGE:$VERSION is already released as $RELEASED_DIGEST, not this build's $DIGEST. A release is never re-pointed: fix forward with a new version."
  fi
  echo "  $IMAGE:$VERSION is already $DIGEST"
fi

# X.Y moves forward only: re-running an older patch's release must not take it back.
echo "Release line $MINOR"

MINOR_MOVED=false
CURRENT=$(inspect "$IMAGE:$MINOR")
if [ -z "$CURRENT" ]; then
  retag "$MINOR"
  MINOR_MOVED=true
else
  CURRENT_DIGEST=$(jq -r '.digest' <<<"$CURRENT")
  CURRENT_VERSION=$(distinct_label "$(labels "$IMAGE:$MINOR")" org.opencontainers.image.version)
  if [ "$CURRENT_DIGEST" = "$DIGEST" ]; then
    echo "  $IMAGE:$MINOR is already $DIGEST"
  elif [[ "$CURRENT_VERSION" != "$MINOR".* ]] || ! [[ "${CURRENT_VERSION##*.}" =~ ^[0-9]+$ ]]; then
    error "$IMAGE:$MINOR is version '$CURRENT_VERSION', which is not in the $MINOR line."
  elif [ "${CURRENT_VERSION##*.}" -gt "${VERSION##*.}" ]; then
    echo "  $IMAGE:$MINOR stays on the newer $CURRENT_VERSION"
  else
    retag "$MINOR"
    MINOR_MOVED=true
  fi
fi

# latest moves forward across release lines, independently of X.Y.
echo "Latest release"

LATEST=$(inspect "$IMAGE:latest")
if [ -z "$LATEST" ]; then
  retag latest
else
  LATEST_DIGEST=$(jq -r '.digest' <<<"$LATEST")
  if [ "$LATEST_DIGEST" = "$DIGEST" ]; then
    echo "  $IMAGE:latest is already $DIGEST"
  else
    LATEST_VERSION=$(distinct_label "$(labels "$IMAGE@$LATEST_DIGEST")" org.opencontainers.image.version)
    if ! [[ "$LATEST_VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
      error "$IMAGE:latest is version '$LATEST_VERSION', which is not a plain X.Y.Z version."
    fi
    if [ "$(printf '%s\n%s\n' "$LATEST_VERSION" "$VERSION" | sort -V | tail -1)" = "$VERSION" ]; then
      retag latest
    else
      echo "  $IMAGE:latest stays on the newer $LATEST_VERSION"
    fi
  fi
fi

if [ -n "${GITHUB_OUTPUT:-}" ]; then
  {
    echo "digest=$DIGEST"
    echo "minor_moved=$MINOR_MOVED"
  } >>"$GITHUB_OUTPUT"
fi
