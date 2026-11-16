#!/usr/bin/env bash
# Prints the digest X.Y.Z is published as, or nothing when it is not published yet.
# The release workflow builds an image only for an unpublished version; a re-run of a published one
# validates and promotes the image already there, so a release is never rebuilt over itself.
# Needs docker with buildx, jq, and a login to the registry.

set -euo pipefail

if [ $# -ne 2 ] || ! [[ "$2" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Usage: published-digest.sh <image repository> X.Y.Z" >&2
  exit 1
fi

if output=$(docker buildx imagetools inspect "$1:$2" --format '{{json .Manifest}}' 2>&1); then
  jq -r '.digest' <<<"$output"
elif [[ "$output" != *"not found"* ]]; then
  # Authentication and transport failures must never turn into "not published", or a re-run would
  # build a second image for a released version.
  echo "::error::Could not read $1:$2: $output" >&2
  exit 1
fi
