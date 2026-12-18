# Store listing

Text is in `fastlane/metadata/en-US/` (App Store) and `fastlane/metadata/android/en-US/` (Play) and is uploaded by the `release` lanes. `privacy_url.txt` and `support_url.txt` point at the GitHub repo, which must be public before submitting.

## Both stores
- **Name:** Philly Atlas Improved
- **Category:** Navigation (secondary: Reference). Play: Maps & Navigation
- **Price:** Free. No ads, no in-app purchases
- **Availability:** United States only
- **Age rating:** 4+ / Everyone. No objectionable content; it shows public records (crime incident types appear as category names only)
- **Support URL:** GitHub issues. **Privacy policy:** `docs/PRIVACY.md` on GitHub

## Store rules the text follows
- App Store text doesn't mention Android or TalkBack (guideline 2.3.10).
- Play text links its government data sources and says the app doesn't represent a government entity (Play's rule for apps showing government information). Keep both when editing.

## Screenshots and art
Generated from the app (City Hall only) by `scripts/store-art/`: iPhone 6.9" and 6.3", iPhone Duo (outer display; inner needs a manual unfold), iPad 13", Play phone and 10" tablet, the Play feature graphic and text-free key art for Apple featuring. The Fastfile still skips screenshot uploads; turn that on when the images are approved.

## App Store "App Privacy" answers
Data is collected only when analytics is on (production builds with a PostHog key):

| Data type | Collected | Linked to user | Tracking | Purpose |
|---|---|---|---|---|
| Product Interaction (Usage Data) | Yes | No | No | Analytics |
| Other Diagnostic Data (load times, failures) | Yes | No | No | Analytics, App Functionality |
| Coarse Location (PostHog estimates city from IP; the location button's position rounded to ~1 km) | Yes | No | No | Analytics |
| Everything else | No | | | |

No App Tracking Transparency prompt is needed (no tracking).

Precise location (the location button) is read once on tap and sent to the City's
Carto service to find the nearest parcel, in real time, so Apple doesn't count it as
collected. What analytics receives is that position rounded to 2 decimal places
(about 1 km). Apple defines Precise Location as 3 or more decimal places, so this is
**Coarse Location** in the table above. Review this answer if the rounding ever changes.

## Google Play "Data safety" answers
- Data collected: **App activity** (app interactions), **App info and performance** (diagnostics), **Approximate location** (derived from IP). Not shared with third parties; processed by a service provider (PostHog).
- **Precise location:** declare as collected, purpose **Analytics** (and **App functionality** for the City lookup, processed ephemerally), optional, not shared. Google counts anything finer than 3 km² as precise; the location button's position is rounded to 2 decimal places, about 1.1 × 0.85 km (under 1 km²) in Philadelphia, so it is precise by Google's definition. Rounding to cells of at least 3 km² (e.g. 0.02°) would make it approximate instead.
- Data is not linked to identity; collection is optional (Settings → Privacy); data is encrypted in transit; users can't request deletion because no identifiable data is held.

## Review notes (paste into App Review / Play notes)
> No login is required. To test, search for **1400 John F Kennedy Blvd** (Philadelphia City Hall), or OPA account **782273400**. The Shortcuts action "Look Up Philly Property" opens the same lookup. The location button (📍, top of the map) asks for location only when tapped and opens the property where you are; it covers Philadelphia only, so outside the city it says so. Saved-property alerts are off until turned on in Settings and use only local notifications. The app displays City of Philadelphia open data and is not affiliated with the City.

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
