import { cartoQuery, sqlString } from './carto';

/** A resolved Philadelphia property: the anchor for every topic. */
export type PropertyRef = {
  account: string;
  address: string;
  unit: string | null;
  zip: string | null;
  lat: number;
  lon: number;
};

const SUFFIXES: Record<string, string> = {
  STREET: 'ST',
  AVENUE: 'AVE',
  BOULEVARD: 'BLVD',
  ROAD: 'RD',
  DRIVE: 'DR',
  LANE: 'LN',
  PLACE: 'PL',
  PARKWAY: 'PKY',
  PKWY: 'PKY',
  TERRACE: 'TER',
  COURT: 'CT',
  CIRCLE: 'CIR',
  SQUARE: 'SQ',
  HIGHWAY: 'HWY',
};
const DIRECTIONS: Record<string, string> = { NORTH: 'N', SOUTH: 'S', EAST: 'E', WEST: 'W' };

/** "1400 John F. Kennedy Boulevard, Philadelphia, PA 19107" -> "1400 JOHN F KENNEDY BLVD" */
export function normalizeAddress(input: string): string {
  let s = input.toUpperCase().replace(/[.#]/g, ' ');
  s = s.split(',')[0] ?? s; // drop ", PHILADELPHIA, PA 19107"
  s = s.replace(/\bPHILADELPHIA\b.*$/, '').replace(/\b\d{5}(-\d{4})?\s*$/, '');
  const words = s.split(/\s+/).filter(Boolean);
  return words.map((w) => SUFFIXES[w] ?? DIRECTIONS[w] ?? w).join(' ');
}

export type QueryKind = 'opa' | 'dor' | 'address';

export function classifyQuery(q: string): QueryKind {
  const t = q.trim().toUpperCase();
  if (/^\d{9}$/.test(t)) return 'opa';
  if (/^\d{3}[NS]\d{6}$/.test(t)) return 'dor';
  return 'address';
}

const SELECT = `SELECT parcel_number, location, unit, zip_code, ST_X(the_geom) AS lon, ST_Y(the_geom) AS lat FROM opa_properties_public`;

type Row = { parcel_number: string; location: string; unit: string | null; zip_code: string | null; lon: number; lat: number };

const toRef = (r: Row): PropertyRef => ({
  account: r.parcel_number,
  address: r.location,
  unit: r.unit?.trim() || null,
  zip: r.zip_code,
  lat: r.lat,
  lon: r.lon,
});

/** Find properties for an address, OPA account number or DOR map registry number. */
export async function searchProperties(query: string, signal?: AbortSignal, limit = 10): Promise<PropertyRef[]> {
  const q = query.trim();
  if (!q) return [];
  const kind = classifyQuery(q);

  if (kind === 'opa') {
    const rows = await cartoQuery<Row>(`${SELECT} WHERE parcel_number = ${sqlString(q)} LIMIT 1`, signal);
    return rows.filter((r) => r.lat != null).map(toRef);
  }

  if (kind === 'dor') {
    // The DOR parcel polygon -> OPA properties inside it.
    const rows = await cartoQuery<Row>(
      `SELECT o.parcel_number, o.location, o.unit, o.zip_code, ST_X(o.the_geom) AS lon, ST_Y(o.the_geom) AS lat
       FROM dor_parcel d JOIN opa_properties_public o ON ST_Intersects(d.the_geom, o.the_geom)
       WHERE d.mapreg = ${sqlString(q.toUpperCase())} AND d.status = 1 LIMIT ${limit}`,
      signal,
    );
    return rows.filter((r) => r.lat != null).map(toRef);
  }

  const normalized = normalizeAddress(q);
  if (normalized.length < 3) return [];
  const exact = await cartoQuery<Row>(
    `${SELECT} WHERE location = ${sqlString(normalized)} ORDER BY unit NULLS FIRST LIMIT ${limit}`,
    signal,
  );
  if (exact.length) return exact.filter((r) => r.lat != null).map(toRef);
  const prefix = normalized.replace(/[%_]/g, '');
  const rows = await cartoQuery<Row>(
    `${SELECT} WHERE location LIKE ${sqlString(prefix + '%')} ORDER BY location, unit NULLS FIRST LIMIT ${limit}`,
    signal,
  );
  return rows.filter((r) => r.lat != null).map(toRef);
}

/** Resolve a route param (address or account) to one property. */
export async function resolveProperty(param: string, signal?: AbortSignal): Promise<PropertyRef | null> {
  const results = await searchProperties(param, signal, 5);
  return results[0] ?? null;
}

/** The property nearest a tapped map point (within ~60 m). */
export async function propertyAt(lat: number, lon: number, signal?: AbortSignal): Promise<PropertyRef | null> {
  const pt = `ST_SetSRID(ST_Point(${Number(lon)}, ${Number(lat)}), 4326)`;
  const rows = await cartoQuery<Row>(
    `${SELECT} WHERE ST_DWithin(the_geom::geography, ${pt}::geography, 60)
     ORDER BY the_geom <-> ${pt}, unit NULLS FIRST LIMIT 1`,
    signal,
  );
  return rows[0] ? toRef(rows[0]) : null;
}
