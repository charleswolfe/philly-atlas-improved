/**
 * Citywide recent property activity from City open data (Carto, no key).
 * Recorded documents reach open data a few weeks after recording, so these
 * feeds list the newest records available rather than a fixed date range.
 * Buyer and seller names are left out of the feed; they are on each
 * property's Deeds tab.
 */
import { cartoQuery } from './carto';

export type DeedRecord = {
  document_id: string;
  document_type: string;
  recording_date: string | null;
  street_address: string | null;
  unit_num: string | null;
  zip_code: string | null;
  total_consideration: number | null;
  /** One deed can cover several properties; the price is for all of them. */
  property_count: number | null;
  opa_account_num: string | null;
  lat: number | null;
  lon: number | null;
};

export type AssessmentUpdate = {
  parcel_number: string;
  location: string | null;
  unit: string | null;
  market_value: number | null;
  assessment_date: string | null;
  category_code_description: string | null;
  lat: number | null;
  lon: number | null;
};

/** Newest recorded deeds (sales and other transfers). */
export function recentDeeds(signal?: AbortSignal, limit = 150): Promise<DeedRecord[]> {
  return cartoQuery<DeedRecord>(
    `SELECT document_id, document_type, recording_date, street_address, unit_num, zip_code, total_consideration, property_count,
            opa_account_num, ST_Y(the_geom) AS lat, ST_X(the_geom) AS lon
     FROM rtt_summary
     WHERE document_type ILIKE '%DEED%' AND recording_date IS NOT NULL
       AND (opa_account_num IS NOT NULL OR street_address IS NOT NULL)
     ORDER BY recording_date DESC LIMIT ${Math.floor(limit)}`,
    signal,
  );
}

/** Properties whose assessment record was updated most recently. */
export function recentAssessmentUpdates(signal?: AbortSignal, limit = 150): Promise<AssessmentUpdate[]> {
  return cartoQuery<AssessmentUpdate>(
    `SELECT parcel_number, location, unit, market_value, assessment_date, category_code_description,
            ST_Y(the_geom) AS lat, ST_X(the_geom) AS lon
     FROM opa_properties_public
     WHERE assessment_date IS NOT NULL
     ORDER BY assessment_date DESC LIMIT ${Math.floor(limit)}`,
    signal,
  );
}
