#!/bin/bash
# Draws docs/body/double-tap.png from the app's own notice, on a Mac: bash docs/body/source/double-tap.sh
# The view is taken out of the app's file as it is. Only its Undo button does nothing here. iOS puts its own frame
# round it, which is not drawn. Every number is made up.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/mtor-double-tap.XXXXXX")
trap 'rm -rf "$work"' EXIT
view=apple/Phone/LogReadiness.swift
for once in 'private struct ReadinessNotice: View {' 'Button(intent: UndoReadiness(id: id, added: notice.added)) {'; do
  [ "$(grep -cF -- "$once" "$view")" = 1 ] || { echo "double-tap.sh: \"$once\" is not once in $view" >&2; exit 1; }
done
{
  printf 'import FuelCore\nimport SwiftUI\n'
  sed -n '/^private struct ReadinessNotice: View {$/,$p' "$view" |
    sed -e 's/^private struct/struct/' -e 's/if let id = notice.undo {/if notice.undo != nil {/' \
      -e 's/Button(intent: UndoReadiness(id: id, added: notice.added)) {/Button {} label: {/'
} >"$work/Notice.swift"
printf 'import Foundation\nextension Bundle { static var module: Bundle { .main } }\n' >"$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -emit-library -static -emit-module -module-name FuelCore \
  -package-name fuelcore -o "$work/libFuelCore.a" -emit-module-path "$work/FuelCore.swiftmodule" \
  $(find apple/FuelCore/Sources/FuelCore -name '*.swift') "$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -I "$work" -L "$work" -lFuelCore -o "$work/draw" \
  docs/body/source/double-tap.swift "$work/Notice.swift"
"$work/draw"
