#!/usr/bin/env bash
# Takes the raw store captures on the running simulator/emulator into <raw-dir>/<device>/.
#   scripts/store-art/capture.sh <raw-dir> <device> [ios|android]
# <device> is a capture folder from slides.mjs (iphone, ipad, duo-inner, duo-outer, android-phone,
# android-tablet). Needs a release build made with EXPO_PUBLIC_E2E=1 installed. See README.md here.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
RAW="$1"; DEVICE="$2"; PLATFORM="${3:-}"
[ -f "$ROOT/scripts/android-env.sh" ] && . "$ROOT/scripts/android-env.sh"
OUT="$(mktemp -d)"
maestro ${PLATFORM:+--platform "$PLATFORM"} test --test-output-dir "$OUT" "$ROOT/scripts/store-art/capture.yaml"
mkdir -p "$RAW/$DEVICE"
cp "$OUT"/*/*/takeScreenshot/*.png "$RAW/$DEVICE/"
rm -rf "$OUT"
ls "$RAW/$DEVICE"
