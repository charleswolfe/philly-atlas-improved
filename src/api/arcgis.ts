/**
 * City of Philadelphia public ArcGIS Online feature services (no key).
 * https://services.arcgis.com/fLeGjb7u4uXqeF9q/arcgis/rest/services
 */
import { reportDataSourceFailure } from '@/analytics/telemetry';

const ARCGIS_BASE = 'https://services.arcgis.com/fLeGjb7u4uXqeF9q/arcgis/rest/services';

export type ArcFeature<A> = { attributes: A; geometry?: { x: number; y: number } };

/** Features of a layer that touch the point, or lie within `meters` of it. */
export async function arcgisNear<A>(
  service: string,
  lon: number,
  lat: number,
  options: { meters?: number; geometry?: boolean; max?: number; where?: string } = {},
  signal?: AbortSignal,
): Promise<ArcFeature<A>[]> {
  const params = new URLSearchParams({
    geometry: JSON.stringify({ x: lon, y: lat, spatialReference: { wkid: 4326 } }),
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    outSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: '*',
    returnGeometry: options.geometry ? 'true' : 'false',
    where: options.where ?? '1=1',
    f: 'json',
  });
  if (options.meters) {
    params.set('distance', String(options.meters));
    params.set('units', 'esriSRUnit_Meter');
  }
  if (options.max) params.set('resultRecordCount', String(options.max));
  const body = await arcgisFetch<{ features?: ArcFeature<A>[]; error?: { message: string } }>(service, `${ARCGIS_BASE}/${service}/FeatureServer/0/query?${params}`, signal);
  return body.features ?? [];
}

/** fetch + JSON for an ArcGIS query, reporting failures by service name. */
async function arcgisFetch<T extends { error?: { message: string } }>(service: string, url: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { signal });
  } catch (e) {
    if (!signal?.aborted) reportDataSourceFailure('arcgis', service, null, 'network');
    throw e;
  }
  if (!res.ok) {
    reportDataSourceFailure('arcgis', service, res.status);
    throw new Error(`ArcGIS ${service} ${res.status}`);
  }
  const body = (await res.json()) as T;
  if (body.error) {
    reportDataSourceFailure('arcgis', service, null, body.error.message);
    throw new Error(`ArcGIS ${service}: ${body.error.message}`);
  }
  return body;
}

/** Great-circle distance in meters. */
export function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export type GeoJSONGeometry = { type: string; coordinates: unknown };
export type GeoFeature<P> = { type: 'Feature'; properties: P; geometry: GeoJSONGeometry | null };

/** Center of a geometry's bounding box (good enough to point at a map sheet or parcel). */
export function centroid(g: GeoJSONGeometry): { lat: number; lon: number } | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const visit = (c: unknown): void => {
    if (!Array.isArray(c)) return;
    if (typeof c[0] === 'number' && typeof c[1] === 'number') {
      minX = Math.min(minX, c[0]);
      maxX = Math.max(maxX, c[0]);
      minY = Math.min(minY, c[1]);
      maxY = Math.max(maxY, c[1]);
    } else c.forEach(visit);
  };
  visit(g.coordinates);
  return Number.isFinite(minX) ? { lat: (minY + maxY) / 2, lon: (minX + maxX) / 2 } : null;
}

/** Same as arcgisNear, but returns GeoJSON features (for drawing shapes on the map). */
export async function arcgisShapes<P>(
  service: string,
  lon: number,
  lat: number,
  options: { meters?: number; where?: string; outFields?: string; simplify?: number } = {},
  signal?: AbortSignal,
): Promise<GeoFeature<P>[]> {
  const params = new URLSearchParams({
    geometry: JSON.stringify({ x: lon, y: lat, spatialReference: { wkid: 4326 } }),
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    outSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: options.outFields ?? '*',
    returnGeometry: 'true',
    where: options.where ?? '1=1',
    f: 'geojson',
  });
  if (options.meters) {
    params.set('distance', String(options.meters));
    params.set('units', 'esriSRUnit_Meter');
  }
  if (options.simplify) params.set('maxAllowableOffset', String(options.simplify));
  const body = await arcgisFetch<{ features?: GeoFeature<P>[]; error?: { message: string } }>(service, `${ARCGIS_BASE}/${service}/FeatureServer/0/query?${params}`, signal);
  return body.features ?? [];
}

/** Attribute query (no location), e.g. zoning documents by address. */
export async function arcgisWhere<A>(service: string, where: string, signal?: AbortSignal, max = 200): Promise<ArcFeature<A>[]> {
  const params = new URLSearchParams({
    where,
    outFields: '*',
    returnGeometry: 'false',
    resultRecordCount: String(max),
    f: 'json',
  });
  const body = await arcgisFetch<{ features?: ArcFeature<A>[]; error?: { message: string } }>(service, `${ARCGIS_BASE}/${service}/FeatureServer/0/query?${params}`, signal);
  return body.features ?? [];
}
