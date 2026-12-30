#!/usr/bin/env bash
# Pack the transparent Cycles catalogue renders into one lazy HUD texture: weapons from weapons/portrait.py,
# worn pieces from studio.py.
set -euo pipefail
out=public/assets/field/inventory.webp
masters=${1:-$HOME/.cache/collex/foundry}
files=()
for model in halberd baton shotgun rifle proptool head chest gloves boots lanyard; do
  files+=("$masters/$model-2k.png")
done
montage "${files[@]}" -background none -tile 5x2 -geometry 256x256+0+0 -strip -quality 91 "$out"
