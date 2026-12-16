#!/usr/bin/env bash
# Builds the iOS app the way an archive does and checks the result, so native
# breakage shows up here instead of in Xcode or Xcode Cloud.
#   scripts/ios-check.sh            regenerate ios/, Release simulator build, checks
#   scripts/ios-check.sh --ui       ...then install on a simulator and run the Maestro UI tests
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
BUNDLE_ID=com.dataspheresolutions.phillyatlas
SIM="${IOS_SIMULATOR:-iPhone 17}"
DERIVED="$ROOT/build/ios-check"
step() { printf '\n\033[1m== %s\033[0m\n' "$1"; }
fail() { printf '\033[31mFAIL: %s\033[0m\n' "$1"; exit 1; }

step "Generate ios/ (expo prebuild) and install pods"
# Prebuild can replace ios/; keep the Xcode Cloud scripts (the only tracked files there).
SCRIPTS_BACKUP="$(mktemp -d)"
[ -d ios/ci_scripts ] && cp -R ios/ci_scripts "$SCRIPTS_BACKUP/"
EXPO_NO_TELEMETRY=1 npx expo prebuild --platform ios --no-install >/dev/null
[ -d ios/ci_scripts ] || { [ -d "$SCRIPTS_BACKUP/ci_scripts" ] && cp -R "$SCRIPTS_BACKUP/ci_scripts" ios/; }
(cd ios && pod install >/dev/null 2>&1) || fail "pod install failed (run it in ios/ to see why)"
diff -q ios/Podfile.lock ios/Pods/Manifest.lock >/dev/null || fail "Pods are out of sync with Podfile.lock"

step "Release build for the simulator (JavaScript embedded, as in an archive)"
LOG="$DERIVED.log"
mkdir -p "$(dirname "$LOG")"
if ! xcodebuild -workspace ios/PhillyAtlasImproved.xcworkspace -scheme PhillyAtlasImproved \
  -configuration Release -destination "generic/platform=iOS Simulator" \
  -derivedDataPath "$DERIVED" build >"$LOG" 2>&1; then
  grep -E "error:" "$LOG" | sort -u | head -20
  fail "xcodebuild failed (full log: $LOG)"
fi
APP="$DERIVED/Build/Products/Release-iphonesimulator/PhillyAtlasImproved.app"

step "Check the built app"
plist() { /usr/libexec/PlistBuddy -c "Print :$1" "$APP/Info.plist" 2>/dev/null; }
[ -s "$APP/main.jsbundle" ] || fail "main.jsbundle missing: the app would show 'No script URL provided'"
[ "$(plist CFBundleIdentifier)" = "$BUNDLE_ID" ] || fail "bundle id is $(plist CFBundleIdentifier)"
for lang in es zh-Hans ru pl fr vi; do plist CFBundleLocalizations | grep -qx "    $lang" || fail "CFBundleLocalizations lacks $lang"; done
plist CFBundleURLTypes | grep -q phillyatlas || fail "phillyatlas:// URL scheme not registered"
[ -d "$APP/PlugIns/ShareExtension.appex" ] || fail "share extension missing"
[ -f "$APP/Metadata.appintents/extract.actionsdata" ] || fail "App Intents metadata missing (Shortcuts action)"
grep -q LookUpPropertyIntent "$APP/Metadata.appintents/extract.actionsdata" || fail "Look Up Philly Property action missing"
grep -q "DEVELOPMENT_TEAM = KDJXR4WT36" ios/PhillyAtlasImproved.xcodeproj/project.pbxproj || fail "signing team missing from the Xcode project"
warnings=$(grep -E "^/.*(ios/PhillyAtlasImproved|ios/ShareExtension|app-intents)/.*warning:" "$LOG" | sort -u || true)
[ -z "$warnings" ] || { echo "$warnings"; fail "warnings in this project's own native code"; }
echo "OK: $APP"

[ "${1:-}" = "--ui" ] || exit 0

step "Install on the $SIM simulator and run UI tests"
[ -f scripts/android-env.sh ] && source scripts/android-env.sh
command -v maestro >/dev/null || fail "maestro is not installed (see docs/TESTING.md)"
xcrun simctl boot "$SIM" 2>/dev/null || true
xcrun simctl bootstatus "$SIM" -b >/dev/null
xcrun simctl uninstall booted "$BUNDLE_ID" 2>/dev/null || true
xcrun simctl install booted "$APP"
maestro test --platform ios .maestro
