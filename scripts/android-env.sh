#!/usr/bin/env bash
# Source this file (". scripts/android-env.sh") to use the self-contained Android toolchain.
# Nothing is installed system-wide; delete $ANDROID_TOOLCHAIN to remove it all.
export ANDROID_TOOLCHAIN="${ANDROID_TOOLCHAIN:-$HOME/Developer/toolchains/android}"
export JAVA_HOME="$ANDROID_TOOLCHAIN/jdk/Contents/Home"
export ANDROID_HOME="$ANDROID_TOOLCHAIN/sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export ANDROID_USER_HOME="$ANDROID_TOOLCHAIN/user-home"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
export GRADLE_USER_HOME="$ANDROID_TOOLCHAIN/gradle"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
