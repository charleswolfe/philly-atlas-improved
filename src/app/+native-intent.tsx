/**
 * The share extension opens the app with a URL like phillyatlas://dataUrl=phillyatlasShareKey.
 * That isn't a screen, so send it home; IntentHandlers reads the shared text and opens the search.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (path.includes('dataUrl=')) return '/';
  return path;
}
