#!/bin/bash
# Opens the page at fuel://app/ in the Mac's own web view, with the iPhone app's PageFiles.swift and bridge.js, and
# checks that the content security policy in index.html lets it work there. No simulator, and nothing leaves the Mac.
# Needs a Mac with Xcode. CI does not run it, so run it by hand after a change to the policy or to PageFiles.swift:
#   bash test/phone-page/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
# PageFiles looks for the page beside the program, as it does in the app.
cp -R index.html page fonts apple/Phone/bridge.js "$dir/"
xcrun swiftc -swift-version 6 -o "$dir/check" test/phone-page/main.swift apple/Phone/PageFiles.swift
"$dir/check"
