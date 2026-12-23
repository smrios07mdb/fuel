#!/bin/bash
# Builds Fuel, signs it with your team and installs it on your iPhone and Apple
# Watch. Run it from any folder: bash apple/install.sh
# With more than one iPhone or watch, name one: FUEL_IPHONE=<udid> FUEL_WATCH=<udid>
set -euo pipefail
unset CDPATH
cd "$(dirname "${BASH_SOURCE[0]}")"

# Outside the repo, which is public.
SIGNING="$HOME/.config/fuel/signing.xcconfig"
DERIVED=build/install

fail() {
  printf '%s\n' "$@" >&2
  exit 1
}

TEAM=""
if [[ -f $SIGNING ]]; then
  # Only a whole ten-character id counts, so an unedited placeholder is "missing".
  TEAM=$(sed -n -E 's%^[[:space:]]*DEVELOPMENT_TEAM[[:space:]]*=[[:space:]]*([A-Z0-9]{10})[[:space:]]*(//.*)?$%\1%p' "$SIGNING" | tail -n 1)
fi
if [[ -z $TEAM ]]; then
  fail "No signing team found." \
    "" \
    "Put this line in ~/.config/fuel/signing.xcconfig:" \
    "DEVELOPMENT_TEAM = YOUR_TEAM_ID" \
    "" \
    "Replace YOUR_TEAM_ID with your team id. First add your Apple ID in Xcode > Settings > Accounts." \
    "Then this command prints the id after OU=" \
    'security find-certificate -c "Apple Development" -p | openssl x509 -noout -subject'
fi

command -v xcodegen >/dev/null || fail "XcodeGen is not installed. Run: brew install xcodegen"

DEVICES=$(mktemp "${TMPDIR:-/tmp}/fuel-devices.XXXXXX")
trap 'rm -f "$DEVICES"' EXIT
xcrun devicectl list devices --quiet --json-output "$DEVICES" >/dev/null

# Prints one value from the device list, or nothing if it is not there.
device_value() {
  plutil -extract "result.devices.$1" raw -o - "$DEVICES" 2>/dev/null || true
}

# Prints "udid<tab>name" for each paired device of type $1.
paired_devices() {
  local i count
  count=$(plutil -extract result.devices raw -o - "$DEVICES")
  for ((i = 0; i < count; i++)); do
    [[ $(device_value "$i.properties.hardware.deviceType") == "$1" ]] || continue
    [[ $(device_value "$i.properties.hardware.reality") == physical ]] || continue
    [[ $(device_value "$i.properties.connection.pairingState") == paired ]] || continue
    printf '%s\t%s\n' "$(device_value "$i.properties.hardware.udid")" "$(device_value "$i.properties.state.name")"
  done
}

# Sets PICKED to the only paired device of type $1. $2 is what to call it, $3 the
# variable that names one, and $4 what to do when there is none.
pick_device() {
  local found
  PICKED=${!3:-}
  [[ -n $PICKED ]] && return
  found=$(paired_devices "$1")
  [[ -n $found ]] || fail "No $2 found." "$4"
  if [[ $found == *$'\n'* ]]; then
    fail "More than one $2 found:" "$found" "" "Pick one: $3=<udid> bash apple/install.sh"
  fi
  PICKED=${found%%$'\t'*}
}

pick_device iPhone iPhone FUEL_IPHONE \
  "Connect it to this Mac with a cable, unlock it and tap Trust. Then run this again."
PHONE=$PICKED
pick_device appleWatch "Apple Watch" FUEL_WATCH \
  "Turn on Developer Mode on the watch and keep it unlocked near the iPhone. Then run this again."
WATCH=$PICKED

echo "==> Generating the Xcode project"
xcodegen generate --quiet

# Building for the device itself lets Xcode add it to your team.
build() {
  xcodebuild -quiet -project Fuel.xcodeproj -scheme "$1" -configuration Release \
    -destination "id=$2" -derivedDataPath "$DERIVED" \
    -allowProvisioningUpdates -allowProvisioningDeviceRegistration \
    DEVELOPMENT_TEAM="$TEAM" build
}

# The watch comes first, so that the watch app inside the iPhone app is signed for it.
echo "==> Building the watch app"
build FuelWatch "$WATCH"
echo "==> Building the iPhone app"
build Fuel "$PHONE"

APP="$DERIVED/Build/Products/Release-iphoneos/Fuel.app"
echo "==> Installing on the iPhone"
xcrun devicectl device install app --device "$PHONE" "$APP"
echo "==> Installing on the watch"
xcrun devicectl device install app --device "$WATCH" "$APP/Watch/FuelWatch.app"

echo "Installed Fuel on the iPhone and the watch."
