import type { PostHog } from 'posthog-react-native';

/**
 * Event helpers usable outside React (API clients, link handlers).
 * The provider hands us the client; when analytics is off this stays null and every call is a no-op.
 * Never put addresses, account numbers, owner names or search text in these events.
 */
let client: PostHog | null = null;
export const setTelemetryClient = (c: PostHog | null) => {
  client = c;
};

type Props = Record<string, string | number | boolean | null>;
const capture = (event: string, props: Props) => client?.capture(event, props);

/** 2) A City data source failed (network error or bad response). */
export function reportDataSourceFailure(source: 'carto' | 'arcgis', dataset: string, status: number | null, message?: string) {
  capture('data_source_failed', { source, dataset, status, error: message?.slice(0, 120) ?? null });
}

/** Table name from a Carto SQL query, for grouping failures (no values from the query). */
export function cartoDataset(sql: string): string {
  return /\bFROM\s+([a-z0-9_]+)/i.exec(sql)?.[1] ?? 'unknown';
}

/** 3) How long a whole topic took to load, and whether it worked. */
export function reportTopicLoad(topic: string, durationMs: number, ok: boolean, sections: number) {
  capture('topic_loaded', { topic, duration_ms: Math.round(durationMs), ok, sections });
}

/** 4) A search that found nothing: only the kind of query and its rough length. */
export function reportNoResults(where: 'suggestions' | 'property_page', queryKind: string, length: number) {
  capture('search_no_results', { where, query_kind: queryKind, length_bucket: length < 8 ? 'short' : length < 20 ? 'medium' : 'long' });
}

/** 5) The app was opened from a link (Shortcut, share, another app). Route type only. */
export function reportLinkOpen(url: string, initial: boolean) {
  let route = 'other';
  let src: string | null = null;
  let mapMode: string | null = null;
  try {
    const u = new URL(url.replace(/^phillyatlas:\/\//, 'https://app/'));
    const parts = u.pathname.split('/').filter(Boolean);
    const first = parts[0] ?? '';
    route =
      first === '' ? 'home'
      : first === 'search' ? 'search'
      : first === 'settings' ? 'settings'
      : first === 'zoning-permits' ? 'zoning_permits'
      : first === 'permit' ? 'permit'
      : first === 'about' ? 'about'
      : 'property';
    // Optional ?src=shortcut|share|widget so Shortcuts can identify themselves.
    const s = u.searchParams.get('src');
    src = s && /^[a-z_]{1,20}$/.test(s) ? s : null;
    mapMode = u.searchParams.get('map');
  } catch {
    // ignore unparsable URLs
  }
  capture('app_opened_via_link', { route, initial, src, map_mode: mapMode && ['full', 'hidden'].includes(mapMode) ? mapMode : null });
}

/** 6) Tap on a link that leaves the app: domain and the link's own label only (no full URL). */
export function reportOutboundLink(url: string, label: string | null, context: string) {
  let domain = 'unknown';
  try {
    domain = new URL(url).hostname;
  } catch {
    // ignore
  }
  capture('outbound_link', { domain, label: label?.slice(0, 80) ?? null, context });
}

/** The app was opened by a Shortcut/Siri action or by sharing text into it (never the shared text). */
export function reportExternalLookup(via: 'shortcut' | 'share') {
  capture('external_lookup', { via });
}
