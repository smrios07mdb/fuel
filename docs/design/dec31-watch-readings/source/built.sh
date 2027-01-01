#!/bin/bash
# Draws the two pictures in built/: the watch's Body page with its list, with the app's own views, on a Mac and with no
# simulator. Needs the Swift of Xcode and pngquant 3.0.3. The times in them are those of the day they are drawn.
#   bash docs/design/dec31-watch-readings/source/built.sh [folder for the pictures]
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/mtor-watch-built.XXXXXX")
trap 'rm -rf "$work"' EXIT
out=${1:-docs/design/dec31-watch-readings/built}
mkdir -p "$out"
printf 'import Foundation\nextension Bundle { static var module: Bundle { .main } }\n' >"$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -emit-library -static -emit-module -enable-testing -module-name FuelCore \
  -package-name fuel -o "$work/libFuelCore.a" -emit-module-path "$work/FuelCore.swiftmodule" \
  $(find apple/FuelCore/Sources/FuelCore -name '*.swift') "$work/Module.swift"
mkdir "$work/views"
for file in apple/Watch/SettingsScreen.swift apple/Watch/Body/{BodyPage,ReadingRows,AppleScreen}.swift apple/Watch/Food/*.swift \
  apple/Watch/Look/*.swift apple/Watch/Training/*.swift apple/Watch/Workout/{FinishScreen,HeartChip,RestScreen}.swift \
  apple/Widget/{TorPart,CellParts}.swift; do
  sed -e '/^import WatchKit$/d' -e 's/Capsule()\.strokeBorder/RoundedRectangle(cornerRadius: 21.9, style: .circular).strokeBorder/' \
    "$file" >"$work/views/$(basename "$file")"
done
# The stand-ins of watch.swift, without its own pictures.
awk '/^\/\/ MARK: The pictures/{exit} {print}' docs/design/dec31-watch-readings/source/watch.swift >"$work/built.swift"
cat docs/design/dec31-watch-readings/source/built.swift >>"$work/built.swift"
swiftc -swift-version 6 -parse-as-library -I "$work" -L "$work" -lFuelCore -o "$work/draw" "$work/built.swift" \
  "$work"/views/*.swift
"$work/draw" "$out"
for name in 1-main-screen 2-states; do pngquant --force --quality 70-95 --output "$out/$name.png" "$out/$name.png"; done
