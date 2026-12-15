#!/usr/bin/env bash
# Start the self-contained Pixel Fold emulator (folded = phone, unfolded = tablet layout).
# Fold/unfold from another terminal: . scripts/android-env.sh && adb emu fold   (or: adb emu unfold)
set -euo pipefail
. "$(dirname "$0")/android-env.sh"
exec emulator -avd "${AVD:-PhillyAtlas_Fold}" -no-snapshot-save -no-boot-anim "$@"
