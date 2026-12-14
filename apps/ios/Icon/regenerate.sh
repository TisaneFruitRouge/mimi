#!/usr/bin/env bash
# Render the full-bleed iPhone tile and the two animation layers from the desktop masters.
# Needs rsvg-convert (librsvg) and ImageMagick 7.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
assets="$here/../Mimi/Assets.xcassets"
source_dir="$here/../../desktop/src-tauri/icons/source"
tmp="$(mktemp -d)"
trap 'rm -r "$tmp"' EXIT

# librsvg resolves images relative to the parent drawing.
cp "$here/icon.svg" "$source_dir"/{mascot.svg,body.png,sprout.png} "$tmp/"
rsvg-convert -w 1024 -h 1024 -b "#fffefa" "$tmp/icon.svg" -o "$assets/AppIcon.appiconset/icon-1024.png"
magick "$source_dir/body.png" -resize 384 -strip "$assets/MascotBody.imageset/body.png"
magick "$source_dir/sprout.png" -resize 192 -strip "$assets/MascotSprout.imageset/sprout.png"
