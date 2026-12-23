#!/bin/bash
# Tests what install.sh does before and around the build. It runs a copy of the
# script with a made-up home folder and device list, and the build and install
# commands faked, so no real device is touched. Needs a Mac, for plutil.
# Run it from any folder: bash apple/install_test.sh
set -euo pipefail
unset CDPATH

SCRIPT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/install.sh"
ROOT=$(mktemp -d "${TMPDIR:-/tmp}/fuel-install-test.XXXXXX")
trap 'rm -rf "$ROOT"' EXIT
FAILURES=0

fake() {
  printf '#!/bin/bash\n%s\n' "$2" >"$CASE/bin/$1"
  chmod +x "$CASE/bin/$1"
}

# device <type> <udid>
device() {
  printf '{"properties":{"hardware":{"deviceType":"%s","reality":"physical","udid":"%s"},"connection":{"pairingState":"paired"},"state":{"name":"My %s"}}}' "$1" "$2" "$1"
}

# The same device under the field names that earlier Xcode releases use.
older_device() {
  printf '{"hardwareProperties":{"deviceType":"%s","reality":"physical","udid":"%s"},"connectionProperties":{"pairingState":"paired"},"deviceProperties":{"name":"My %s"}}' "$1" "$2" "$1"
}

# setup <case> <device>... makes a signed-in home and a device list.
setup() {
  CASE="$ROOT/$1"
  shift
  mkdir -p "$CASE/bin" "$CASE/apple" "$CASE/home/.config/fuel"
  echo 'DEVELOPMENT_TEAM = ABCDE12345' >"$CASE/home/.config/fuel/signing.xcconfig"
  cp "$SCRIPT" "$CASE/apple/install.sh"
  (
    IFS=,
    echo "{\"result\":{\"devices\":[$*]}}"
  ) >"$CASE/devices.json"
  : >"$CASE/calls"

  fake xcodegen 'exit 0'
  fake xcodebuild "echo \"xcodebuild \$*\" >>'$CASE/calls'"
  fake xcrun "if [[ \$2 == list ]]; then
  while [[ \$1 != --json-output ]]; do shift; done
  cp '$CASE/devices.json' \"\$2\"
else
  echo \"xcrun \$*\" >>'$CASE/calls'
fi"
}

run_install() {
  STATUS=0
  env -u FUEL_IPHONE -u FUEL_WATCH HOME="$CASE/home" PATH="$CASE/bin:/usr/bin:/bin" "$@" \
    /bin/bash "$CASE/apple/install.sh" >"$CASE/output" 2>&1 || STATUS=$?
}

# expect <name> <exit status> <text in the output or the calls>...
expect() {
  local name=$1 want=$2 text
  shift 2
  if [[ $STATUS != "$want" ]]; then
    echo "FAIL: $name (exit $STATUS, wanted $want)"
  else
    for text in "$@"; do
      if ! grep -qF -- "$text" "$CASE/output" "$CASE/calls"; then
        echo "FAIL: $name (missing: $text)"
        text=""
        break
      fi
    done
    if [[ -n $text ]]; then
      echo "ok: $name"
      return
    fi
  fi
  cat "$CASE/output" "$CASE/calls"
  FAILURES=$((FAILURES + 1))
}

PHONE=$(device iPhone PHONE-1)
WATCH=$(device appleWatch WATCH-1)

setup no-signing-file "$PHONE" "$WATCH"
rm "$CASE/home/.config/fuel/signing.xcconfig"
run_install
expect "no signing file stops and names the file and line" 1 \
  "No signing team found." "~/.config/fuel/signing.xcconfig" "DEVELOPMENT_TEAM = YOUR_TEAM_ID" \
  "Manage Certificates"

setup placeholder "$PHONE" "$WATCH"
echo 'DEVELOPMENT_TEAM = YOUR_TEAM_ID' >"$CASE/home/.config/fuel/signing.xcconfig"
run_install
expect "an unedited team id counts as missing" 1 "No signing team found."

setup success "$PHONE" "$WATCH" "$(device iPad PAD-1)"
run_install
expect "builds and installs on the iPhone and the watch" 0 \
  "-scheme FuelWatch -configuration Release -destination id=WATCH-1" \
  "-scheme Fuel -configuration Release -destination id=PHONE-1" \
  "DEVELOPMENT_TEAM=ABCDE12345" \
  "xcrun devicectl device install app --device PHONE-1 build/install/Build/Products/Release-iphoneos/Fuel.app" \
  "xcrun devicectl device install app --device WATCH-1 build/install/Build/Products/Release-iphoneos/Fuel.app/Watch/FuelWatch.app"

setup older-field-names "$(older_device iPhone PHONE-1)" "$(older_device appleWatch WATCH-1)"
run_install
expect "an older Xcode's device list is read too" 0 \
  "device install app --device PHONE-1" \
  "device install app --device WATCH-1"

setup older-two-phones "$(older_device iPhone PHONE-1)" "$(older_device iPhone PHONE-2)"
run_install
expect "an older Xcode's device names are read too" 1 "More than one iPhone found:" "My iPhone" "PHONE-2"

setup no-phone "$WATCH"
run_install
expect "no iPhone stops with what to do" 1 "No iPhone found." "tap Trust"

setup no-watch "$PHONE"
run_install
expect "no watch stops with what to do" 1 "No Apple Watch found." "Developer Mode"

setup two-phones "$PHONE" "$(device iPhone PHONE-2)" "$WATCH"
run_install
expect "two iPhones asks which one" 1 "More than one iPhone found:" "PHONE-2" "FUEL_IPHONE="

setup two-phones-named "$PHONE" "$(device iPhone PHONE-2)" "$WATCH"
run_install FUEL_IPHONE=PHONE-2
expect "a named iPhone is used" 0 "device install app --device PHONE-2"

if ((FAILURES > 0)); then
  echo "$FAILURES failed" >&2
  exit 1
fi
echo "All install tests passed"
