/**
 * City of Philadelphia Carto SQL API (public, no key).
 * https://phl.carto.com/api/v2/sql?q=...
 */
import { cartoDataset, reportDataSourceFailure } from '@/analytics/telemetry';

const CARTO_URL = 'https://phl.carto.com/api/v2/sql';

export type CartoResponse<T> = { rows: T[]; total_rows: number };

export async function cartoQuery<T>(sql: string, signal?: AbortSignal): Promise<T[]> {
  let res: Response;
  try {
    res = await fetch(`${CARTO_URL}?q=${encodeURIComponent(sql)}`, { signal });
  } catch (e) {
    if (!signal?.aborted) reportDataSourceFailure('carto', cartoDataset(sql), null, 'network');
    throw e;
  }
  if (!res.ok) {
    reportDataSourceFailure('carto', cartoDataset(sql), res.status);
    throw new Error(`Carto ${res.status}`);
  }
  const body = (await res.json()) as CartoResponse<T>;
  return body.rows;
}

/** Escape a string literal for Carto SQL. */
export function sqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}
