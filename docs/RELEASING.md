# Releasing

Every push to `main` that touches the app builds Android and uploads it to Play internal testing (iOS does the same through Xcode Cloud, below). Until the secrets below exist, a push skips the Android build, or builds without uploading if only `PLAY_SERVICE_ACCOUNT_JSON` is missing.

Other builds are started by hand on GitHub Actions with fastlane: **Actions → Release → Run workflow**, pick the platform and `build` (Android only: signed AAB as a workflow artifact, nothing uploaded), `beta` (TestFlight / Play internal testing) or `release` (App Store / Play production, staged at 20%). Store text lives in `fastlane/metadata/` (see STORE_LISTING.md). Version: `expo.version` in `app.json`; build numbers come from the workflow run number.

## One-time setup

### Apple
1. In App Store Connect, create the app with bundle ID `com.dataspheresolutions.phillyatlas`.
2. In the developer portal, register the share extension ID `com.dataspheresolutions.phillyatlas.share-extension` and the App Group used by the share extension (`group.com.dataspheresolutions.phillyatlas`), and enable App Groups on both IDs.
3. Create an App Store Connect API key (Users and Access → Integrations, role App Manager). Keep the `.p8` file.
4. Create an empty **private** git repo for signing certificates, then once on your Mac:
   ```bash
   bundle install
   bundle exec fastlane match appstore --app_identifier com.dataspheresolutions.phillyatlas,com.dataspheresolutions.phillyatlas.share-extension
   ```
   Choose a strong match passphrase; it encrypts the repo.

### Google
1. In Play Console, create the app with package `com.dataspheresolutions.phillyatlas` and opt in to Play App Signing.
2. Create an upload keystore (keep it and its passwords safe; never commit it):
   ```bash
   keytool -genkeypair -v -keystore upload.keystore -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```
3. Google requires the **first** AAB to be uploaded by hand: add the `ANDROID_*` secrets below, run **Release** with platform `android` and lane `build`, download the `android-aab` artifact and upload it to Internal testing in Play Console. CI can take over after that.
4. Create the service account CI uploads with:
   1. In Google Cloud, pick or create a project, enable the **Google Play Android Developer API**, then create a service account (no Cloud roles needed) and a JSON key for it.
   2. In Play Console → Users and permissions, invite the service account's email with access to this app only: *View app information* and *Release apps to testing tracks* (add *Release to production* if you use the `release` lane).
   3. Save the JSON as the `PLAY_SERVICE_ACCOUNT_JSON` secret, then delete the downloaded file.
5. Until the app is first published, Google only accepts **draft** releases, so `beta` uploads a draft that you roll out in Play Console. After publishing, set the repository **variable** `PLAY_RELEASE_STATUS` to `completed` to send builds straight to internal testers.

### GitHub secrets (Settings → Secrets and variables → Actions)

| Secret | Value |
|---|---|
| `ASC_KEY_ID`, `ASC_ISSUER_ID` | From the App Store Connect API key |
| `ASC_KEY_P8_BASE64` | `base64 -i AuthKey_XXXX.p8` |
| `MATCH_GIT_URL` | HTTPS URL of the private certificates repo |
| `MATCH_PASSWORD` | The match passphrase |
| `MATCH_GIT_BASIC_AUTHORIZATION` | `echo -n "github-user:fine-grained-token" \| base64` (read access to the certificates repo) |
| `ANDROID_KEYSTORE_BASE64` | `base64 -i upload.keystore` |
| `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | From step 2 |
| `PLAY_SERVICE_ACCOUNT_JSON` | Contents of the service account JSON key |
| `POSTHOG_KEY`, `POSTHOG_HOST` | Optional; analytics is off without them |

## Each release
1. Bump `expo.version` in `app.json` and update `fastlane/metadata/*/release_notes.txt` / `changelogs/default.txt`.
2. Run the accessibility checklist in ACCESSIBILITY.md.
3. Push to `main` (or run **Release** with `beta`), test on TestFlight / internal testing, then run **Release** with `release`.
4. Submit for review in App Store Connect (the lane uploads but does not submit).

## Xcode Cloud (optional alternative for iOS)

`ios/` is generated, so the only committed file under it is
`ios/ci_scripts/ci_post_clone.sh`. Xcode Cloud runs it after cloning: it installs
Node and CocoaPods, runs `npm ci`, `expo prebuild` and `pod install`, and then
Xcode Cloud archives `ios/PhillyAtlasImproved.xcworkspace`.

Workflow settings:

- **Start condition:** Branch Changes → `main`.
- **Action:** Archive, scheme `PhillyAtlasImproved`, platform iOS, distribution
  TestFlight (Internal Testing).
- **Environment variables (secret):** `EXPO_PUBLIC_POSTHOG_KEY`,
  `EXPO_PUBLIC_POSTHOG_HOST`. Optional; without them analytics stay off.

Xcode Cloud assigns its own build numbers and manages signing.
