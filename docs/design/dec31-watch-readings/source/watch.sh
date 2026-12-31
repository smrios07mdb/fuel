#!/bin/bash
# Draws the watch's Body page as built, with the app's own views, on a Mac and with no simulator:
#   bash docs/design/dec31-watch-readings/source/watch.sh <folder for the pictures>
# No Swift file of the app is changed: the views are copied to a temporary folder, and only the copies lose
# `import WatchKit` and get a pill edge a Mac draws cleanly. As docs/design/dec30-one-app/source/watch.sh.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/mtor-watch-readings.XXXXXX")
trap 'rm -rf "$work"' EXIT
out=${1:?the folder for the pictures}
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
swiftc -swift-version 6 -parse-as-library -I "$work" -L "$work" -lFuelCore -o "$work/draw" \
  docs/design/dec31-watch-readings/source/watch.swift "$work"/views/*.swift
"$work/draw" "$out"
