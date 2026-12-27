#!/bin/bash
# Draws the watch screen "What does Apple say?" on a Mac, with rows 36, 44 and 40 high, on the largest and the
# smallest watch: bash docs/text-size/source/watch.sh <folder for the pictures>
# draw.cjs then lays them out as pictures 05 and 06. No Swift file of the app is changed: the view is copied to a
# temporary folder, and the copy is what gets the other row heights.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/mtor-text-size.XXXXXX")
trap 'rm -rf "$work"' EXIT
out=${1:?the folder for the pictures}
mkdir -p "$out"
# The copy of the view: no WatchKit, the row height as a number of watch.swift, and the state after a log of 7 with
# two words. Each change must be made exactly once, or the view has changed and this script must follow it.
view=apple/Watch/Body/AppleScreen.swift
once() { [ "$(grep -cF -- "$1" "$view")" = 1 ] || { echo "watch.sh: \"$1\" is not once in $view" >&2; exit 1; }; }
once 'import WatchKit'
once '.frame(height: 40)'
once '@State private var crown = 5.0'
once '@State private var turned = false'
once '@State private var answers = AppleAnswers()'
once 'WKInterfaceDevice.current().play(.click)'
sed -e '/^import WatchKit$/d' \
  -e 's/\.frame(height: 40)/.frame(height: rowHigh)/' \
  -e 's/@State private var crown = 5\.0/@State private var crown = 7.0/' \
  -e 's/@State private var turned = false/@State private var turned = true/' \
  -e 's/@State private var answers = AppleAnswers()/@State private var answers = madeUpAnswers()/' \
  -e '/WKInterfaceDevice\.current()\.play(\.click)/d' "$view" >"$work/AppleScreen.swift"
# The view imports FuelCore, so it is built first as a module of its own, as docs/widgets/source/render.sh does.
printf 'import Foundation\nextension Bundle { static var module: Bundle { .main } }\n' >"$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -emit-library -static -emit-module -module-name FuelCore \
  -o "$work/libFuelCore.a" -emit-module-path "$work/FuelCore.swiftmodule" \
  $(find apple/FuelCore/Sources/FuelCore -name '*.swift') "$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -I "$work" -L "$work" -lFuelCore -o "$work/draw" \
  docs/text-size/source/watch.swift "$work/AppleScreen.swift" apple/Watch/Look/{Look,Type,Parts}.swift \
  apple/Watch/Workout/HeartChip.swift
"$work/draw" "$out"
