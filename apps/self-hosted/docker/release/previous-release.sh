#!/usr/bin/env bash
# Prints the newest published image version below VERSION, or nothing for the first release.
# Git tags enumerate release attempts; only versions present in the registry are baselines.
# Run from a clone with all release tags fetched, with Docker logged in to the registry.

set -euo pipefail

if [ $# -ne 2 ] || ! [[ "$2" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Usage: previous-release.sh <image repository> X.Y.Z" >&2
  exit 1
fi

IMAGE=$1
VERSION=$2
PREFIX='@powersync-dashboard/self-hosted@'

# Newest first: stop at the first version that customers can actually pull. A GitHub Release
# need not exist yet: its creation can fail after the image was successfully published.
TAGS=$(git tag -l "$PREFIX*" --sort=-version:refname)
for tag in $TAGS; do
  candidate=${tag#"$PREFIX"}
  [[ "$candidate" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || continue
  [ "$candidate" != "$VERSION" ] || continue
  [ "$(printf '%s\n%s\n' "$candidate" "$VERSION" | sort -V | head -1)" = "$candidate" ] || continue

  if output=$(docker buildx imagetools inspect "$IMAGE:$candidate" --format '{{json .Manifest}}' 2>&1); then
    echo "$candidate"
    exit 0
  elif [[ "$output" != *"not found"* ]]; then
    # Authentication and transport failures must never turn into a first-release baseline.
    echo "::error::Could not read $IMAGE:$candidate: $output" >&2
    exit 1
  fi
done
