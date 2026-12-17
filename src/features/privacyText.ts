/**
 * Privacy policy text. Shown in the app (Settings → Privacy policy) and published as docs/PRIVACY.md.
 * After editing, regenerate the Markdown with: node scripts/write-privacy-md.mjs
 */
export const PRIVACY_EFFECTIVE = 'December 17, 2026';

export const PRIVACY_CONTACT_URL = 'https://github.com/charleswolfe/philly-atlas-improved/issues';

export const PRIVACY_SECTIONS: { title: string; body: string }[] = [
  {
    title: 'Summary',
    body: 'Philly Atlas Improved is a free, open-source app from Datasphere Solutions for looking up public information about Philadelphia properties. It has no accounts. It uses your location only when you tap the location button, and it does not show ads or sell or share personal information. Anonymous usage analytics, including the approximate area (about 1 km) where the location button is used, can be turned off in Settings.',
  },
  {
    title: 'Information stored only on your device',
    body: 'Your recent searches, saved properties, theme and map settings, and recently viewed City data (kept for up to 7 days so it opens offline) are stored on your device. They are never sent to us. You can clear them in Settings, or remove everything by deleting the app.',
  },
  {
    title: 'Public data services the app contacts',
    body: 'To show property information, the app requests public data directly from City of Philadelphia services (Carto and ArcGIS Online), and loads its map library from unpkg.com. Like any website, these services receive your IP address and what was requested, including the address or account number you looked up. Their own privacy policies apply. Rent benchmarks come from HUD data that is built into the app, so viewing them sends no request.',
  },
  {
    title: 'Your location',
    body: 'The app asks for your location only when you tap the location button on the map, and only while you are using the app (never in the background). It reads your position once and sends it to the City\'s public property data service (Carto) to find the nearest property, the same request the app makes when you tap the map. The app does not store your location. If anonymous usage analytics is on, the app also records the approximate area where you used the button, rounded to about 1 km (a neighborhood, not a building), with whether a property was found. We use this to see which parts of the city use the button and where it fails to find a property, so we can make it work better there. Your exact position is never sent to us or to analytics. You can turn analytics off in Settings → Privacy, and location access off in your phone\'s settings.',
  },
  {
    title: 'Alerts for saved properties',
    body: 'Alerts are off until you turn them on in Settings, which asks for permission to send notifications. When they are on, your phone checks the City\'s public data for your saved properties about twice a day in the background, with the same kind of requests the app makes when you open a property. The comparison happens on your device and the notifications are created there. There is no push service, and your saved properties are never sent to us.',
  },
  {
    title: 'Links to other websites',
    body: 'Links to City pages, such as L&I permit details, open in an in-app browser. Street View opens Google Maps at the property\'s location, so Google receives that location when you tap it. Those websites have their own privacy policies.',
  },
  {
    title: 'Anonymous usage analytics',
    body: 'If analytics is on, the app sends anonymous usage events to PostHog, an analytics service: which screens and features are used, how long data takes to load and which data sources fail, how the app was opened (for example from a Shortcut or link), which outside websites were opened (domain and link name only), the device type, operating system, screen size and app version, and, when you use the location button, its approximate area rounded to about 1 km. PostHog estimates an approximate city or region from your IP address. Events are linked to a random ID created by the app, not to you. The app never sends the addresses or account numbers you look up, owner names, what you type into search, or your precise location. Turn analytics off at any time in Settings → Privacy.',
  },
  {
    title: 'What we do not collect',
    body: 'We do not collect your name, email address, phone number, contacts, photos, precise location, or advertising identifiers, and we do not track you across other apps or websites.',
  },
  {
    title: 'Sharing',
    body: 'We do not sell, rent or share personal information. Anonymous analytics data is processed by PostHog on our behalf and used only to improve the app.',
  },
  {
    title: 'Retention',
    body: 'Data on your device stays until you clear it or delete the app; cached City data expires after 7 days. Anonymous analytics events are kept by PostHog under its standard retention settings and are not linked to your identity.',
  },
  {
    title: 'Your choices',
    body: 'You can turn analytics off in Settings → Privacy, clear recent searches and saved properties in Settings, and delete the app to remove all local data. Because the app has no accounts and analytics are anonymous, we hold no personal information that could be accessed, corrected or deleted on request.',
  },
  {
    title: 'Children',
    body: 'The app is not directed to children under 13, and we do not knowingly collect information from them.',
  },
  {
    title: 'Not affiliated with the City',
    body: 'Philly Atlas Improved is independent and is not affiliated with or endorsed by the City of Philadelphia.',
  },
  {
    title: 'Changes',
    body: 'If this policy changes, the new version will be published here and in the app with a new effective date.',
  },
  {
    title: 'Contact',
    body: 'Questions or concerns? Open an issue on the project page (link below). Issues are public, so please do not include personal information.',
  },
];
