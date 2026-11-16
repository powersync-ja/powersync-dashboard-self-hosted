#!/usr/bin/env bash
# Writes the SBOM attached to each platform of an image, as SPDX JSON, for publishing with a
# release:
#
#   apps/self-hosted/docker/release/export-sbom.sh <image>@<digest> <out-dir> <file-prefix>
#
# Writes <out-dir>/<file-prefix>-<os>-<arch>.spdx.json per platform and prints each path. The SBOM
# is the one BuildKit attached when the release's image was built, so it describes exactly that
# image. Fails when a platform has none. Needs docker with buildx, jq, and a login to the registry.

set -euo pipefail

if [ $# -ne 3 ]; then
  echo "Usage: export-sbom.sh <image>@<digest> <out-dir> <file-prefix>" >&2
  exit 1
fi

REF=$1
OUT_DIR=$2
PREFIX=$3

SBOMS=$(docker buildx imagetools inspect "$REF" --format '{{json .SBOM}}')
PLATFORMS=$(docker buildx imagetools inspect "$REF" --format '{{json .Manifest}}' |
  jq -r '.manifests[] | select(.platform.os != "unknown") | "\(.platform.os)/\(.platform.architecture)"')

mkdir -p "$OUT_DIR"
for platform in $PLATFORMS; do
  file="$OUT_DIR/$PREFIX-${platform//\//-}.spdx.json"
  if ! jq -e --arg platform "$platform" '.[$platform].SPDX // empty' <<<"$SBOMS" >"$file"; then
    rm -f "$file"
    echo "::error::$REF has no SBOM for $platform. Release images are built with --sbom=true." >&2
    exit 1
  fi
  echo "$file"
done
