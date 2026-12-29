#!/bin/bash
# Draws docs/widgets/built on a Mac: bash docs/widgets/source/render.sh [folder for the pictures]
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/mtor-widgets.XXXXXX")
trap 'rm -rf "$work"' EXIT
out=${1:-docs/widgets/built}
mkdir -p "$out"
# The views import FuelCore, so it is built first as a module of its own. scores.json is not read here.
printf 'import Foundation\nextension Bundle { static var module: Bundle { .main } }\n' >"$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -emit-library -static -emit-module -module-name FuelCore \
  -package-name fuel -o "$work/libFuelCore.a" -emit-module-path "$work/FuelCore.swiftmodule" \
  $(find apple/FuelCore/Sources/FuelCore -name '*.swift') "$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -I "$work" -L "$work" -lFuelCore -o "$work/render" \
  docs/widgets/source/render.swift apple/PhoneWidget/{Shapes,Parts,Views}.swift apple/Widget/{TorPart,LoadPart,MitoPart}.swift \
  apple/Watch/Look/{Look,Type}.swift
"$work/render" "$out"
