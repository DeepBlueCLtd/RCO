#!/bin/sh
# Build the RCO image (Containerfile) for linux/amd64.
#
#   scripts/container/build.sh [version]    # default: dev
#
# Uses podman if installed, else docker. The VITE_* build values come from
# .env; .env itself never enters the build (.containerignore).
set -eu
cd "$(dirname "$0")/../.."

VERSION="${1:-dev}"
REVISION="$(git rev-parse HEAD 2>/dev/null || echo unknown)"
ENGINE="${CONTAINER_ENGINE:-$(command -v podman >/dev/null 2>&1 && echo podman || echo docker)}"

# Docker image format: podman ignores HEALTHCHECK in OCI-format images
if [ "$ENGINE" = podman ]; then
  set -- --format docker
else
  set -- --provenance=false --sbom=false
fi
if [ -n "${NODE_IMAGE:-}" ]; then
  set -- "$@" --build-arg "NODE_IMAGE=$NODE_IMAGE"
fi

env_value() {
  sed -n "s/^$1=//p" .env | tr -d '"' | tail -n 1
}

"$ENGINE" build \
  --file Containerfile \
  --platform linux/amd64 \
  "$@" \
  --build-arg VERSION="$VERSION" \
  --build-arg REVISION="$REVISION" \
  --build-arg VITE_DATA_VERSION="$(env_value VITE_DATA_VERSION)" \
  --build-arg VITE_APP_VERSION="$(env_value VITE_APP_VERSION)" \
  --tag "rco:$VERSION" \
  .
