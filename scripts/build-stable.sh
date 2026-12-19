#!/usr/bin/env bash
# Builds the last commit (not the working tree) into dist-stable/, so the game can be played on
# its own port while agents edit files: the dev server reloads the page on every edit.
#   bash scripts/build-stable.sh && npx vite preview --outDir dist-stable --port 4174 --strictPort
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
git -C "$root" archive HEAD | tar -x -C "$tmp"
ln -s "$root/node_modules" "$tmp/node_modules"
if [ -d "$root/.beads" ]; then
  rm -rf "$tmp/.beads"
  ln -s "$root/.beads" "$tmp/.beads"
fi
(cd "$tmp" && npx vite build --logLevel warn)
rm -rf "$root/dist-stable"
cp -R "$tmp/dist" "$root/dist-stable"
git -C "$root" log -1 --format='dist-stable/ now holds commit %h (%s)'
