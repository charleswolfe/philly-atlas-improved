# Contributing

1. Fork and create a branch from `main`.
2. `npm install`, then make your change.
3. Run `npm run lint` and `npm run typecheck` before opening a pull request.
4. Add packages with `npx expo install <package>` so versions match the Expo SDK.

Routes live in `src/app/` (screens only). Put components, hooks and data code in `src/features/<topic>/`, `src/api/` and the other `src/` folders.

Analytics go only through `src/analytics` (`useAnalytics().trackFeature`). Never send addresses, OPA/DOR numbers, owner names, search text or precise location in events. The only location analytics receives is the location button's position rounded to about 1 km, through `coarseLocation()` (see [docs/ANALYTICS.md](docs/ANALYTICS.md)).
