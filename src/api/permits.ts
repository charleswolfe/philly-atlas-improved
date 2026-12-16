import { cartoQuery, sqlString } from './carto';
import { ZONING_PERMIT_TYPES } from './topics';

export type ZoningPermit = {
  permitnumber: string;
  permitissuedate: string | null;
  status: string | null;
  address: string | null;
  opa_account_num: string | null;
  approvedscopeofwork: string | null;
  typeofwork: string | null;
  permitdescription: string | null;
  commercialorresidential: string | null;
  applicanttype: string | null;
  contractorname: string | null;
  numberofunits: string | null;
  zip: string | null;
  permittype: string | null;
  unit_num: string | null;
  permitcompleteddate: string | null;
  council_district: string | null;
  usecategories: string | null;
  occupancytype: string | null;
  numberofstories: string | null;
  typeofstructure: string | null;
  certificateofoccupancyrequired: string | null;
  certificateofoccupancydate: string | null;
  certificateofoccupancylink: string | null;
  denialdate: string | null;
  denialdocumentlink: string | null;
  lat: number | null;
  lon: number | null;
};

const FIELDS = `permitnumber, permitissuedate, status, address, opa_account_num, approvedscopeofwork, typeofwork,
  permitdescription, commercialorresidential, applicanttype, contractorname, numberofunits, zip,
  permittype, unit_num, permitcompleteddate, council_district, usecategories, occupancytype, numberofstories,
  typeofstructure, certificateofoccupancyrequired, certificateofoccupancydate, certificateofoccupancylink,
  denialdate, denialdocumentlink,
  ST_Y(the_geom) AS lat, ST_X(the_geom) AS lon`;

/** Newest zoning permits citywide. The open dataset lists issued permits (not applications still in review). */
export function recentZoningPermits(days: number, signal?: AbortSignal, limit = 150): Promise<ZoningPermit[]> {
  return cartoQuery<ZoningPermit>(
    `SELECT ${FIELDS} FROM permits
     WHERE permittype IN (${ZONING_PERMIT_TYPES}) AND permitissuedate > now() - interval '${Math.floor(days)} days'
     ORDER BY permitissuedate DESC LIMIT ${limit}`,
    signal,
  );
}

export async function getPermit(permitNumber: string, signal?: AbortSignal): Promise<ZoningPermit | null> {
  const rows = await cartoQuery<ZoningPermit>(
    `SELECT ${FIELDS} FROM permits WHERE permitnumber = ${sqlString(permitNumber)} LIMIT 1`,
    signal,
  );
  return rows[0] ?? null;
}
