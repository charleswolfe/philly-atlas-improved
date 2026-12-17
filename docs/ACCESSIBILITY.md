# Accessibility

Goal: everything in the app works with VoiceOver/TalkBack, large text, switch and voice control, without color, sound or precise gestures. Target: WCAG 2.2 AA where it applies to native apps.

## Blind and low-vision users (VoiceOver, TalkBack)

- **The map is optional.** Every fact shown on the map is also in the lists. Screen readers hear a one-line summary of the map ("Map of 1400 JOHN F KENNEDY BLVD and 15 nearby places. The same information is in the list.") instead of the web view's internals.
- **Labels:** every icon button has a spoken label (Back, Map layers, New search, Settings; Full-screen map on tablets). Glyphs are not read.
- **Details sheet (phones):** the sheet's handle is an adjustable control named "Details panel". With VoiceOver or TalkBack, swipe up or down on it to move between collapsed, half and full screen; its value says which. With Reduce Motion on, the sheet jumps instead of sliding.
- **Fields are read as one item:** "Owners: CITY OF PHILA" instead of two separate stops.
- **List rows are read as one item** ("12/6/2026. Location: 1424 S PENN SQ. Type: Information Request"), with a hint for what tapping does (opens a page, opens a property, shows it on the map).
- **Headings:** the address and every section title are headings, so rotor / heading navigation jumps between sections.
- **Announcements:** loading a topic announces "Zoning loaded" (or "could not load"); spinners are labeled.
- **Selected state:** topic tabs, filters and the highlighted row expose "selected".

## Low vision

- **Text size:** all text follows the system text size (Dynamic Type / Android font scale) with no cap, except the icon glyphs inside fixed 44 pt buttons.
- **Contrast:** every theme (Atlas, Material, iOS, Windows 95; light and dark) meets WCAG AA 4.5:1 for text and 3:1 for controls. Text placed directly on the screen background uses `onBackground` colors.
- **Dark mode** and zoom buttons on the map.

## Color-blind users

- Color is never the only signal: zoning districts, facility types and activity types are named in the lists; the highlighted row also gets a left border and the map ring is a thick outline, not just a hue.

## Deaf and hard-of-hearing users

- The app has no audio, video, alarms or sound-only cues, so nothing needs captions. Any media added later must include captions or transcripts.

## Motor and dexterity

- Touch targets are at least 40–44 pt.
- No gesture is required: pinch/drag on the map have +/− buttons and the lists as alternatives; nothing depends on long-press, swipe or timing.
- Works with Switch Control / Switch Access and Voice Control, since every control is a labeled native button.

## Motion and vestibular

- With **Reduce Motion** on, the map jumps instead of flying and panning, and the launch screen skips its rings.
- The animated launch screen never blocks touches and is hidden from VoiceOver and TalkBack.

## Cognitive

- Plain-language labels, one task per screen, consistent navigation, nothing times out, and no flashing content.

## Testing checklist (run before each release)

1. VoiceOver (iOS) and TalkBack (Android): search for City Hall, open each topic, change a filter, open a permit, using swipe navigation only.
2. Largest accessibility text size: no clipped or overlapping text on a phone and a tablet.
3. Reduce Motion on: map does not animate.
4. Each theme in light and dark: run `node scripts/check-contrast.mjs`.
5. Voice Control: "Tap Save", "Tap Zoning", "Tap Back".
6. Android: `adb shell uiautomator dump` and confirm every clickable node has a label.
