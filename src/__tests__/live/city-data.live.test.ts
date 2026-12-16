/**
 * Live checks against the City's public data services, using City Hall.
 * Run with `npm run test:live`. They need the network, so `npm test` skips them.
 *
 * Every Carto and ArcGIS call reports failures through reportDataSourceFailure,
 * including the ones a topic swallows to show a partial page, so a renamed layer
 * or column fails here even when the app would still render.
 */
import { ACTIVITY_LABELS, type ActivityType, fetchTopic } from '@/api/topics';
import { recentAssessmentUpdates, recentDeeds } from '@/api/activity';
import { propertyAt, resolveProperty, searchProperties, type PropertyRef } from '@/api/search';
import { TOPICS } from '@/features/topics';

const failures: string[] = [];

jest.mock('@/analytics/telemetry', () => ({
  ...jest.requireActual('@/analytics/telemetry'),
  reportDataSourceFailure: (source: string, dataset: string, status: number | null, message?: string) => {
    failures.push(`${source}:${dataset} (${status ?? 'network'}${message ? `: ${message}` : ''})`);
  },
}));

jest.setTimeout(60_000);

const CITY_HALL_OPA = '782273400';
let cityHall: PropertyRef;

beforeAll(async () => {
  const p = await resolveProperty(CITY_HALL_OPA);
  if (!p) throw new Error('City Hall did not resolve');
  cityHall = p;
});

beforeEach(() => {
  failures.length = 0;
});

afterEach(() => {
  expect(failures).toEqual([]);
});

describe('search', () => {
  it('resolves City Hall by OPA account', () => {
    expect(cityHall.account).toBe(CITY_HALL_OPA);
    expect(cityHall.address).toMatch(/1400 JOHN F KENNEDY BLVD/);
    expect(cityHall.lat).toBeCloseTo(39.9524, 2);
    expect(cityHall.lon).toBeCloseTo(-75.1636, 2);
  });

  it('finds City Hall by street address', async () => {
    const results = await searchProperties('1400 John F Kennedy Blvd');
    expect(results.map((r) => r.account)).toContain(CITY_HALL_OPA);
  });

  it('finds City Hall from a map tap on the building', async () => {
    const p = await propertyAt(cityHall.lat, cityHall.lon);
    expect(p?.account).toBe(CITY_HALL_OPA);
  });
});

describe.each(TOPICS.filter((t) => t !== 'nearby-activity'))('topic %s', (topic) => {
  it('loads for City Hall without data source failures', async () => {
    const result = await fetchTopic(topic, cityHall);
    expect(result.sections.length).toBeGreaterThan(0);
  });
});

describe.each(Object.keys(ACTIVITY_LABELS) as ActivityType[])('nearby activity %s', (activity) => {
  it('loads for City Hall without data source failures', async () => {
    const result = await fetchTopic('nearby-activity', cityHall, { activity, days: 90 });
    expect(result.sections.length).toBeGreaterThan(0);
  });
});

describe('content City Hall is known to have', () => {
  const text = (sections: unknown) => JSON.stringify(sections);

  it('property shows an assessment', async () => {
    const r = await fetchTopic('property', cityHall);
    expect(text(r.sections)).toMatch(/Market value|Assessment/i);
    expect(r.shapes.length).toBeGreaterThan(0);
  });

  it('zoning shows a zoning district on the map', async () => {
    const r = await fetchTopic('zoning', cityHall);
    expect(r.shapes.length).toBeGreaterThan(0);
  });

  it('deeds lists the registry map sheets and outlines them', async () => {
    const r = await fetchTopic('deeds', cityHall);
    const regmaps = r.sections.find((s) => s.kind === 'records' && /Registry Maps/.test(s.title));
    expect(regmaps?.kind === 'records' && regmaps.rows.map((row) => row.map)).toEqual(expect.arrayContaining(['001N09', '001S08', '001S09']));
    expect(r.shapes.filter((s) => s.kind === 'regmap').length).toBeGreaterThanOrEqual(3);
  });

  it('L&I permits link to their L&I detail pages', async () => {
    const r = await fetchTopic('li', cityHall);
    const permits = r.sections.find((s) => s.kind === 'records' && /^Permits/.test(s.title));
    expect(permits?.kind === 'records' && permits.rows[0]?._href).toMatch(/^https:\/\/li\.phila\.gov\/Property-History\/search\/Permit-Detail\?address=%22.+%22&Id=/);
  });

  it('voting shows a polling place', async () => {
    const r = await fetchTopic('voting', cityHall);
    expect(text(r.sections)).toMatch(/Polling place/i);
  });
});

describe('citywide property activity', () => {
  it('lists recent deeds that link to a property and leave out names', async () => {
    const rows = await recentDeeds(undefined, 50);
    expect(rows.length).toBe(50);
    expect(rows.filter((r) => r.opa_account_num || r.street_address).length).toBeGreaterThan(40);
    expect(Object.keys(rows[0])).not.toEqual(expect.arrayContaining(['grantors']));
    // Open data lags recording by weeks, but not by months.
    expect(Date.now() - new Date(rows[0].recording_date!).getTime()).toBeLessThan(120 * 86_400_000);
  });

  it('lists recent assessment updates with OPA accounts', async () => {
    const rows = await recentAssessmentUpdates(undefined, 20);
    expect(rows.length).toBe(20);
    rows.forEach((r) => expect(r.parcel_number).toMatch(/^\d{9}$/));
  });
});
