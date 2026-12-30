#!/bin/bash
# Draws docs/three-cells/built on a Mac: the three cells from the app's own shapes in apple/FuelCore, beside the settled sheets.
# bash docs/three-cells/source/built.sh [folder for the pictures]   (needs Playwright 1.66.1 where Node finds it)
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/mtor-cells.XXXXXX")
trap 'rm -rf "$work"' EXIT
out=${1:-docs/three-cells/built}
# FuelCore is built first as a module of its own, as docs/widgets/source/render.sh does. scores.json is not read here:
# Sleep's steps are then the ones in the code, which a test holds to the file.
printf 'import Foundation\nextension Bundle { static var module: Bundle { .main } }\n' >"$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -emit-library -static -emit-module -enable-testing -module-name FuelCore \
  -package-name fuel -o "$work/libFuelCore.a" -emit-module-path "$work/FuelCore.swiftmodule" \
  $(find apple/FuelCore/Sources/FuelCore -name '*.swift') "$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -I "$work" -L "$work" -lFuelCore -o "$work/built" docs/three-cells/source/built.swift
"$work/built" >"$work/drawings.jsonl"
python3 -B docs/three-cells/source/built.py . "$work/drawings.jsonl" "$work/pages"
node docs/three-cells/source/shot.cjs "$work/pages" "$out"
