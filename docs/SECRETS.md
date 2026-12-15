# Secrets and API keys

No keys are committed to this repo. `.env`, `.env.*` (except `.env.example`), signing keys and keystores are git-ignored, and CI scans every push for leaked secrets.

## Keys the app uses

| Variable | What | Required |
|---|---|---|
| `EXPO_PUBLIC_AIS_KEY` | City of Philadelphia AIS / Databridge key, reserved for the planned AIS address search | Not used yet |
| `EXPO_PUBLIC_POSTHOG_KEY` | PostHog project API key (public client key) | No. Analytics is off without it |
| `EXPO_PUBLIC_POSTHOG_HOST` | PostHog host, e.g. `https://us.i.posthog.com` or `https://eu.i.posthog.com` | No |
| `EXPO_PUBLIC_POSTHOG_IN_DEV` | `true` to send events from development builds (tagged `environment=development`) | No. Default off |
| `HUD_API_TOKEN` | HUD User API token, **build-time only** (not `EXPO_PUBLIC_`) | Only to refresh rent data: `node --env-file=.env.local scripts/fetch-hud-fmr.mjs` |

`EXPO_PUBLIC_*` values are compiled into the app bundle, so anyone with the app can extract them. Use them only for keys the provider intends for client apps (usage-tracking keys like the City's). Never put a private key in an `EXPO_PUBLIC_*` variable.

## Local and test builds

```bash
cp .env.example .env.local   # git-ignored
# edit .env.local and add the key
npx expo start               # or: npx expo run:ios / run:android
```

## CI/CD

Add the key as a repository secret (**Settings → Secrets and variables → Actions**), e.g. `AIS_KEY`. Then expose it to the build step:

```yaml
- name: Build
  env:
    EXPO_PUBLIC_AIS_KEY: ${{ secrets.AIS_KEY }}
  run: npx expo export   # or the native build / fastlane step
```

Store signing credentials (App Store Connect API key, Android upload keystore and passwords) the same way, as secrets that are written to temporary files during the release job and never committed.
