# Philly Atlas Improved

A mobile-first, open-source app for Philadelphia property and neighborhood information, inspired by [atlas.phila.gov](https://atlas.phila.gov). Built for phones, tablets and foldables with React Native and Expo.

> **Independent project.** Not affiliated with or endorsed by the City of Philadelphia. Data comes from the City's public datasets.

## Getting started

```bash
npm install
npx expo start          # then press i (iOS Simulator) or a (Android emulator)
```

The app runs in **Expo Go**. No native build or CocoaPods is needed yet. Try City Hall: search for `1400 John F Kennedy Blvd`.

Checks (also run in CI):

```bash
npm run lint
npm run typecheck
```

## Releasing

fastlane on GitHub Actions builds and uploads both apps. See [docs/RELEASING.md](docs/RELEASING.md) and [docs/STORE_LISTING.md](docs/STORE_LISTING.md).

## Secrets

No keys are committed. For local or test builds, copy `.env.example` to `.env.local` (git-ignored). CI injects keys from GitHub Actions secrets. See [docs/SECRETS.md](docs/SECRETS.md).

## Languages

English, Spanish, Chinese (Simplified), Russian, Polish, French and Vietnamese. The app follows the phone's language, or pick one in Settings. Strings live in `src/i18n/locales/*.json` with the English text as the key; `node scripts/i18n-check.mjs` lists anything missing (CI fails on gaps). City data (owner names, permit descriptions) stays in English. Translations were machine-assisted; native-speaker review is welcome, especially for Spanish.

## Accessibility

Built for VoiceOver/TalkBack, large text, reduced motion, color-blind and switch users; every theme meets WCAG AA contrast. See [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md).

## Analytics

Optional PostHog analytics, off in development builds and without a key. Nothing personal is sent. See [docs/ANALYTICS.md](docs/ANALYTICS.md).

## Shortcuts and sharing

- iOS Shortcuts / Siri action **Look Up Philly Property** (address, OPA or DOR number).
- Share text with an address from Maps, Messages, Notes or a browser into the app (iOS and Android).
- These need a native build (`npx expo run:ios` / `run:android`), not Expo Go.

## Deep links

- `phillyatlas://search?q=1400%20John%20F%20Kennedy%20Blvd` (works with the iOS Shortcuts "Open URL" action)
- `phillyatlas://1400%20JOHN%20F%20KENNEDY%20BLVD/property` (or an OPA account: `phillyatlas://782273400/zoning`)
- Map mode: add `?map=full` (details collapsed) or `?map=hidden` (details full screen)
- Recent zoning permits: `phillyatlas://zoning-permits`; one permit: `phillyatlas://permit/<permit number>`
- Theme: `phillyatlas://settings?theme=win95&appearance=dark` (`auto`, `atlas`, `material`, `ios`, `win95`; `system`, `light`, `dark`); basemap: `&layer=CityImagery_1928_RPF`

## Android toolchain

The JDK, Android SDK, emulator and Gradle cache live in `~/Developer/toolchains/android/`, with nothing installed system-wide. To remove everything, delete that folder.

```bash
scripts/android-emulator.sh                   # Pixel Fold emulator (AVD "PhillyAtlas_Fold")
. scripts/android-env.sh && npx expo start    # then press a
. scripts/android-env.sh && adb emu fold      # or: adb emu unfold
```

## Project layout

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## License

[MIT](LICENSE)
