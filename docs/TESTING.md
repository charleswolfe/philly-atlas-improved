# Testing

Four layers, from fastest to slowest. CI runs all of them.

| Command | What it catches | Time | Where it runs |
| --- | --- | --- | --- |
| `npm test` | Logic bugs: search parsing, elections, share text, telemetry | seconds | every push (CI) |
| `node scripts/i18n-check.mjs --strict` | Missing translations, and English typed into the UI without `t()` | seconds | every push (CI) |
| `npm run test:live` | City data services that moved, were renamed or now need a token | ~10 s | nightly |
| `npm run check:ios` | Native build breakage: pods out of sync, missing JS bundle ("No script URL provided"), share extension, Shortcuts action, languages, signing team, warnings in our own native code | ~10 min | every push (CI) |
| `npm run check:ios -- --ui` | The app on a simulator: launch, search, every topic, deep links, permits, language switch | ~15 min | nightly |

## Live City data (`npm run test:live`)

`src/__tests__/live/city-data.live.test.ts` loads every topic and every
nearby-activity type for City Hall from the real Carto and ArcGIS services. Any
data source failure fails the test, including ones the app hides to show a
partial page. When it fails, the message names the service, for example
`arcgis:Political_Divisions (network: Token Required)`.

## Native build (`npm run check:ios`)

`scripts/ios-check.sh` regenerates `ios/`, runs `pod install`, makes a Release
simulator build (the same configuration as an archive) and checks the result.
Use it before archiving in Xcode. Set `IOS_SIMULATOR` to pick another simulator.

## UI tests (`npm run test:ui`)

The flows in `.maestro/` drive a Release build on a simulator or emulator with
[Maestro](https://maestro.dev). Locally it lives in `~/Developer/toolchains/maestro`
(unzipped from its GitHub release; `scripts/android-env.sh` puts it on `PATH`). Screens expose `testID`s for each outcome
(`topic-loaded-<topic>`, `topic-error`, `topic-not-found`, `permit-row`,
`permit-loaded`, `permits-error`, `offline-banner`, `offline`, `alerts-panel`,
`alerts-last-check`, `alerts-result`, `watch-new`, `near-me`, `near-me-outside`,
`near-me-none`, `near-me-denied`, `near-me-unavailable`, `map-miss`), so the flows
don't depend on wording or language.

`10-offline.yaml` turns airplane mode on and off, which Maestro can only do on
Android; on iOS that flow does nothing. Check offline behavior on Android.

`11-alerts.yaml` (saved-property alerts) also runs on Android only, and needs a
build made with `EXPO_PUBLIC_E2E=1`, which enables the test-only link
`phillyatlas://settings?e2e=forget-newest` so a check finds City Hall's newest
records as new. Store builds leave it unset, and the link then does nothing:

```bash
cd android && EXPO_PUBLIC_E2E=1 ./gradlew assembleRelease
```

Stop an old Gradle daemon first (`./gradlew --stop`): a daemon started without
the variable keeps its old environment. To run the real background job on the
emulator instead of "Check now", find its job number with
`adb shell dumpsys jobscheduler | grep BackgroundTaskWork`, then run
`adb shell cmd jobscheduler run -f -n androidx.work.systemjobscheduler com.dataspheresolutions.phillyatlas <number>`.
Background tasks don't run on the iOS Simulator; test them on an iPhone.

`12-near-me.yaml` sets the emulator's position (City Hall, then Pittsburgh) and
its location permission, so it also runs on Android only. On the iOS Simulator,
set a position with Features → Location and try the 📍 button by hand.

- iOS: `npm run check:ios -- --ui` builds, installs and runs them.
- Android: install a release build on the emulator, then `npm run test:ui`.

Add a flow for each bug fixed in the UI, so it stays fixed.
