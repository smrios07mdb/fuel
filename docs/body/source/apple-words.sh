#!/bin/bash
# Draws docs/body/apple-words.png from the app's own view, on a Mac: bash docs/body/source/apple-words.sh
# No Swift file of the app is changed: the view is copied to a temporary folder, and the copy starts after a log.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/mtor-apple-words.XXXXXX")
trap 'rm -rf "$work"' EXIT
# The copy of the view: no WatchKit, a list that apple-words.swift can name, and the state after a log of 7. Each
# change must be made exactly once, or the view has changed and this script must follow it.
view=apple/Watch/Body/AppleScreen.swift
once() { [ "$(grep -cF -- "$1" "$view")" = 1 ] || { echo "apple-words.sh: \"$1\" is not once in $view" >&2; exit 1; }; }
once 'import WatchKit'
once 'private struct ApplePartList'
once '@State private var crown = 5.0'
once '@State private var turned = false'
once '@State private var answers = AppleAnswers()'
once 'WKInterfaceDevice.current().play(.click)'
sed -e '/^import WatchKit$/d' \
  -e 's/^private struct ApplePartList/struct ApplePartList/' \
  -e 's/@State private var crown = 5\.0/@State private var crown = 7.0/' \
  -e 's/@State private var turned = false/@State private var turned = true/' \
  -e 's/@State private var answers = AppleAnswers()/@State private var answers = madeUpAnswers()/' \
  -e '/WKInterfaceDevice\.current()\.play(\.click)/d' "$view" >"$work/AppleScreen.swift"
# The view imports FuelCore, so it is built first as a module of its own.
printf 'import Foundation\nextension Bundle { static var module: Bundle { .main } }\n' >"$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -emit-library -static -emit-module -module-name FuelCore \
  -package-name fuelcore -o "$work/libFuelCore.a" -emit-module-path "$work/FuelCore.swiftmodule" \
  $(find apple/FuelCore/Sources/FuelCore -name '*.swift') "$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -I "$work" -L "$work" -lFuelCore -o "$work/draw" \
  docs/body/source/apple-words.swift "$work/AppleScreen.swift" apple/Watch/Look/{Look,Type,Parts}.swift \
  apple/Watch/Workout/HeartChip.swift
"$work/draw"
