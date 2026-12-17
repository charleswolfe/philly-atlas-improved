import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  checkProperties,
  forgetNewestForTests,
  loadWatch,
  markSeen,
  newRecords,
  recordKey,
  summarize,
  type WatchRecord,
} from '@/features/watch/watch';

const CITY_HALL = { account: '782273400', address: '1400 JOHN F KENNEDY BLVD', unit: null };
const OTHER = { account: '000000001', address: '1 TEST ST', unit: null };

const rec = (kind: WatchRecord['kind'], id: string, at = '2026-12-01 05:00:00+00'): WatchRecord => ({ kind, id, at, label: `${kind} ${id}` });

/** Answer Carto queries from a table of records per account. */
function serve(data: Record<string, WatchRecord[] | 'fail'>) {
  globalThis.fetch = jest.fn(async (url: string) => {
    const sql = decodeURIComponent(String(url).split('q=')[1] ?? '');
    const account = Object.keys(data).find((a) => sql.includes(`'${a}'`));
    const rows = account ? data[account] : [];
    if (rows === 'fail') return { ok: false, status: 500, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ rows }) };
  }) as unknown as typeof fetch;
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('newRecords', () => {
  it('reports nothing on the first check, so old records never alert', () => {
    expect(newRecords(undefined, [rec('permit', 'A')])).toEqual([]);
  });
  it('reports records missing from the baseline', () => {
    expect(newRecords(['permit:A'], [rec('permit', 'B'), rec('permit', 'A')]).map((r) => r.id)).toEqual(['B']);
  });
  it('tells kinds apart when IDs match', () => {
    expect(newRecords(['permit:1'], [rec('violation', '1')]).map(recordKey)).toEqual(['violation:1']);
  });
});

describe('summarize', () => {
  it('counts each kind, most urgent first, and opens that topic', () => {
    const s = summarize([rec('sale', 'S'), rec('permit', 'P1'), rec('violation', 'V'), rec('permit', 'P2')]);
    expect(s).toEqual({ body: 'New violations: 1 · New permits: 2 · New sales: 1', topic: 'li' });
  });
  it('opens zoning for appeals and property for sales', () => {
    expect(summarize([rec('appeal', 'Z')])?.topic).toBe('zoning');
    expect(summarize([rec('sale', 'S')])?.topic).toBe('property');
  });
  it('is null when there is nothing new', () => {
    expect(summarize([])).toBeNull();
  });
});

describe('checkProperties', () => {
  it('stores a baseline first, then finds only later records', async () => {
    serve({ [CITY_HALL.account]: [rec('permit', 'A')] });
    let r = await checkProperties([CITY_HALL]);
    expect(r).toMatchObject({ checked: 1, failed: 0, found: [] });

    serve({ [CITY_HALL.account]: [rec('violation', 'V'), rec('permit', 'A')] });
    r = await checkProperties([CITY_HALL]);
    expect(r.found).toHaveLength(1);
    expect(r.found[0].records.map(recordKey)).toEqual(['violation:V']);
    const s = await loadWatch();
    expect(s.unseen[CITY_HALL.account].map(recordKey)).toEqual(['violation:V']);
    expect(s.lastCheck).not.toBeNull();

    // Same data again: nothing new, and the unseen list is kept until marked as seen.
    r = await checkProperties([CITY_HALL]);
    expect(r.found).toEqual([]);
    expect((await loadWatch()).unseen[CITY_HALL.account]).toHaveLength(1);
    await markSeen(CITY_HALL.account);
    expect((await loadWatch()).unseen[CITY_HALL.account]).toBeUndefined();
  });

  it('keeps the old baseline when a property fails to load, so nothing is missed', async () => {
    serve({ [CITY_HALL.account]: [rec('permit', 'A')] });
    await checkProperties([CITY_HALL]);
    serve({ [CITY_HALL.account]: 'fail' });
    expect(await checkProperties([CITY_HALL])).toMatchObject({ checked: 0, failed: 1 });
    serve({ [CITY_HALL.account]: [rec('permit', 'B'), rec('permit', 'A')] });
    const r = await checkProperties([CITY_HALL]);
    expect(r.found[0].records.map((x) => x.id)).toEqual(['B']);
  });

  it('forgets properties that are no longer saved', async () => {
    serve({ [CITY_HALL.account]: [rec('permit', 'A')], [OTHER.account]: [rec('permit', 'X')] });
    await checkProperties([CITY_HALL, OTHER]);
    expect(Object.keys((await loadWatch()).baselines).sort()).toEqual([OTHER.account, CITY_HALL.account].sort());
    await checkProperties([CITY_HALL]);
    expect(Object.keys((await loadWatch()).baselines)).toEqual([CITY_HALL.account]);
  });

  it('can baseline one newly saved property without touching the others or the last-check time', async () => {
    serve({ [CITY_HALL.account]: [rec('permit', 'A')], [OTHER.account]: [rec('permit', 'X')] });
    await checkProperties([CITY_HALL]);
    const before = await loadWatch();
    await checkProperties([CITY_HALL, OTHER], undefined, [OTHER.account]);
    const after = await loadWatch();
    expect(after.baselines[CITY_HALL.account]).toEqual(before.baselines[CITY_HALL.account]);
    expect(after.baselines[OTHER.account]).toEqual(['permit:X']);
    expect(after.lastCheck).toBe(before.lastCheck);
  });

  it('drops duplicate and empty IDs from the City data', async () => {
    serve({ [CITY_HALL.account]: [rec('permit', 'A'), rec('permit', 'A'), { ...rec('violation', ''), id: '' }] });
    await checkProperties([CITY_HALL]);
    expect((await loadWatch()).baselines[CITY_HALL.account]).toEqual(['permit:A']);
  });

  it('lists a record found new twice only once', async () => {
    serve({ [CITY_HALL.account]: [rec('permit', 'B'), rec('permit', 'A')] });
    await checkProperties([CITY_HALL]);
    await forgetNewestForTests(1);
    await checkProperties([CITY_HALL]);
    await forgetNewestForTests(1);
    await checkProperties([CITY_HALL]);
    expect((await loadWatch()).unseen[CITY_HALL.account].map(recordKey)).toEqual(['permit:B']);
  });
});

describe('forgetNewestForTests', () => {
  it('makes the newest records count as new on the next check', async () => {
    serve({ [CITY_HALL.account]: [rec('permit', 'C'), rec('permit', 'B'), rec('permit', 'A')] });
    await checkProperties([CITY_HALL]);
    await forgetNewestForTests(2);
    const r = await checkProperties([CITY_HALL]);
    expect(r.found[0].records.map((x) => x.id)).toEqual(['C', 'B']);
  });
});
