#!/bin/bash
# Draws docs/three-cells/built/8-watch-load-colours.png on a Mac, with no simulator: the watch's own Body screen and
# the round Load face part, with each of Load's five colours.
# bash docs/three-cells/source/watch.sh [folder for the picture]
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/mtor-watch.XXXXXX")
trap 'rm -rf "$work"' EXIT
out=${1:-docs/three-cells/built}
mkdir -p "$out"
# FuelCore is built first as a module of its own, as docs/widgets/source/render.sh does. scores.json is not read here.
printf 'import Foundation\nextension Bundle { static var module: Bundle { .main } }\n' >"$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -emit-library -static -emit-module -enable-testing -module-name FuelCore \
  -package-name fuel -o "$work/libFuelCore.a" -emit-module-path "$work/FuelCore.swiftmodule" \
  $(find apple/FuelCore/Sources/FuelCore -name '*.swift') "$work/Module.swift"
# The Body screen as it is, but for the watch's own framework, which a Mac does not have: watch.swift stands in for it.
sed '/^import WatchKit$/d' apple/Watch/Body/BodyPage.swift >"$work/BodyPage.swift"
swiftc -swift-version 6 -parse-as-library -I "$work" -L "$work" -lFuelCore -o "$work/watch" \
  docs/three-cells/source/watch.swift "$work/BodyPage.swift" apple/Watch/Body/ReadingRows.swift apple/Widget/{TorPart,CellParts}.swift \
  apple/Watch/Look/{Look,Type,Parts}.swift
"$work/watch" "$out"
