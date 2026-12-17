// Store screenshot slides: one headline per feature, in order. `shot` is the raw capture's base name
// (see scripts/store-art/README.md). Keep claims true and checkable (no "official", nothing that
// implies City affiliation, no speed comparisons). City Hall is the only address ever shown.
export const SLIDES = [
  {
    shot: 'search',
    headline: 'Every Philly property, one search',
    sub: 'Address, OPA account or DOR number. Or tap 📍 to look up where you stand.',
  },
  {
    shot: 'property',
    headline: 'Assessments and value history',
    sub: 'Market value, owner, tax balance, sales and every year’s assessment.',
  },
  {
    shot: 'li',
    headline: 'Permits, violations and inspections',
    sub: 'Licenses & Inspections records for any address, with links to the details.',
  },
  {
    shot: 'zoning',
    headline: 'Zoning at a glance',
    sub: 'Base district, overlays, appeals and the community groups to talk to.',
  },
  {
    shot: 'alerts',
    headline: 'Alerts when something changes',
    sub: 'New permits, violations, sales or zoning appeals at the properties you save.',
  },
  {
    shot: 'voting',
    headline: 'Your polling place and representatives',
    sub: 'Ward and division, where to vote, who represents you and the next election.',
  },
];

export const TAGLINE = 'Philadelphia property records, built for your phone';
export const FOOTNOTE = 'Free · No account · Open source · Uses the City of Philadelphia’s public data. Not affiliated with the City.';

/**
 * Output targets. `capture` is the raw capture folder (one per device), `frame` the drawn device.
 * Sizes from App Store Connect's screenshot specifications and Google Play's requirements.
 */
export const TARGETS = [
  // Apple: iPhone 6.9" (Dynamic Island, large); App Store Connect scales it for smaller iPhones.
  { id: 'iphone-6.9', capture: 'iphone', frame: 'iphone', w: 1320, h: 2868, out: 'fastlane/screenshots/en-US', name: (i) => `${i}_iphone69.jpg` },
  // Apple: iPhone with Dynamic Island (medium), the size App Store Connect marks as required.
  { id: 'iphone-6.3', capture: 'iphone', frame: 'iphone', w: 1206, h: 2622, out: 'fastlane/screenshots/en-US', name: (i) => `${i}_iphone63.jpg` },
  // Apple: iPhone Duo, inner (unfolded) and outer displays.
  { id: 'duo-inner', capture: 'duo-inner', frame: 'fold', w: 2007, h: 2853, out: 'fastlane/screenshots/en-US', name: (i) => `${i}_duo_inner.jpg` },
  { id: 'duo-outer', capture: 'duo-outer', frame: 'phone', w: 1398, h: 2034, out: 'fastlane/screenshots/en-US', name: (i) => `${i}_duo_outer.jpg` },
  // Apple: iPad 13" (required because the app runs on iPad).
  { id: 'ipad-13', capture: 'ipad', frame: 'ipad', w: 2064, h: 2752, out: 'fastlane/screenshots/en-US', name: (i) => `${i}_ipad13.jpg` },
  // Google Play: phone, and 10" tablet (the unfolded foldable; its near-square screen fits a square canvas).
  { id: 'play-phone', capture: 'android-phone', frame: 'android', w: 1080, h: 2160, out: 'fastlane/metadata/android/en-US/images/phoneScreenshots', name: (i) => `${i}_en-US.jpg` },
  { id: 'play-tablet', capture: 'android-tablet', frame: 'fold', w: 2560, h: 2560, out: 'fastlane/metadata/android/en-US/images/tenInchScreenshots', name: (i) => `${i}_en-US.jpg` },
];
