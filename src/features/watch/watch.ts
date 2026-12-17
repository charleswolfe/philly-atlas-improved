/**
 * Alerts for saved properties: new permits, violations, sales and zoning appeals.
 *
 * There is no server. A check asks the City's public data (Carto) for each saved property's records,
 * compares them with the record IDs stored on this device at the last check, and reports what is new.
 * The first check of a property only stores its records, so nothing old is reported as new.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { cartoQuery, sqlString } from '@/api/carto';
import { t } from '@/i18n';
import type { Topic } from '@/features/topics';
import type { RecentItem } from '@/storage/recent';

export type WatchKind = 'violation' | 'permit' | 'appeal' | 'sale';
export type WatchRecord = { kind: WatchKind; id: string; at: string | null; label: string | null };
export type WatchState = {
  enabled: boolean;
  lastCheck: number | null;
  /** account -> "kind:id" of every record seen, newest first */
  baselines: Record<string, string[]>;
  /** account -> records found new and not yet marked as seen, newest first */
  unseen: Record<string, WatchRecord[]>;
};

const KEY = 'watch.v1';
const MAX_PROPERTIES = 50;
const MAX_UNSEEN = 20;
/** Most urgent first: this order picks the topic a notification opens. */
export const KIND_ORDER: WatchKind[] = ['violation', 'permit', 'appeal', 'sale'];
export const KIND_TOPIC: Record<WatchKind, Topic> = { violation: 'li', permit: 'li', appeal: 'zoning', sale: 'property' };
export const KIND_LABELS: Record<WatchKind, string> = {
  violation: 'New violations',
  permit: 'New permits',
  appeal: 'New zoning appeals',
  sale: 'New sales',
};

const EMPTY: WatchState = { enabled: false, lastCheck: null, baselines: {}, unseen: {} };
const listeners = new Set<(s: WatchState) => void>();

export async function loadWatch(): Promise<WatchState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<WatchState>) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export async function updateWatch(change: (s: WatchState) => WatchState): Promise<WatchState> {
  const next = change(await loadWatch());
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l(next));
  return next;
}

export function subscribeWatch(l: (s: WatchState) => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export const recordKey = (r: Pick<WatchRecord, 'kind' | 'id'>) => `${r.kind}:${r.id}`;

/** Every watched record for one property, newest first. One request. */
export async function fetchWatchRecords(p: Pick<RecentItem, 'account' | 'address'>, signal?: AbortSignal): Promise<WatchRecord[]> {
  const li = `(opa_account_num = ${sqlString(p.account)} OR address = ${sqlString(p.address)})`;
  const rows = await cartoQuery<WatchRecord>(
    `SELECT 'permit' AS kind, permitnumber::text AS id, permitissuedate::text AS at, permitdescription::text AS label FROM permits WHERE ${li}
     UNION ALL SELECT 'violation', violationnumber::text, violationdate::text, violationcodetitle::text FROM violations WHERE ${li}
     UNION ALL SELECT 'sale', document_id::text, display_date::text, document_type::text FROM rtt_summary
       WHERE opa_account_num = ${sqlString(p.account)} AND document_type ILIKE '%DEED%' AND document_type NOT ILIKE '%MISC%'
     UNION ALL SELECT 'appeal', appealnumber::text, createddate::text, appealgrounds::text FROM appeals
       WHERE ${li} AND applicationtype IN ('RB_ZBA', 'Zoning Board of Adjustment')
     ORDER BY at DESC NULLS LAST LIMIT 2000`,
    signal,
  );
  const seen = new Set<string>();
  return rows.filter((r) => {
    if (!r.id || seen.has(recordKey(r))) return false;
    seen.add(recordKey(r));
    return true;
  });
}

/** Records not in the baseline. With no baseline yet (first check), nothing is new. */
export function newRecords(baseline: string[] | undefined, records: WatchRecord[]): WatchRecord[] {
  if (!baseline) return [];
  const known = new Set(baseline);
  return records.filter((r) => !known.has(recordKey(r)));
}

/** Notification text and the topic it opens, e.g. "New permits: 2 · New violations: 1". */
export function summarize(records: WatchRecord[]): { body: string; topic: Topic } | null {
  if (!records.length) return null;
  const counts = new Map<WatchKind, number>();
  records.forEach((r) => counts.set(r.kind, (counts.get(r.kind) ?? 0) + 1));
  const kinds = KIND_ORDER.filter((k) => counts.has(k));
  return {
    body: kinds.map((k) => `${t(KIND_LABELS[k])}: ${counts.get(k)}`).join(' · '),
    topic: KIND_TOPIC[kinds[0]],
  };
}

export type CheckResult = { checked: number; failed: number; found: { property: RecentItem; records: WatchRecord[] }[] };

/**
 * Check saved properties against their baselines and store the result. `only` limits the check to some
 * accounts (a property just saved). Properties no longer saved are forgotten. A property that fails to
 * load keeps its old baseline and is retried next time.
 */
export async function checkProperties(saved: RecentItem[], signal?: AbortSignal, only?: string[]): Promise<CheckResult> {
  const before = (await loadWatch()).baselines;
  const list = (only ? saved.filter((p) => only.includes(p.account)) : saved).slice(0, MAX_PROPERTIES);
  const baselines: WatchState['baselines'] = {};
  const fresh: Record<string, WatchRecord[]> = {};
  const result: CheckResult = { checked: 0, failed: 0, found: [] };
  for (const p of list) {
    if (signal?.aborted) break;
    try {
      const records = await fetchWatchRecords(p, signal);
      const found = newRecords(before[p.account], records);
      baselines[p.account] = records.map(recordKey);
      if (found.length) {
        fresh[p.account] = found;
        result.found.push({ property: p, records: found });
      }
      result.checked++;
    } catch {
      result.failed++;
    }
  }
  // Merge with what is stored now, so "mark as seen" during a check is kept.
  await updateWatch((s) => {
    const keep = new Set(saved.map((p) => p.account));
    const all = { ...s.baselines, ...baselines };
    const unseen: WatchState['unseen'] = {};
    for (const a of keep) {
      // Newest first; a record found new again (e.g. after a failed save) is listed once.
      const seen = new Set<string>();
      const merged: WatchRecord[] = [];
      for (const r of [...(fresh[a] ?? []), ...(s.unseen[a] ?? [])]) {
        if (seen.has(recordKey(r)) || merged.length >= MAX_UNSEEN) continue;
        seen.add(recordKey(r));
        merged.push(r);
      }
      if (merged.length) unseen[a] = merged;
    }
    return {
      ...s,
      baselines: Object.fromEntries(Object.entries(all).filter(([a]) => keep.has(a))),
      unseen,
      lastCheck: !only && result.checked ? Date.now() : s.lastCheck,
    };
  });
  return result;
}

export const markSeen = (account: string) =>
  updateWatch((s) => {
    const unseen = { ...s.unseen };
    delete unseen[account];
    return { ...s, unseen };
  });

/**
 * UI tests only (builds made with EXPO_PUBLIC_E2E=1): forget each property's newest records, so the
 * next check finds them as new without waiting for the City to add any.
 */
export const forgetNewestForTests = (n: number) =>
  updateWatch((s) => ({
    ...s,
    baselines: Object.fromEntries(Object.entries(s.baselines).map(([a, ids]) => [a, ids.slice(n)])),
  }));
