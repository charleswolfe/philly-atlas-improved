import hudFmr from '@/data/hud-fmr.json';
import type { Topic } from '@/features/topics';

import { arcgisNear, arcgisShapes, arcgisWhere, centroid, distanceMeters, type GeoJSONGeometry } from './arcgis';
import { currentLocale, t } from '@/i18n';
import { formatElectionDate, nextElection } from '@/lib/elections';

import { cartoQuery, sqlString } from './carto';
import type { PropertyRef } from './search';

// ---------------------------------------------------------------------------
// Section model: every topic renders as a list of these.
// ---------------------------------------------------------------------------

export type SectionLink = { label: string; href: string };
export type FieldItem = { label: string; value: string | null | undefined; href?: string };
export type MapPoint = { lat: number; lon: number; label: string; color?: string };

/** A polygon or line drawn on the map for the current topic. */
export type Shape = {
  geometry: GeoJSONGeometry;
  kind: 'parcel' | 'zoning' | 'overlay' | 'division' | 'building' | 'regmap';
  label?: string;
  color?: string;
};

/** What a topic renders: content sections plus what to draw on the map. */
export type TopicResult = { sections: Section[]; shapes: Shape[]; points: MapPoint[] };

export const MAP_COLORS = {
  parcel: '#e8611a',
  division: '#7b3fb5',
  polling: '#d6204e',
  school: '#2176d2',
  assignedSchool: '#6a1b9a',
  police: '#1f3f8f',
  fire: '#c62828',
  park: '#2e7d32',
  activity: '#2176d2',
};

const ZONING_COLORS: [RegExp, string][] = [
  [/residential/i, '#f2c94c'],
  [/commercial/i, '#eb5757'],
  [/industrial/i, '#9b51e0'],
  [/park|open space/i, '#27ae60'],
  [/special/i, '#2d9cdb'],
];
export const zoningColor = (group: string) => ZONING_COLORS.find(([re]) => re.test(group))?.[1] ?? '#828282';

export type Section =
  | { kind: 'fields'; title: string; fields: FieldItem[]; note?: string; links?: SectionLink[] }
  | {
      kind: 'records';
      title: string;
      columns: { key: string; label: string }[];
      /** _href opens a link; _account opens that property; _permit opens the permit screen; _lat/_lon highlight the row on the map. */
      rows: (Record<string, string> & { _href?: string; _account?: string; _permit?: string; _lat?: string; _lon?: string })[];
      empty: string;
      note?: string;
      links?: SectionLink[];
      points?: MapPoint[];
      /** Column keys the user can sort by (first is the default order). */
      sortable?: string[];
    }
  | { kind: 'notice'; title?: string; text: string; links?: SectionLink[] };

export type ActivityType = '311' | 'crime' | 'zoning-appeals' | 'permits' | 'demolitions' | 'unsafe';
export type ActivityDays = 30 | 90 | 365;
export type TopicOptions = { activity?: ActivityType; days?: ActivityDays };

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  '311': '311 Requests',
  crime: 'Crime Incidents',
  'zoning-appeals': 'Zoning Appeals',
  permits: 'Construction Permits',
  demolitions: 'Demolition Permits',
  unsafe: 'Unsafe Buildings',
};

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

const money = (n: unknown) =>
  n === null || n === undefined || n === '' ? null : `$${Math.round(Number(n)).toLocaleString(currentLocale())}`;
const date = (v: unknown) => {
  if (!v) return null;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) return String(v);
  // City data uses 1899-12-30 (and similar) as "no date".
  if (d.getUTCFullYear() < 1900) return null;
  return d.toLocaleDateString(currentLocale(), { timeZone: 'America/New_York' });
};
const num = (n: unknown, unit = '') =>
  n === null || n === undefined || n === '' ? null : `${Number(n).toLocaleString(currentLocale())}${unit}`;
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
const feet = (meters: number) => `${Math.round(meters * 3.28084).toLocaleString(currentLocale())} ft`;
const miles = (meters: number) => `${(meters / 1609.344).toFixed(2)} mi`;
const point = (p: PropertyRef) => `ST_SetSRID(ST_Point(${Number(p.lon)}, ${Number(p.lat)}), 4326)`;

async function parcelShapes(p: PropertyRef, signal?: AbortSignal): Promise<Shape[]> {
  const rows = await cartoQuery<{ geojson: string; mapreg: string | null }>(
    `SELECT ST_AsGeoJSON(the_geom) AS geojson, mapreg FROM dor_parcel
     WHERE ST_Intersects(the_geom, ${point(p)}) ORDER BY status LIMIT 1`,
    signal,
  );
  return rows.map((r) => ({ geometry: JSON.parse(r.geojson) as GeoJSONGeometry, kind: 'parcel', label: r.mapreg ?? undefined }));
}

/**
 * L&I Property History search for one address, so the user lands on its records instead of an empty
 * search box. Falls back to the search page when there's no address.
 */
export const liHistoryUrl = (address: string | null | undefined) =>
  address?.trim()
    ? `https://li.phila.gov/property-history/search?address=${encodeURIComponent(address.trim())}`
    : 'https://li.phila.gov/property-history';

/**
 * WHERE clause for L&I tables (permits, cases, violations, appeals, licenses). Like atlas.phila.gov,
 * match the OPA account or the street address: L&I keeps older records under the account a property
 * had before OPA renumbered it, so the account alone misses them.
 */
export function liWhere(p: Pick<PropertyRef, 'account' | 'address'>): string {
  return `(opa_account_num = ${sqlString(p.account)} OR address = ${sqlString(p.address)})`;
}

/** permit types in the L&I permits table that are zoning permits */
export const ZONING_PERMIT_TYPES = `'Zoning', 'ZP_ZON/USE', 'ZP_ZONING'`;

/**
 * Philadelphia Tax Center page for one property: opens its real estate tax account (balance, payments,
 * liens) directly instead of the empty address search. Same link atlas.phila.gov uses.
 */
export const taxCenterUrl = (account: string) =>
  `https://tax-services.phila.gov/TAP/EWebServices/realestate/search/${encodeURIComponent(account)}`;

// ---------------------------------------------------------------------------
// Topics
// ---------------------------------------------------------------------------

async function property(p: PropertyRef, signal?: AbortSignal): Promise<Section[]> {
  type Opa = Record<string, string | number | null>;
  const [r] = await cartoQuery<Opa>(
    `SELECT * FROM opa_properties_public WHERE parcel_number = ${sqlString(p.account)} LIMIT 1`,
    signal,
  );
  if (!r) return [{ kind: 'notice', text: t('No property assessment record found.') }];
  const mailing = [r.mailing_care_of, r.mailing_address_1, r.mailing_address_2, r.mailing_street, r.mailing_city_state, r.mailing_zip]
    .map(str)
    .filter(Boolean)
    .join(', ');
  const homestead = Number(r.homestead_exemption) > 0;
  return [
    {
      kind: 'fields',
      title: t('Property Assessment'),
      note: t('Source: Office of Property Assessment (OPA).'),
      fields: [
        { label: t('OPA Account #'), value: str(r.parcel_number) },
        { label: t('OPA Address'), value: [str(r.location), str(r.unit) && t('Unit {{unit}}', { unit: str(r.unit) })].filter(Boolean).join(' ') },
        { label: t('Owners'), value: [str(r.owner_1), str(r.owner_2)].filter(Boolean).join(', ') },
        { label: t('Mailing Address'), value: mailing || null },
        { label: t('Building Description'), value: str(r.building_code_description_new) || str(r.building_code_description) },
        { label: t('Category'), value: str(r.category_code_description) },
        { label: t('Zoning'), value: str(r.zoning) },
        { label: t('Improvement Area'), value: num(r.total_livable_area, ' sq ft') },
        { label: t('Lot Area'), value: num(r.total_area, ' sq ft') },
        { label: t('Year Built'), value: str(r.year_built) ? `${str(r.year_built)}${r.year_built_estimate === 'Y' ? ` (${t('estimated')})` : ''}` : null },
        { label: t('Assessed (Market) Value'), value: money(r.market_value) },
        { label: t('Taxable Land'), value: money(r.taxable_land) },
        { label: t('Taxable Building'), value: money(r.taxable_building) },
        { label: t('Exempt Land'), value: money(r.exempt_land) },
        { label: t('Exempt Building'), value: money(r.exempt_building) },
        {
          label: t('Homestead Exemption'),
          value: homestead
            ? t('Yes ({{amount}})', { amount: money(r.homestead_exemption) })
            : t('This property does not have the homestead exemption'),
        },
        { label: t('Sale Date'), value: date(r.sale_date) },
        { label: t('Sale Price'), value: money(r.sale_price) },
      ],
      links: [
        { label: t('View tax balance & pay bill'), href: taxCenterUrl(p.account) },
        { label: t('Learn about property tax programs'), href: 'https://www.phila.gov/services/payments-assistance-taxes/payment-plans-and-assistance-programs/' },
        { label: t('See more at Property Search'), href: `https://property.phila.gov/?p=${p.account}` },
      ],
    },
  ];
}

/**
 * Sales: deeds that transfer the property (deed, sheriff's deed, land bank, ...), newest first, as on
 * property.phila.gov. Miscellaneous deeds (corrections, easements) and mortgages are on the Deeds tab.
 */
async function salesHistory(p: PropertyRef, signal?: AbortSignal): Promise<Section> {
  const rows = await cartoQuery<Record<string, string | number | null>>(
    `SELECT DISTINCT document_id, display_date, document_type, adjusted_total_consideration, grantors, grantees
     FROM rtt_summary
     WHERE opa_account_num = ${sqlString(p.account)} AND document_type ILIKE '%DEED%' AND document_type NOT ILIKE '%MISC%'
     ORDER BY display_date DESC LIMIT 100`,
    signal,
  );
  return {
    kind: 'records',
    title: `${t('Sales History')} (${rows.length})`,
    note: t('Source: Department of Records. Adjusted total is the price for this property when one deed covers several.'),
    columns: [
      { key: 'date', label: t('Date') },
      { key: 'price', label: t('Adjusted Total') },
      { key: 'grantee', label: t('Grantees') },
      { key: 'grantor', label: t('Grantors') },
      { key: 'id', label: t('Doc ID') },
    ],
    rows: rows.map((r) => ({
      date: date(r.display_date) ?? '',
      price: money(r.adjusted_total_consideration) ?? '',
      grantee: str(r.grantees),
      grantor: str(r.grantors),
      id: str(r.document_id),
      _href: deedDocumentUrl(str(r.document_id)),
    })),
    empty: t('No sales recorded since December 1999.'),
  };
}

/** OPA's market value and taxable/exempt split for each tax year, newest first (as on property.phila.gov). */
async function valuationHistory(p: PropertyRef, signal?: AbortSignal): Promise<Section> {
  const rows = await cartoQuery<Record<string, string | number | null>>(
    `SELECT DISTINCT year, market_value, taxable_land, taxable_building, exempt_land, exempt_building
     FROM assessments WHERE parcel_number = ${sqlString(p.account)} ORDER BY year DESC LIMIT 50`,
    signal,
  );
  return {
    kind: 'records',
    title: `${t('Valuation History')} (${rows.length})`,
    note: t('Source: Office of Property Assessment (OPA). Values are for the tax year shown.'),
    columns: [
      { key: 'year', label: t('Year') },
      { key: 'market', label: t('Market Value') },
      { key: 'taxableLand', label: t('Taxable Land') },
      { key: 'taxableBuilding', label: t('Taxable Improvement') },
      { key: 'exemptLand', label: t('Exempt Land') },
      { key: 'exemptBuilding', label: t('Exempt Improvement') },
    ],
    rows: rows.map((r) => ({
      year: str(r.year),
      market: money(r.market_value) ?? '',
      taxableLand: money(r.taxable_land) ?? '',
      taxableBuilding: money(r.taxable_building) ?? '',
      exemptLand: money(r.exempt_land) ?? '',
      exemptBuilding: money(r.exempt_building) ?? '',
    })),
    empty: t('No valuation history found.'),
  };
}

type Fmr = { efficiency: number | null; oneBedroom: number | null; twoBedroom: number | null; threeBedroom: number | null; fourBedroom: number | null };

/** HUD Small Area Fair Market Rents for the property's ZIP (bundled data; no key at runtime). */
function rentBenchmarks(p: PropertyRef): Section | null {
  const zip = (p.zip ?? '').slice(0, 5);
  const row = (hudFmr.zips as Record<string, Fmr>)[zip];
  if (!row) return null;
  const m = (n: number | null) => (n == null ? null : t('{{amount}}/mo', { amount: money(n) }));
  return {
    kind: 'fields',
    title: t('Rent Benchmarks – ZIP {{zip}}', { zip }),
    note: `${t('HUD Small Area Fair Market Rents')}${hudFmr.year ? `, FY${hudFmr.year}` : ''}. ${t('Typical rents for the ZIP code (40th percentile), not an estimate for this property.')}`,
    fields: [
      { label: t('Studio'), value: m(row.efficiency) },
      { label: t('1 Bedroom'), value: m(row.oneBedroom) },
      { label: t('2 Bedrooms'), value: m(row.twoBedroom) },
      { label: t('3 Bedrooms'), value: m(row.threeBedroom) },
      { label: t('4 Bedrooms'), value: m(row.fourBedroom) },
    ],
    links: [{ label: t('About Fair Market Rents (HUD)'), href: 'https://www.huduser.gov/portal/datasets/fmr.html' }],
  };
}

async function condos(p: PropertyRef, signal?: AbortSignal): Promise<Section[]> {
  const rows = await cartoQuery<Record<string, string>>(
    `SELECT parcel_number, location, unit, owner_1, market_value FROM opa_properties_public
     WHERE location = ${sqlString(p.address)} AND unit IS NOT NULL AND unit <> '' ORDER BY unit LIMIT 500`,
    signal,
  );
  return [
    {
      kind: 'records',
      title: `${t('Condominiums')} (${rows.length})`,
      columns: [
        { key: 'unit', label: t('Unit') },
        { key: 'account', label: t('OPA Account #') },
        { key: 'owner', label: t('Owner') },
        { key: 'value', label: t('Assessed Value') },
      ],
      rows: rows.map((r) => ({
        unit: str(r.unit),
        account: str(r.parcel_number),
        owner: str(r.owner_1),
        value: money(r.market_value) ?? '',
        _account: str(r.parcel_number),
      })),
      empty: t('No condominium units at this address.'),
    },
  ];
}

/**
 * A recorded document on the Department of Records site (PhilaDox), the link atlas.phila.gov uses.
 * The site shows its disclaimer first; free copies are watermarked. Empty when there's no ID.
 */
export const deedDocumentUrl = (documentId: string) =>
  documentId ? `https://epayss.phila-records.com/web/web/integration/document?DocumentNumberId=${encodeURIComponent(documentId)}` : '';

async function deeds(p: PropertyRef, signal?: AbortSignal): Promise<TopicResult> {
  const [parcels, docs, parcelShape, regmaps] = await Promise.all([
    cartoQuery<Record<string, string | number | null>>(
      `SELECT mapreg, status, orig_date, inactdate, condoflag, separated_rights, house, suf, stdir, stnam, stdes, unit,
              ROUND(ST_Area(the_geom::geography) * 10.7639) AS area_sqft,
              ROUND(ST_Perimeter(the_geom::geography) * 3.28084) AS perimeter_ft
       FROM dor_parcel WHERE ST_Intersects(the_geom, ${point(p)}) ORDER BY status LIMIT 5`,
      signal,
    ),
    cartoQuery<Record<string, string | number | null>>(
      `SELECT document_id, display_date, document_type, grantors, grantees, unit_num
       FROM rtt_summary WHERE opa_account_num = ${sqlString(p.account)} ORDER BY display_date DESC LIMIT 100`,
      signal,
    ),
    parcelShapes(p, signal),
    // Registry map sheets covering the property (the index is public; the sheet images need a City API key).
    arcgisShapes<{ RECMAP: string; RECSUB: string | null; SCALE: number | null }>(
      'MASTERMAPINDEX',
      p.lon,
      p.lat,
      { meters: 10, outFields: 'RECMAP,RECSUB,SCALE' },
      signal,
    ),
  ]);
  const sheets = regmaps
    .filter((m) => str(m.properties.RECMAP))
    .sort((a, b) => str(a.properties.RECMAP).localeCompare(str(b.properties.RECMAP)));
  // Easements, right-of-way and trans-parcel lines come from the DOR basemap tiles.
  const shapes: Shape[] = [
    ...sheets.filter((m) => m.geometry).map((m) => ({ geometry: m.geometry!, kind: 'regmap' as const, label: t('Registry map {{id}}', { id: str(m.properties.RECMAP) }) })),
    ...parcelShape,
  ];
  const parcelAddress = (d: Record<string, string | number | null>) =>
    [str(d.house) + str(d.suf), str(d.stdir), str(d.stnam), str(d.stdes), str(d.unit) && t('Unit {{unit}}', { unit: str(d.unit) })].filter(Boolean).join(' ') || null;
  const sections: Section[] = parcels.map((d) => ({
    kind: 'fields',
    title: str(d.mapreg) ? t('Parcel {{id}}', { id: str(d.mapreg) }) : t('Parcel (no map registry #)'),
    note: t('Source: Department of Records. Boundaries are for reference only and do not replace recorded deeds or surveys.'),
    fields: [
      { label: t('Map Registry #'), value: str(d.mapreg) },
      { label: t('Parcel Address'), value: parcelAddress(d) },
      { label: t('Status'), value: Number(d.status) === 1 ? t('Active') : Number(d.status) === 2 ? t('Inactive') : str(d.status) },
      { label: t('Origination Date'), value: date(d.orig_date) },
      { label: t('Inactive Date'), value: date(d.inactdate) },
      { label: t('Is Condo'), value: str(d.condoflag) === '1' ? t('Yes') : t('No') },
      { label: t('Has Air Rights'), value: str(d.separated_rights) ? t('Yes') : t('No') },
      { label: t('Perimeter'), value: num(d.perimeter_ft, ' ft') },
      { label: t('Area'), value: num(d.area_sqft, ' sq ft') },
    ],
  }));
  if (!parcels.length) sections.push({ kind: 'notice', title: t('Parcels'), text: t('No Department of Records parcel found at this location.') });
  sections.push({
    kind: 'records',
    title: `${t('Documents')} (${docs.length})`,
    note: t('Documents recorded from December 1999 forward; may not be a complete title history. Free watermarked copies are available on PhilaDox.'),
    columns: [
      { key: 'id', label: t('ID') },
      { key: 'date', label: t('Date') },
      { key: 'type', label: t('Type') },
      { key: 'grantor', label: t('Grantor') },
      { key: 'grantee', label: t('Grantee') },
      { key: 'unit', label: t('Unit #') },
    ],
    rows: docs.map((d) => ({
      _href: deedDocumentUrl(str(d.document_id)),
      id: str(d.document_id),
      date: date(d.display_date) ?? '',
      type: str(d.document_type),
      grantor: str(d.grantors),
      grantee: str(d.grantees),
      unit: str(d.unit_num),
    })),
    empty: t('No recorded documents found.'),
    sortable: ['date', 'type'],
    links: [{ label: t('PhilaDox'), href: 'https://www.phila.gov/departments/department-of-records/philadox/' }],
  });
  sections.push({
    kind: 'records',
    title: `${t('Registry Maps')} (${sheets.length})`,
    note: t('Department of Records map sheets covering this property, outlined on the map. Tap one to show it.'),
    columns: [
      { key: 'map', label: t('Registry Map') },
      { key: 'scale', label: t('Scale') },
    ],
    rows: sheets.map((m) => {
      const c = m.geometry ? centroid(m.geometry) : null;
      return {
        map: [str(m.properties.RECMAP), str(m.properties.RECSUB)].filter(Boolean).join(' '),
        scale: m.properties.SCALE ? `1″ = ${m.properties.SCALE}′` : '',
        ...(c ? { _lat: String(c.lat), _lon: String(c.lon) } : {}),
      };
    }),
    empty: t('No registry map sheets found.'),
    links: [{ label: t('View the sheet images on atlas.phila.gov'), href: `https://atlas.phila.gov/${encodeURIComponent(p.address)}/deeds` }],
  });
  return { sections, shapes, points: [] };
}

/** L&I Property History detail pages, the same links atlas.phila.gov uses. Empty when there's no ID. */
export function liDetailUrl(kind: 'permit' | 'certification' | 'case' | 'appeal' | 'license', address: string, id: string): string {
  if (!id) return '';
  const path = {
    permit: 'Permit-Detail',
    certification: 'building-certification-detail',
    case: 'Violation-Detail',
    appeal: 'appeal-detail',
    license: 'Business-License-Detail',
  }[kind];
  // Permits and certifications expect the address in quotes.
  const addr = kind === 'permit' || kind === 'certification' ? `"${address}"` : address;
  const base = kind === 'certification' ? 'property-history' : 'Property-History';
  return `https://li.phila.gov/${base}/search/${path}?address=${encodeURIComponent(addr)}&Id=${encodeURIComponent(id)}`;
}

async function li(p: PropertyRef, signal?: AbortSignal): Promise<TopicResult> {
  const where = liWhere(p);
  const q = <T>(sql: string) => cartoQuery<T & Record<string, string>>(sql, signal);
  type Bldg = { bin: string; building_name: string | null; address: string | null; approx_hgt: number | null; square_ft: number | null };
  const [buildings, certs, permits, inspections, violations, appeals, licenses] = await Promise.all([
    arcgisShapes<Bldg>('LI_BUILDING_FOOTPRINTS', p.lon, p.lat, { meters: 15, outFields: 'bin,building_name,address,approx_hgt,square_ft' }, signal).catch(() => []),
    q(`SELECT buildingcerttype, inspectiondate, inspectionresult, expirationdate, bin, address FROM building_certs
       WHERE address = ${sqlString(p.address)} ORDER BY inspectiondate DESC LIMIT 50`),
    q(`SELECT permitissuedate, permitnumber, permitdescription, typeofwork, status, address, unit_num FROM permits
       WHERE ${where} ORDER BY permitissuedate DESC LIMIT 100`),
    q(`SELECT investigationcompleted, casenumber, investigationtype, investigationstatus, address, unit_num FROM case_investigations
       WHERE ${where} ORDER BY investigationcompleted DESC NULLS LAST LIMIT 100`),
    q(`SELECT violationdate, violationnumber, violationcodetitle, violationstatus, casenumber, address, unit_num FROM violations
       WHERE ${where} ORDER BY violationdate DESC LIMIT 100`),
    q(`SELECT createddate, appealnumber, appealgrounds, appealtype, appealstatus, address, unit_num FROM appeals
       WHERE ${where} AND applicationtype NOT IN ('RB_ZBA', 'Zoning Board of Adjustment')
       ORDER BY createddate DESC LIMIT 100`),
    q(`SELECT initialissuedate, licensenum, business_name, licensetype, licensestatus, address, unit_num FROM business_licenses
       WHERE ${where} ORDER BY initialissuedate DESC LIMIT 100`),
  ]);
  const history = [{ label: t('See all at L&I Property History'), href: liHistoryUrl(p.address) }];
  const rowAddress = (r: Record<string, string>) => (str(r.unit_num) ? `${str(r.address)} Unit ${str(r.unit_num)}` : str(r.address)) || p.address;
  const buildingSection: Section = {
    kind: 'records',
    title: `${t('Buildings')} (${buildings.length})`,
    columns: [
      { key: 'id', label: t('Building ID') },
      { key: 'name', label: t('Name') },
      { key: 'height', label: t('Height (approx)') },
      { key: 'footprint', label: t('Footprint (approx)') },
    ],
    rows: buildings.map((b) => ({
      id: str(b.properties.bin),
      name: str(b.properties.building_name) || t('N/A'),
      height: num(b.properties.approx_hgt, ' ft') ?? '',
      footprint: num(b.properties.square_ft, ' sq ft') ?? '',
    })),
    empty: t('No L&I building footprints at this location.'),
  };
  const buildingShapes: Shape[] = buildings
    .filter((b) => b.geometry)
    .map((b) => ({ geometry: b.geometry!, kind: 'building', label: str(b.properties.building_name) || str(b.properties.bin) }));
  const sections: Section[] = [
    buildingSection,
    {
      kind: 'records',
      title: `${t('Building Certifications')} (${certs.length})`,
      columns: [
        { key: 'type', label: t('Inspection Type') },
        { key: 'date', label: t('Date Inspected') },
        { key: 'result', label: t('Result') },
        { key: 'exp', label: t('Expiration Date') },
      ],
      rows: certs.map((r) => ({ type: str(r.buildingcerttype), date: date(r.inspectiondate) ?? '', result: str(r.inspectionresult), exp: date(r.expirationdate) ?? '', _href: liDetailUrl('certification', str(r.address) || p.address, str(r.bin)) })),
      empty: t('No building certifications found.'),
      links: history,
    },
    {
      kind: 'records',
      title: `${t('Permits')} (${permits.length})`,
      columns: [
        { key: 'date', label: t('Date') },
        { key: 'id', label: t('ID') },
        { key: 'desc', label: t('Description') },
        { key: 'status', label: t('Status') },
      ],
      rows: permits.map((r) => ({ date: date(r.permitissuedate) ?? '', id: str(r.permitnumber), desc: str(r.permitdescription) || str(r.typeofwork), status: str(r.status), _href: liDetailUrl('permit', str(r.address) || p.address, str(r.permitnumber)) })),
      empty: t('No permits found.'),
      links: history,
    },
    {
      kind: 'records',
      title: `${t('Inspections')} (${inspections.length})`,
      columns: [
        { key: 'date', label: t('Date') },
        { key: 'id', label: t('Case') },
        { key: 'desc', label: t('Description') },
        { key: 'status', label: t('Status') },
      ],
      rows: inspections.map((r) => ({ date: date(r.investigationcompleted) ?? '', id: str(r.casenumber), desc: str(r.investigationtype), status: str(r.investigationstatus), _href: liDetailUrl('case', rowAddress(r), str(r.casenumber)) })),
      empty: t('No inspections found.'),
      links: history,
    },
    {
      kind: 'records',
      title: `${t('Violations')} (${violations.length})`,
      columns: [
        { key: 'date', label: t('Date') },
        { key: 'id', label: t('ID') },
        { key: 'desc', label: t('Description') },
        { key: 'status', label: t('Status') },
      ],
      rows: violations.map((r) => ({ date: date(r.violationdate) ?? '', id: str(r.violationnumber), desc: str(r.violationcodetitle), status: str(r.violationstatus), _href: liDetailUrl('case', rowAddress(r), str(r.casenumber)) })),
      empty: t('No violations found.'),
      links: history,
    },
    {
      kind: 'records',
      title: `${t('L&I Appeals')} (${appeals.length})`,
      columns: [
        { key: 'date', label: t('Date') },
        { key: 'id', label: t('Appeal #') },
        { key: 'grounds', label: t('Grounds') },
        { key: 'type', label: t('Type') },
        { key: 'status', label: t('Status') },
      ],
      rows: appeals.map((r) => ({ date: date(r.createddate) ?? '', id: str(r.appealnumber), grounds: str(r.appealgrounds), type: str(r.appealtype), status: str(r.appealstatus), _href: liDetailUrl('appeal', rowAddress(r), str(r.appealnumber)) })),
      empty: t('No L&I appeals found.'),
      links: history,
    },
    {
      kind: 'records',
      title: `${t('Business Licenses')} (${licenses.length})`,
      columns: [
        { key: 'date', label: t('Date') },
        { key: 'id', label: t('License #') },
        { key: 'name', label: t('Name') },
        { key: 'type', label: t('Type') },
        { key: 'status', label: t('Status') },
      ],
      rows: licenses.map((r) => ({ date: date(r.initialissuedate) ?? '', id: str(r.licensenum), name: str(r.business_name), type: str(r.licensetype), status: str(r.licensestatus), _href: liDetailUrl('license', rowAddress(r), str(r.licensenum)) })),
      empty: t('No business licenses found.'),
      links: history,
    },
  ];
  return { sections, shapes: buildingShapes, points: [] };
}

async function zoning(p: PropertyRef, signal?: AbortSignal): Promise<TopicResult> {
  type Base = { long_code: string; zoninggroup: string; pending: string; pendingbill: string; pendingbillurl: string };
  type Overlay = { overlay_name: string; code_section: string; code_section_link: string };
  type Rco = { organization_name: string; meeting_location_address: string; primary_name: string; primary_phone: string; primary_email: string; website: string };
  type BaseShape = { long_code: string; zoninggroup: string };
  type ZDoc = { PERMIT_NUMBER: string; NUM_PAGES: number; SCAN_DATE: string; DOC_ID: string };
  const streetPrefix = p.address.split(' ').slice(0, -1).join(' ') || p.address;
  type Remap = { REMAPNAME_1: string; BILLNUM_1: string; BILLDATE_C: number | null; Bill_URL_1: string | null; DistName_1: string | null };
  const [base, overlays, rcos, appeals, nearbyDistricts, parcel, zPermits, zDocs, remaps, overlayShapes] = await Promise.all([
    arcgisNear<Base>('Zoning_BaseDistricts', p.lon, p.lat, {}, signal),
    arcgisNear<Overlay>('Zoning_Overlays', p.lon, p.lat, {}, signal),
    arcgisNear<Rco>('Zoning_RCO', p.lon, p.lat, {}, signal),
    cartoQuery<Record<string, string>>(
      `SELECT createddate, appealnumber, appealgrounds, scheduleddate, appealstatus, decision FROM appeals
       WHERE ${liWhere(p)} AND applicationtype IN ('RB_ZBA', 'Zoning Board of Adjustment')
       ORDER BY createddate DESC LIMIT 100`,
      signal,
    ),
    arcgisShapes<BaseShape>('Zoning_BaseDistricts', p.lon, p.lat, { meters: 250, outFields: 'long_code,zoninggroup', simplify: 0.00001 }, signal),
    parcelShapes(p, signal),
    cartoQuery<Record<string, string>>(
      `SELECT permitissuedate, permitnumber, approvedscopeofwork, typeofwork, status FROM permits
       WHERE ${liWhere(p)} AND permittype IN (${ZONING_PERMIT_TYPES})
       ORDER BY permitissuedate DESC NULLS LAST LIMIT 100`,
      signal,
    ),
    arcgisWhere<ZDoc>('AIS_ZONING_DOCUMENTS', `ADDRESS LIKE ${sqlString(streetPrefix.replace(/[%_]/g, '') + '%')}`, signal).catch(() => []),
    arcgisNear<Remap>('HistoricalRemapping', p.lon, p.lat, {}, signal).catch(() => []),
    arcgisShapes<{ overlay_symbol: string }>('Zoning_Overlays', p.lon, p.lat, { outFields: 'overlay_symbol', simplify: 0.0002 }, signal).catch(() => []),
  ]);
  const shapes: Shape[] = [
    ...nearbyDistricts
      .filter((f) => f.geometry)
      .map((f) => ({
        geometry: f.geometry!,
        kind: 'zoning' as const,
        label: f.properties.long_code,
        color: zoningColor(f.properties.zoninggroup ?? ''),
      })),
    // Some overlays cover most of the city; skip the huge ones so the map stays responsive.
    ...overlayShapes
      .filter((f) => f.geometry && JSON.stringify(f.geometry.coordinates).length < 60_000)
      .map((f) => ({ geometry: f.geometry!, kind: 'overlay' as const, label: f.properties.overlay_symbol })),
    ...parcel,
  ];
  const pending = base.filter((b) => b.attributes.pending === 'Yes');
  const sections: Section[] = [
    {
      kind: 'fields',
      title: t('Base District'),
      note: t('Source: Department of Planning and Development.'),
      fields: base.length
        ? base.map((b) => ({ label: b.attributes.long_code, value: b.attributes.zoninggroup }))
        : [{ label: t('Base District'), value: t('Not found') }],
      links: [
        { label: t('Zoning code summary [PDF]'), href: 'https://www.phila.gov/media/20220909084529/ZONING-QUICK-REFERENCE-GUIDE-ZONING-UPDATE-2022.pdf' },
        { label: t('Zoning Summary Generator'), href: 'https://www.phila.gov/zoning-summary/' },
      ],
    },
    {
      kind: 'records',
      title: `${t('Pending Bills')} (${pending.length})`,
      columns: [
        { key: 'zoning', label: t('Current Zoning') },
        { key: 'bill', label: t('Pending Bill') },
      ],
      rows: pending.map((b) => ({ zoning: b.attributes.long_code, bill: b.attributes.pendingbill, _href: b.attributes.pendingbillurl })),
      empty: t('No pending bills found.'),
    },
    {
      kind: 'records',
      title: `${t('Overlays')} (${overlays.length})`,
      columns: [
        { key: 'name', label: t('Name') },
        { key: 'section', label: t('Code Section') },
      ],
      rows: overlays.map((o) => ({ name: o.attributes.overlay_name, section: o.attributes.code_section, _href: o.attributes.code_section_link })),
      empty: t('No overlays found.'),
    },
    {
      kind: 'records',
      title: `${t('Zoning Permits')} (${zPermits.length})`,
      columns: [
        { key: 'date', label: t('Date') },
        { key: 'id', label: t('Permit #') },
        { key: 'desc', label: t('Scope of Work') },
        { key: 'status', label: t('Status') },
      ],
      rows: zPermits.map((z) => ({
        date: date(z.permitissuedate) ?? '',
        id: str(z.permitnumber),
        desc: str(z.approvedscopeofwork) || str(z.typeofwork),
        status: str(z.status),
        ...(str(z.permitnumber) ? { _permit: str(z.permitnumber) } : {}),
      })),
      empty: t('No zoning permits found.'),
      links: [{ label: t('See all permits at L&I Property History'), href: liHistoryUrl(p.address) }],
    },
    {
      kind: 'records',
      title: `${t('Zoning Permit Documents')} (${zDocs.length})`,
      note: t('Scanned zoning archive documents (formerly "Zoning Archive").'),
      columns: [
        { key: 'date', label: t('Scan Date') },
        { key: 'permit', label: t('Permit #') },
        { key: 'pages', label: t('# Pages') },
        { key: 'id', label: t('Document ID') },
      ],
      rows: zDocs
        .map((d) => d.attributes)
        .sort((a, b) => (b.SCAN_DATE ?? '').localeCompare(a.SCAN_DATE ?? ''))
        .map((d) => ({ date: date(d.SCAN_DATE) ?? '', permit: str(d.PERMIT_NUMBER), pages: str(d.NUM_PAGES), id: str(d.DOC_ID) })),
      empty: t('No zoning permit documents found.'),
    },
    {
      kind: 'records',
      title: `${t('Record of Zoning Legislation')} (${remaps.length})`,
      note: t('Community-based zoning map changes (remappings) covering this location.'),
      columns: [
        { key: 'bill', label: t('Bill') },
        { key: 'name', label: t('Remapping') },
        { key: 'date', label: t('Date') },
        { key: 'district', label: t('Planning District') },
      ],
      rows: remaps
        .map((r) => r.attributes)
        .sort((a, b) => (b.BILLDATE_C ?? 0) - (a.BILLDATE_C ?? 0))
        .map((r) => ({
          bill: str(r.BILLNUM_1),
          name: str(r.REMAPNAME_1),
          date: r.BILLDATE_C != null ? (date(new Date(r.BILLDATE_C).toISOString()) ?? '') : '',
          district: str(r.DistName_1),
          ...(r.Bill_URL_1 ? { _href: r.Bill_URL_1 } : {}),
        })),
      empty: t('No zoning legislation records found.'),
    },
    {
      kind: 'records',
      title: `${t('Zoning Appeals')} (${appeals.length})`,
      columns: [
        { key: 'date', label: t('Processed') },
        { key: 'id', label: t('ID') },
        { key: 'desc', label: t('Description') },
        { key: 'scheduled', label: t('Scheduled') },
        { key: 'status', label: t('Status') },
      ],
      rows: appeals.map((a) => ({ date: date(a.createddate) ?? '', id: str(a.appealnumber), desc: str(a.appealgrounds), scheduled: date(a.scheduleddate) ?? '', status: str(a.decision) || str(a.appealstatus) })),
      empty: t('No zoning appeals found.'),
    },
    {
      kind: 'records',
      title: `${t('Registered Community Organizations')} (${rcos.length})`,
      columns: [
        { key: 'name', label: t('RCO') },
        { key: 'meeting', label: t('Meeting Address') },
        { key: 'contact', label: t('Primary Contact') },
        { key: 'phone', label: t('Phone') },
        { key: 'email', label: t('Email') },
      ],
      rows: rcos.map((r) => ({
        name: str(r.attributes.organization_name),
        meeting: str(r.attributes.meeting_location_address),
        contact: str(r.attributes.primary_name),
        phone: str(r.attributes.primary_phone),
        email: str(r.attributes.primary_email),
      })),
      empty: t('No RCOs found.'),
      links: [{ label: t('See a list of all RCOs in the city'), href: 'https://www.phila.gov/programs/registered-community-organizations-rcos/' }],
    },
  ];
  return { sections, shapes, points: [] };
}

const ACCESSIBILITY: Record<string, string> = {
  F: 'Fully Accessible',
  B: 'Building Substantially Accessible',
  A: 'Alternate Entrance',
  R: 'Accessible With Ramp',
  M: 'Building Accessibility Modified',
  N: 'Building Not Accessible',
};
const PARKING: Record<string, string> = {
  N: 'No Parking',
  G: 'General Parking',
  L: 'Loading Zone',
  H: 'Handicap Parking',
};

async function voting(p: PropertyRef, signal?: AbortSignal): Promise<TopicResult> {
  type Official = Record<string, string | number | null>;
  const [divisions, districts] = await Promise.all([
    // The ArcGIS Political_Divisions layer now requires a token; Carto has the same boundaries.
    cartoQuery<{ division_num: string; geojson: string }>(
      `SELECT division_num, ST_AsGeoJSON(the_geom, 6) AS geojson FROM political_divisions
       WHERE ST_Intersects(the_geom, ST_SetSRID(ST_Point(${Number(p.lon)}, ${Number(p.lat)}), 4326)) LIMIT 1`,
      signal,
    ).then((rows) => rows.map((r) => ({ properties: { division_num: r.division_num }, geometry: JSON.parse(r.geojson) as GeoJSONGeometry }))),
    arcgisNear<{ district_num: number }>('Council_Districts_2024', p.lon, p.lat, {}, signal),
  ]);
  const councilDistrict = districts[0]?.attributes.district_num;
  const council = councilDistrict
    ? await cartoQuery<Official>(
        `SELECT first_name, last_name, suffix, email, main_contact_phone_1, main_contact_address_1, main_contact_address_2, website, first_elected, next_election
         FROM elected_officials WHERE office = 'city_council' AND district = ${Number(councilDistrict)} LIMIT 1`,
        signal,
      ).catch(() => [])
    : [];
  const member = council[0];
  const election = nextElection();
  const div = divisions[0]?.properties.division_num;
  const ward = div ? Number(div.slice(0, 2)) : null;
  const division = div ? Number(div.slice(2)) : null;
  const polling = ward
    ? await cartoQuery<Record<string, string>>(
        `SELECT placename, street_address, zip_code, accessibility_code, parking_code, ST_Y(the_geom) AS lat, ST_X(the_geom) AS lon FROM polling_places
         WHERE ward = ${ward} AND division = ${division} LIMIT 1`,
        signal,
      )
    : [];
  const place = polling[0];
  const phone = (v: unknown) => {
    const d = str(v).replace(/\D/g, '');
    return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : str(v) || null;
  };
  const shapes: Shape[] = divisions
    .filter((d) => d.geometry)
    .map((d) => ({ geometry: d.geometry!, kind: 'division', label: ward ? t('Ward {{ward}}, Division {{division}}', { ward, division }) : undefined }));
  const points: MapPoint[] =
    place && place.lat != null
      ? [{ lat: Number(place.lat), lon: Number(place.lon), label: t('Polling place: {{name}}', { name: str(place.placename) }), color: MAP_COLORS.polling }]
      : [];
  const sections: Section[] = [
    {
      kind: 'fields',
      title: t('Next Election'),
      note: t('Regular Pennsylvania election calendar. Check vote.phila.gov for special elections and ballots.'),
      fields: [
        { label: election.name === 'Primary Election' ? t('Primary Election') : t('General Election'), value: formatElectionDate(election.date, currentLocale()) },
        { label: t('Registration deadline'), value: t('15 days before the election') },
      ],
    },
    {
      kind: 'fields',
      title: t('Polling Place'),
      note: t('Polling places are open on election day from 7 a.m. to 8 p.m.'),
      fields: [
        { label: t('Location'), value: ward ? t('Ward {{ward}}, Division {{division}}', { ward, division }) : null },
        { label: t('Polling Place'), value: place ? `${str(place.placename)}\n${str(place.street_address)} ${str(place.zip_code)}` : t('Not found') },
        { label: t('Accessibility'), value: place ? (ACCESSIBILITY[str(place.accessibility_code)] ? t(ACCESSIBILITY[str(place.accessibility_code)]) : str(place.accessibility_code)) : null },
        { label: t('Parking'), value: place ? (PARKING[str(place.parking_code)] ? t(PARKING[str(place.parking_code)]) : str(place.parking_code)) : null },
      ],
      links: [
        { label: t('Upcoming elections, registration & sample ballots (vote.phila.gov)'), href: 'https://vote.phila.gov/' },
        { label: t('Voting options if you cannot vote in person'), href: 'https://vote.phila.gov/voting/vote-by-mail/' },
      ],
    },
    {
      kind: 'fields',
      title: t('Elected Representatives'),
      note: t('Source: City Commissioners (elected officials list).'),
      fields: [
        {
          label: t('District Council Member'),
          value: member
            ? `${[str(member.first_name), str(member.last_name), str(member.suffix)].filter(Boolean).join(' ')} – ${t('District {{n}}', { n: councilDistrict })}`
            : councilDistrict
              ? t('District {{n}}', { n: councilDistrict })
              : null,
        },
        { label: t('Office'), value: member ? [str(member.main_contact_address_1), str(member.main_contact_address_2)].filter(Boolean).join(', ') : null },
        { label: t('Phone'), value: member ? phone(member.main_contact_phone_1) : null, href: member && str(member.main_contact_phone_1) ? `tel:${str(member.main_contact_phone_1).replace(/\D/g, '')}` : undefined },
        { label: t('Email'), value: member ? str(member.email) || null : null, href: member && str(member.email) ? `mailto:${str(member.email)}` : undefined },
        { label: t('Current Term'), value: member && member.next_election ? t('Through the {{year}} election', { year: Number(member.next_election) }) : null },
      ],
      links: [{ label: t('See all citywide, state, and federal representatives'), href: 'https://phlcouncil.com/council-members/' }],
    },
  ];
  return { sections, shapes, points };
}

async function cityServices(p: PropertyRef, signal?: AbortSignal): Promise<Section[]> {
  type School = { school_name_label: string; street_address: string; zip_code: string; phone_number: string; grade_org: string; type_specific: string };
  type Police = { dist_num: number; location: string; phone__: string };
  type Fire = { ENG: number; LAD: number; LOCATION: string };
  type Park = { official_name: string; address_911: string; property_classification: string };
  type Catchment = { es_id: string; es_name: string; es_grade: string; ms_id: string; ms_name: string; ms_grade: string; hs_id: string; hs_name: string; hs_grade: string };
  const [schools, police, fire, parks, catchments] = await Promise.all([
    arcgisNear<School>('Schools', p.lon, p.lat, { meters: 1800, geometry: true }, signal),
    arcgisNear<Police>('Police_Stations', p.lon, p.lat, { meters: 6000, geometry: true }, signal),
    arcgisNear<Fire>('Fire_Stations_custom', p.lon, p.lat, { meters: 3000, geometry: true }, signal),
    arcgisNear<Park>('PPR_Properties', p.lon, p.lat, { meters: 1200, geometry: true }, signal),
    arcgisNear<Catchment>('SchoolDist_Catchments_ES', p.lon, p.lat, {}, signal).catch(() => []),
  ]);
  // Assigned (catchment) schools: elementary, middle and high, joined to the Schools layer for address and phone.
  const c0 = catchments[0]?.attributes;
  const assignedIds = c0 ? [...new Set([c0.es_id, c0.ms_id, c0.hs_id].filter(Boolean))] : [];
  const assignedSchools = assignedIds.length
    ? await arcgisWhere<School & { location_id: string }>(
        'Schools',
        `location_id IN (${assignedIds.map((id) => sqlString(String(id))).join(',')})`,
        signal,
      ).catch(() => [])
    : [];
  const byId = new Map(assignedSchools.map((s) => [s.attributes.location_id, s.attributes]));
  const withDistance = <A>(fs: { attributes: A; geometry?: { x: number; y: number } }[]) =>
    fs
      .filter((f) => f.geometry)
      .map((f) => ({ ...f, d: distanceMeters(p.lat, p.lon, f.geometry!.y, f.geometry!.x) }))
      .sort((a, b) => a.d - b.d);
  const s = withDistance(schools).slice(0, 15);
  const pol = withDistance(police).slice(0, 3);
  const fi = withDistance(fire).slice(0, 5);
  const pk = withDistance(parks).slice(0, 10);
  const pts = (xs: { geometry?: { x: number; y: number } }[], label: (i: number) => string, color: string) =>
    xs.map((x, i) => ({ lat: x.geometry!.y, lon: x.geometry!.x, label: label(i), color }));
  const levels = c0
    ? [
        { level: t('Elementary'), id: c0.es_id, name: c0.es_name, grades: c0.es_grade },
        { level: t('Middle'), id: c0.ms_id, name: c0.ms_name, grades: c0.ms_grade },
        { level: t('High'), id: c0.hs_id, name: c0.hs_name, grades: c0.hs_grade },
      ]
    : [];
  const assignedSection: Section = {
    kind: 'records',
    title: t('Designated Neighborhood Schools'),
    note: t('School District of Philadelphia catchment schools for this address.'),
    columns: [
      { key: 'level', label: t('Level') },
      { key: 'name', label: t('School') },
      { key: 'address', label: t('Address') },
      { key: 'phone', label: t('Phone') },
      { key: 'grades', label: t('Grades') },
    ],
    rows: levels.map((l) => {
      const info = byId.get(String(l.id));
      return {
        level: l.level,
        name: info ? str(info.school_name_label) : str(l.name),
        address: info ? `${str(info.street_address)} ${str(info.zip_code)}` : '',
        phone: info ? str(info.phone_number) : '',
        grades: str(l.grades),
      };
    }),
    empty: t('No catchment schools found for this location.'),
    links: [{ label: "School District of Philadelphia: find your school", href: 'https://www.philasd.org/schoolfinder/' }],
  };
  return [
    assignedSection,
    {
      kind: 'records',
      title: `${t('Nearby Schools')} (${s.length})`,
      columns: [
        { key: 'name', label: t('School') },
        { key: 'address', label: t('Address') },
        { key: 'grades', label: t('Grades') },
        { key: 'type', label: t('Type') },
        { key: 'distance', label: t('Distance') },
      ],
      rows: s.map((x) => ({
        name: str(x.attributes.school_name_label),
        address: `${str(x.attributes.street_address)} ${str(x.attributes.zip_code)}`,
        grades: str(x.attributes.grade_org),
        type: str(x.attributes.type_specific),
        distance: miles(x.d),
      })),
      empty: t('No schools found nearby.'),
      points: pts(s, (i) => str(s[i].attributes.school_name_label), MAP_COLORS.school),
      links: [{ label: "School District of Philadelphia: find your school", href: 'https://www.philasd.org/schoolfinder/' }],
    },
    {
      kind: 'records',
      title: t('Police Stations'),
      columns: [
        { key: 'name', label: t('District') },
        { key: 'address', label: t('Location') },
        { key: 'phone', label: t('Phone') },
        { key: 'distance', label: t('Distance') },
      ],
      rows: pol.map((x) => ({
        name: t('District {{n}}', { n: x.attributes.dist_num }),
        address: str(x.attributes.location),
        phone: str(x.attributes.phone__) ? `(215) ${str(x.attributes.phone__)}` : '',
        distance: miles(x.d),
      })),
      empty: t('No police stations found nearby.'),
      points: pts(pol, (i) => t('Police District {{n}}', { n: pol[i].attributes.dist_num }), MAP_COLORS.police),
    },
    {
      kind: 'records',
      title: t('Fire Stations'),
      columns: [
        { key: 'name', label: t('Station') },
        { key: 'address', label: t('Location') },
        { key: 'distance', label: t('Distance') },
      ],
      rows: fi.map((x) => ({
        name: [x.attributes.ENG ? t('Engine {{n}}', { n: x.attributes.ENG }) : '', x.attributes.LAD ? t('Ladder {{n}}', { n: x.attributes.LAD }) : ''].filter(Boolean).join(', '),
        address: str(x.attributes.LOCATION),
        distance: miles(x.d),
      })),
      empty: t('No fire stations found nearby.'),
      points: pts(fi, (i) => t('Engine {{n}}', { n: fi[i].attributes.ENG }), MAP_COLORS.fire),
    },
    {
      kind: 'records',
      title: t('Parks & Recreation'),
      columns: [
        { key: 'name', label: t('Name') },
        { key: 'address', label: t('Address') },
        { key: 'type', label: t('Type') },
        { key: 'distance', label: t('Distance') },
      ],
      rows: pk.map((x) => ({
        name: str(x.attributes.official_name),
        address: str(x.attributes.address_911),
        type: str(x.attributes.property_classification),
        distance: miles(x.d),
      })),
      empty: t('No parks found nearby.'),
      points: pts(pk, (i) => str(pk[i].attributes.official_name), MAP_COLORS.park),
    },
  ];
}

async function nearbyActivity(p: PropertyRef, opts: TopicOptions, signal?: AbortSignal): Promise<Section[]> {
  const activity = opts.activity ?? '311';
  const days = opts.days ?? 30;
  const radius = 250; // meters, roughly Atlas's search area
  const pt = point(p);
  const near = (dateCol: string) =>
    `ST_DWithin(the_geom::geography, ${pt}::geography, ${radius}) AND ${dateCol} > now() - interval '${days} days'`;
  const dist = `ST_Distance(the_geom::geography, ${pt}::geography) AS dist, ST_Y(the_geom) AS lat, ST_X(the_geom) AS lon`;

  type R = Record<string, string> & { dist: number; lat: number; lon: number };
  let rows: R[] = [];
  let columns: { key: string; label: string }[] = [];
  let map: (r: R) => Record<string, string> = () => ({});
  let links: SectionLink[] | undefined;

  switch (activity) {
    case '311':
      rows = await cartoQuery<R>(`SELECT requested_datetime, address, service_name, status, ${dist} FROM public_cases_fc WHERE ${near('requested_datetime')} ORDER BY dist LIMIT 200`, signal);
      columns = [{ key: 'date', label: t('Date') }, { key: 'location', label: t('Location') }, { key: 'type', label: t('Type') }, { key: 'status', label: t('Status') }, { key: 'distance', label: t('Distance') }];
      map = (r) => ({ date: date(r.requested_datetime) ?? '', location: str(r.address), type: str(r.service_name), status: str(r.status) });
      links = [{ label: t('See citywide 311 requests or submit a request at Philly311'), href: 'https://www.phila.gov/311/' }];
      break;
    case 'crime':
      rows = await cartoQuery<R>(`SELECT dispatch_date_time, location_block, text_general_code, ${dist} FROM incidents_part1_part2 WHERE ${near('dispatch_date_time')} ORDER BY dist LIMIT 200`, signal);
      columns = [{ key: 'date', label: t('Date') }, { key: 'location', label: t('Location') }, { key: 'type', label: t('Description') }, { key: 'distance', label: t('Distance') }];
      map = (r) => ({ date: date(r.dispatch_date_time) ?? '', location: str(r.location_block), type: str(r.text_general_code) });
      break;
    case 'zoning-appeals':
      rows = await cartoQuery<R>(`SELECT createddate, address, appealgrounds, appealstatus, ${dist} FROM appeals WHERE applicationtype IN ('RB_ZBA', 'Zoning Board of Adjustment') AND ${near('createddate')} ORDER BY dist LIMIT 200`, signal);
      columns = [{ key: 'date', label: t('Date') }, { key: 'location', label: t('Location') }, { key: 'type', label: t('Description') }, { key: 'distance', label: t('Distance') }];
      map = (r) => ({ date: date(r.createddate) ?? '', location: str(r.address), type: str(r.appealgrounds) });
      break;
    case 'permits':
      rows = await cartoQuery<R>(`SELECT permitissuedate, address, permitdescription, typeofwork, ${dist} FROM permits WHERE ${near('permitissuedate')} ORDER BY dist LIMIT 200`, signal);
      columns = [{ key: 'date', label: t('Date') }, { key: 'location', label: t('Location') }, { key: 'type', label: t('Description') }, { key: 'distance', label: t('Distance') }];
      map = (r) => ({ date: date(r.permitissuedate) ?? '', location: str(r.address), type: str(r.permitdescription) || str(r.typeofwork) });
      break;
    case 'demolitions':
      rows = await cartoQuery<R>(`SELECT start_date, address, typeofworkdescription, status, ${dist} FROM demolitions WHERE ${near('start_date')} ORDER BY dist LIMIT 200`, signal);
      columns = [{ key: 'date', label: t('Date') }, { key: 'location', label: t('Location') }, { key: 'type', label: t('Description') }, { key: 'distance', label: t('Distance') }];
      map = (r) => ({ date: date(r.start_date) ?? '', location: str(r.address), type: str(r.typeofworkdescription) || str(r.status) });
      break;
    case 'unsafe':
      rows = await cartoQuery<R>(`SELECT casecreateddate, address, violationcodetitle, ${dist} FROM unsafe WHERE ${near('casecreateddate')} ORDER BY dist LIMIT 200`, signal);
      columns = [{ key: 'date', label: t('Date') }, { key: 'location', label: t('Location') }, { key: 'type', label: t('Description') }, { key: 'distance', label: t('Distance') }];
      map = (r) => ({ date: date(r.casecreateddate) ?? '', location: str(r.address), type: str(r.violationcodetitle) });
      break;
  }

  return [
    {
      kind: 'records',
      title: `${t(ACTIVITY_LABELS[activity])} (${rows.length})`,
      note:
        days === 365
          ? t('Within {{distance}}, last year.', { distance: feet(radius) })
          : t('Within {{distance}}, last {{days}} days.', { distance: feet(radius), days }),
      columns,
      rows: rows.map((r) => ({ ...map(r), distance: feet(Number(r.dist)), _lat: String(r.lat), _lon: String(r.lon) })),
      empty: t('Nothing found nearby for this period.'),
      sortable: ['distance', 'date'],
      points: rows.filter((r) => r.lat != null).map((r) => ({ lat: Number(r.lat), lon: Number(r.lon), label: map(r).type || map(r).location || '' })),
      links,
    },
  ];
}

const fromSections = (sections: Section[]): TopicResult => ({
  sections,
  shapes: [],
  points: sections.flatMap((sec) => (sec.kind === 'records' ? (sec.points ?? []) : [])),
});

export async function fetchTopic(topic: Topic, p: PropertyRef, opts: TopicOptions = {}, signal?: AbortSignal): Promise<TopicResult> {
  switch (topic) {
    case 'property': {
      const [sections, valuations, sales, shapes] = await Promise.all([
        property(p, signal),
        valuationHistory(p, signal),
        salesHistory(p, signal),
        parcelShapes(p, signal).catch(() => []),
      ]);
      const rents = rentBenchmarks(p);
      return { ...fromSections([...sections, valuations, sales, ...(rents ? [rents] : [])]), shapes };
    }
    case 'condos':
      return fromSections(await condos(p, signal));
    case 'deeds':
      return deeds(p, signal);
    case 'li':
      return li(p, signal);
    case 'zoning':
      return zoning(p, signal);
    case 'voting':
      return voting(p, signal);
    case 'city-services':
      return fromSections(await cityServices(p, signal));
    case 'nearby-activity':
      return fromSections(await nearbyActivity(p, opts, signal));
  }
}
