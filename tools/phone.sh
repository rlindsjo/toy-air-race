#!/bin/sh
# Builds the app, installs it on the iPhone and starts it, without opening Xcode.
#   npm run phone
# The phone must be paired with this Mac and unlocked, and a team chosen once in Xcode (see README.md).
# With more than one phone, say which: PHONE=<udid> npm run phone   (xcrun devicectl list devices shows them)
set -eu
cd "$(dirname "$0")/.."
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"

phone=${PHONE:-}
if [ -z "$phone" ]; then
  list=$(mktemp); trap 'rm -f "$list"' EXIT
  xcrun devicectl list devices --quiet --json-output "$list" >/dev/null
  phone=$(node -e '
    const devices = JSON.parse(require("fs").readFileSync(process.argv[1])).result.devices;
    const phones = devices.filter(d => d.hardwareProperties?.reality == "physical" && d.hardwareProperties.deviceType == "iPhone" && d.connectionProperties?.pairingState == "paired");
    const best = phones.find(d => d.connectionProperties.tunnelState == "connected") ?? phones[0];
    if (best) console.log(best.hardwareProperties.udid);' "$list")
fi
[ -n "$phone" ] || { echo "No paired iPhone found. Connect it with a cable once, and tap Trust." >&2; exit 1; }

id=$(node -p 'require("./capacitor.config.json").appId')
# built for any iPhone, so a phone that is slow to answer over Wi-Fi does not hold up the build
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination 'generic/platform=iOS' \
  -derivedDataPath ios/DerivedData -allowProvisioningUpdates -quiet build
xcrun devicectl device install app --device "$phone" ios/DerivedData/Build/Products/Debug-iphoneos/App.app
xcrun devicectl device process launch --device "$phone" "$id"
