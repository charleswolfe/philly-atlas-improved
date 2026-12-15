# Store listing

Text is in `fastlane/metadata/en-US/` (App Store) and `fastlane/metadata/android/en-US/` (Play) and is uploaded by the `release` lanes. Replace `charleswolfe/philly-atlas-improved` in `privacy_url.txt` and `support_url.txt` once the repo is public.

## Both stores
- **Name:** Philly Atlas Improved
- **Category:** Navigation (secondary: Reference). Play: Maps & Navigation
- **Price:** Free. No ads, no in-app purchases
- **Availability:** United States only
- **Age rating:** 4+ / Everyone. No objectionable content; it shows public records (crime incident types appear as category names only)
- **Support URL:** GitHub issues. **Privacy policy:** `docs/PRIVACY.md` on GitHub

## App Store "App Privacy" answers
Data is collected only when analytics is on (production builds with a PostHog key):

| Data type | Collected | Linked to user | Tracking | Purpose |
|---|---|---|---|---|
| Product Interaction (Usage Data) | Yes | No | No | Analytics |
| Other Diagnostic Data (load times, failures) | Yes | No | No | Analytics, App Functionality |
| Coarse Location (PostHog estimates city from IP) | Yes | No | No | Analytics |
| Everything else | No | | | |

No App Tracking Transparency prompt is needed (no tracking).

## Google Play "Data safety" answers
- Data collected: **App activity** (app interactions), **App info and performance** (diagnostics), **Approximate location** (derived from IP). Not shared with third parties; processed by a service provider (PostHog).
- Data is not linked to identity; collection is optional (Settings → Privacy); data is encrypted in transit; users can't request deletion because no identifiable data is held.

## Review notes (paste into App Review / Play notes)
> No login is required. To test, search for **1400 John F Kennedy Blvd** (Philadelphia City Hall), or OPA account **782273400**. The Shortcuts action "Look Up Philly Property" opens the same lookup. The app displays City of Philadelphia open data and is not affiliated with the City.

## Export compliance
Uses only standard HTTPS; `ITSAppUsesNonExemptEncryption` is set to `false` in `app.json`.

## Screenshots to capture (City Hall in each)
Required sizes: iPhone 6.9" (1320 × 2868), iPad 13" (2064 × 2752), Android phone and 7"/10" tablet.
1. Home map with search
2. Property assessment
3. Zoning with district colors on the map
4. Nearby Activity (311) list and map
5. Voting with division boundary
6. Historic aerial (1928) layer
7. Tablet or unfolded Fold: side-by-side layout
8. Dark mode and the Windows 95 theme
