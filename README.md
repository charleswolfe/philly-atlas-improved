<p align="center">
  <img src="docs/images/banner.png" alt="Philly Atlas Improved: Philadelphia property records, built for your phone" width="100%">
</p>

# Philly Atlas Improved

**Philadelphia property records, built for your phone.** Look up any address in the city and see assessments, sales and value history, deeds, permits, violations, zoning, voting and nearby city services, on a map made for one hand. Save the properties you care about and get an alert when something changes.

Free, open source, no account and no ads. Inspired by the City's [Atlas](https://atlas.phila.gov) website and built on the City of Philadelphia's public data.

> **Independent project.** Not affiliated with or endorsed by the City of Philadelphia.

<p align="center">
  <img src="docs/images/screen-1.jpg" alt="Search any Philadelphia address, OPA account or DOR number" width="30%">
  <img src="docs/images/screen-2.jpg" alt="Assessments and value history for City Hall" width="30%">
  <img src="docs/images/screen-3.jpg" alt="Permits, violations and inspections" width="30%">
</p>
<p align="center">
  <img src="docs/images/screen-4.jpg" alt="Zoning at a glance" width="30%">
  <img src="docs/images/screen-5.jpg" alt="Alerts when a saved property changes" width="30%">
  <img src="docs/images/screen-6.jpg" alt="Polling place and representatives" width="30%">
</p>

## What you can do

- **Look up any property** by address, OPA account or DOR number, by tapping the map, or with 📍 to find the property where you're standing.
- **See its whole record:** market value and taxes, every recorded sale and every year's assessment, deeds and documents, L&I permits, inspections and violations, zoning, overlays and appeals, polling place and representatives, schools, parks and public safety nearby.
- **Get alerts** when a saved property has a new permit, violation, sale or zoning appeal. Your phone checks City data itself; there's no server and no push service.
- **Keep working offline.** Properties you opened in the last week still open with no signal.
- **See what's happening citywide:** recent deeds, sales and zoning permits on a map.
- **Get there faster:** Siri and Shortcuts, share an address from Maps, Messages or Notes, deep links, saved and recent properties.
- **Use it your way:** phones, tablets and foldables; seven languages (English, Spanish, Chinese, Russian, Polish, French, Vietnamese); VoiceOver and TalkBack, large text, Reduce Motion and dark mode; historic aerials back to 1928 and the 1910 Bromley atlas.

**Privacy:** no account, no ads, no tracking across other apps. Location is used only when you tap 📍; if anonymous usage analytics is on, the approximate area (about 1 km) is recorded so we can see where the button works and where it doesn't. Analytics can be turned off in Settings. See the [privacy policy](docs/PRIVACY.md) and [what analytics records](docs/ANALYTICS.md).

---

## For developers

React Native and Expo (SDK 58) with Expo Router and TypeScript. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the layout and data flow, and [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

### Getting started

```bash
npm install
npx expo start              # then press i (iOS Simulator) or a (Android emulator)
```

Most screens run in Expo Go. Alerts, the location button, Siri/Shortcuts and the share sheet need a development build: `npx expo run:ios` or `npx expo run:android`. Try City Hall: search for `1400 John F Kennedy Blvd`. Use City Hall for every example, test and screenshot, never a private address.

### Checks (also run in CI)

```bash
npm run lint
npm run typecheck
npm test                                  # unit tests
node scripts/i18n-check.mjs --strict      # every string translated
npm run check:ios                         # Release simulator build + checks (macOS)
```

UI tests use [Maestro](https://maestro.dev) on a Release build; see [docs/TESTING.md](docs/TESTING.md).

### Android toolchain

The JDK, Android SDK, emulator and Gradle cache live in `~/Developer/toolchains/android/`, with nothing installed system-wide. To remove everything, delete that folder.

```bash
scripts/android-emulator.sh                   # Pixel Fold emulator (AVD "PhillyAtlas_Fold")
. scripts/android-env.sh && npx expo start    # then press a
. scripts/android-env.sh && adb emu fold      # or: adb emu unfold
```

### Releasing and store art

fastlane on GitHub Actions builds and uploads both apps; see [docs/RELEASING.md](docs/RELEASING.md) and [docs/STORE_LISTING.md](docs/STORE_LISTING.md). Store screenshots, the Play feature graphic and the banner above are generated from the app itself; see [scripts/store-art/README.md](scripts/store-art/README.md).

### Secrets

No keys are committed. For local or test builds, copy `.env.example` to `.env.local` (git-ignored). CI injects keys from GitHub Actions secrets. See [docs/SECRETS.md](docs/SECRETS.md).

### Languages

Strings live in `src/i18n/locales/*.json` with the English text as the key; `node scripts/i18n-check.mjs` lists anything missing (CI fails on gaps). City data (owner names, permit descriptions) stays in English. Translations were machine-assisted; native-speaker review is welcome.

### Accessibility and analytics

Built for VoiceOver/TalkBack, large text, reduced motion, color-blind and switch users; every theme meets WCAG AA contrast ([docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md)). Optional PostHog analytics, off in development builds and without a key; nothing personal is sent ([docs/ANALYTICS.md](docs/ANALYTICS.md)).

### Deep links

- `phillyatlas://search?q=1400%20John%20F%20Kennedy%20Blvd` (works with the iOS Shortcuts "Open URL" action)
- `phillyatlas://1400%20JOHN%20F%20KENNEDY%20BLVD/property` (or an OPA account: `phillyatlas://782273400/zoning`)
- Map mode: add `?map=full` (details collapsed) or `?map=hidden` (details full screen)
- Recent zoning permits: `phillyatlas://zoning-permits`; one permit: `phillyatlas://permit/<permit number>`
- Theme: `phillyatlas://settings?theme=win95&appearance=dark` (`auto`, `atlas`, `material`, `ios`, `win95`; `system`, `light`, `dark`); basemap: `&layer=CityImagery_1928_RPF`

### Contributing

Fork, branch from `main`, run the checks above, and open a pull request. Add packages with `npx expo install <package>`. Never send addresses, account numbers, owner names, search text or precise location to analytics (the location button's ~1 km area goes only through `coarseLocation()`). Details in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
