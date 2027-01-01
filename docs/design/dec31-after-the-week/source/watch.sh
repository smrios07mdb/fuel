#!/bin/bash
# Draws every screen of the watch app with the app's own views, on a Mac and with no simulator:
#   bash docs/design/dec31-after-the-week/source/watch.sh <folder for the pictures> <pack.json> <the pack's day, as 2030-01-15>
#   AFTER=1 bash ... the same screens with the change README.md proposes for the watch
# The day is the day the script runs on: a score of another day is drawn as an old one.
# pack.cjs and watch.swift are the ones of docs/design/dec30-one-app/source. pack.cjs makes the pack with the real page. No Swift file of the app is changed: the views are copied
# to a temporary folder, and only the copies lose `import WatchKit` and get a pill edge a Mac draws cleanly.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/mtor-one-app.XXXXXX")
trap 'rm -rf "$work"' EXIT
out=${1:?the folder for the pictures}
pack=${2:?the pack the page made}
day=${3:?the day of the pack}
mkdir -p "$out"
# The views import FuelCore, so it is built first as a module of its own, as docs/widgets/source/render.sh does.
# With testing on, so that watch.swift can make up a live ATP.
printf 'import Foundation\nextension Bundle { static var module: Bundle { .main } }\n' >"$work/Module.swift"
swiftc -swift-version 6 -parse-as-library -emit-library -static -emit-module -enable-testing -module-name FuelCore \
  -package-name fuel -o "$work/libFuelCore.a" -emit-module-path "$work/FuelCore.swiftmodule" \
  $(find apple/FuelCore/Sources/FuelCore -name '*.swift') "$work/Module.swift"
# Every view of the watch app. What is left out talks to the watch itself and has a stand-in in watch.swift: the
# model, the live workout, the two Health readers, the rest alarm and the app's first view.
mkdir "$work/views"
for file in apple/Watch/SettingsScreen.swift apple/Watch/Body/{BodyPage,ReadingRows,AppleScreen}.swift apple/Watch/Food/*.swift \
  apple/Watch/Look/*.swift apple/Watch/Training/*.swift apple/Watch/Workout/{FinishScreen,HeartChip,RestScreen}.swift \
  apple/Widget/{TorPart,CellParts}.swift; do
  # A Mac draws small strokes at the sides of a capsule's edge that the watch does not: the copies take a rounded box.
  sed -e '/^import WatchKit$/d' -e 's/Capsule()\.strokeBorder/RoundedRectangle(cornerRadius: 21.9, style: .circular).strokeBorder/' \
    "$file" >"$work/views/$(basename "$file")"
done
# AFTER=1: the proposed change of README.md, made in the copies. Each must be found once, or the view has changed and
# this script must follow it.
if [ "${AFTER:-}" = 1 ]; then
  change() {
    [ "$(grep -cF -- "$2" "$work/views/$1")" = 1 ] || { echo "watch.sh: \"$2\" is not once in $1" >&2; exit 1; }
    python3 -c 'import sys;p,a,b=sys.argv[1:];s=open(p).read();open(p,"w").write(s.replace(a,b))' "$work/views/$1" "$2" "$3"
  }
  # 5. The line under the three cells says whose aim it is.
  change BodyPage.swift 'let lead = Text(aim.lead).font(Type.sans(16))' 'let lead = Text("Load " + aim.lead.lowercased()).font(Type.sans(16))'
fi
swiftc -swift-version 6 -parse-as-library -I "$work" -L "$work" -lFuelCore -o "$work/draw" \
  docs/design/dec30-one-app/source/watch.swift "$work"/views/*.swift
"$work/draw" "$out" "$pack" "$day"
