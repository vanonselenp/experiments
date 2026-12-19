#!/usr/bin/env bash
# Rebuild the two desktop games without modifying the source checkout.
set -euo pipefail
source_root="${1:-$HOME/workspace/versus}"
site="$(cd "$(dirname "$0")/docs" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

build() (
  project="$source_root/$1"
  slug="$2"
  mkdir "$work/$slug"
  cp -R "$project"/{index.html,package.json,package-lock.json,src} "$work/$slug/"
  cd "$work/$slug"
  npm ci --no-audit --no-fund
  if [[ "$slug" == the-hollow-hour ]]; then
    npm run build -- --base=./
    mv dist output
  else
    npm run build
    mkdir output
    mv index.html dist output/
  fi
  cp node_modules/three/LICENSE output/THREE-LICENSE.txt
)

build codex the-hollow-hour
build game the-diviner
for slug in the-hollow-hour the-diviner; do
  mkdir -p "$site/$slug"
  # Replace generated assets while keeping the catalogue screenshot.
  rm -rf "$site/$slug/assets" "$site/$slug/dist"
  cp -R "$work/$slug/output/." "$site/$slug/"
done
