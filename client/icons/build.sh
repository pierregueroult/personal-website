#!/bin/sh
# Writes every raster icon from public/favicon.svg, the one drawing they share.
# Run from client/ after changing the favicon: sh icons/build.sh (needs ImageMagick 7).
set -eu
cd "$(dirname "$0")/.."
out=public
mark='<path d="M8 24V8h16" fill="none" stroke="#f6cf57" stroke-width="3" stroke-linecap="round"/><path d="M8 13h4M8 18h4M13 8v4M18 8v4" stroke="#b9d8c4" stroke-width="1.5"/>'
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# Full-bleed square: iOS and Android cut their own corners, so the mat fills the whole tile.
# $1 is the margin around the 32-unit drawing; a larger one keeps the mark inside Android's safe circle.
bleed() {
  size=$((32 + 2 * $1))
  printf '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-%s -%s %s %s"><rect x="-%s" y="-%s" width="%s" height="%s" fill="#1e4a39"/>%s</svg>' \
    "$1" "$1" "$size" "$size" "$1" "$1" "$size" "$size" "$mark" > "$tmp/bleed-$1.svg"
}
bleed 3
bleed 8

render() { magick -background none -density 1200 "$1" -resize "$2x$2" -depth 8 -strip "$3"; }

render "$out/favicon.svg" 16 "$tmp/16.png"
render "$out/favicon.svg" 32 "$tmp/32.png"
render "$out/favicon.svg" 48 "$tmp/48.png"
magick "$tmp/16.png" "$tmp/32.png" "$tmp/48.png" "$out/favicon.ico"
render "$tmp/bleed-3.svg" 180 "$out/apple-touch-icon.png"
render "$out/favicon.svg" 192 "$out/icon-192.png"
render "$out/favicon.svg" 512 "$out/icon-512.png"
render "$tmp/bleed-8.svg" 512 "$out/icon-maskable-512.png"
