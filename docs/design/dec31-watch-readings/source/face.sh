#!/bin/bash
# Draws the watch face pictures in built/ with the face parts' own views, on a Mac and with no simulator. The faces, the
# time and the other apps' places are drawn here: they are Apple's. Needs the Swift of Xcode and pngquant 3.0.3.
#   bash docs/design/dec31-watch-readings/source/face.sh [folder for the pictures]
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/mtor-face.XXXXXX")
trap 'rm -rf "$work"' EXIT
out=${1:-docs/design/dec31-watch-readings/built}
mkdir -p "$out"
printf 'import Foundation\nextension Bundle { static var module: Bundle { .main } }\n' >"$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -emit-library -static -emit-module -enable-testing -module-name FuelCore \
  -package-name fuel -o "$work/libFuelCore.a" -emit-module-path "$work/FuelCore.swiftmodule" \
  $(find apple/FuelCore/Sources/FuelCore -name '*.swift') "$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -I "$work" -L "$work" -lFuelCore -o "$work/draw" \
  docs/design/dec31-watch-readings/source/face.swift apple/Widget/{ReadingParts,TorPart,CellParts}.swift \
  apple/Watch/Look/{Look,Type}.swift
"$work/draw" "$out"
for name in 3-watch-face 4-round-parts; do pngquant --force --quality 70-95 --output "$out/$name.png" "$out/$name.png"; done
