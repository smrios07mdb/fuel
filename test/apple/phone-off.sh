#!/bin/bash
# The iPhone and watch apps together, with the iPhone off, on a paired pair of simulators and made-up data.
# Run it from any folder: bash test/apple/phone-off.sh
# It needs a Mac with Xcode, XcodeGen and Node 24, and takes about 15 minutes. It makes its own two
# simulators and deletes them at the end. KEEP=1 keeps them. Logs are in apple/build/phone-off/logs.
set -euo pipefail
unset CDPATH
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
for tool in xcodebuild xcodegen node; do
  command -v "$tool" >/dev/null || { echo "$tool is not installed." >&2; exit 1; }
done
exec node test/apple/phone-off.mjs
