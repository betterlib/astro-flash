#!/usr/bin/env bash
# Builds one playground with each storage mode and runs the smoke test against it.
# Usage: bash playgrounds/check.sh <4|5|6|7>   (after the package itself is built)
set -euo pipefail

version="$1"
dir="playgrounds/astro-$version"

node playgrounds/sync.mjs
# npm keeps an installed copy of a file: dependency with the same version, so drop it first.
rm -rf "$dir/node_modules/astro-flash"
npm install --prefix "$dir" --no-audit --no-fund

check() {
  local storage="$1" expected="$2"
  FLASH_STORAGE="$storage" npm run --prefix "$dir" build
  node playgrounds/smoke.mjs "$dir" "$expected"
}

if [ "$version" = 4 ]; then
  check auto cookie
else
  check auto session
  check cookie cookie
fi
