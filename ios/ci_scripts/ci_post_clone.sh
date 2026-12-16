#!/bin/sh
# Xcode Cloud runs this after cloning. ios/ is generated (Continuous Native
# Generation), so build it here before Xcode Cloud opens the workspace.
set -eu

cd "$CI_PRIMARY_REPOSITORY_PATH"

export HOMEBREW_NO_INSTALL_CLEANUP=1
export HOMEBREW_NO_AUTO_UPDATE=1
# Parallel bottle downloads sometimes trip over each other's .incomplete files
# in the cache ("rb_file_s_rename"); brew then exits 1 even though everything
# got installed. Download one at a time, retry once, and check node is there.
export HOMEBREW_DOWNLOAD_CONCURRENCY=1
brew install node cocoapods || brew install node cocoapods
command -v node >/dev/null

# Public, build-time analytics config. Set these as secret environment
# variables on the Xcode Cloud workflow; the app builds without them.
: > .env.local
[ -n "${EXPO_PUBLIC_POSTHOG_KEY:-}" ] && echo "EXPO_PUBLIC_POSTHOG_KEY=$EXPO_PUBLIC_POSTHOG_KEY" >> .env.local
[ -n "${EXPO_PUBLIC_POSTHOG_HOST:-}" ] && echo "EXPO_PUBLIC_POSTHOG_HOST=$EXPO_PUBLIC_POSTHOG_HOST" >> .env.local

npm ci

# Prebuild replaces ios/, including this folder; keep a copy and put it back.
SCRIPTS_BACKUP="$(mktemp -d)"
cp -R ios/ci_scripts "$SCRIPTS_BACKUP/"
EXPO_NO_TELEMETRY=1 npx expo prebuild --platform ios --no-install
[ -d ios/ci_scripts ] || cp -R "$SCRIPTS_BACKUP/ci_scripts" ios/
cd ios
pod install

# Xcode's script phases run without Homebrew on PATH.
echo "export NODE_BINARY=$(command -v node)" > .xcode.env.local
