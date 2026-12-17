/**
 * "Near me": look up the property where the user is standing. Location permission is asked for only
 * when the button is tapped (never at launch, never in the background), one position is read, and it
 * goes to the City's parcel lookup, the same request as tapping the map. Nothing is stored. If usage
 * analytics is on, the screen logs the result with the position rounded to about 1 km (coarseLocation).
 */
import * as Location from 'expo-location';

import { propertyAt, type PropertyRef } from '@/api/search';

type Position = { lat: number; lon: number };
/** `position` stays on the device; only coarseLocation() of it may go to analytics. */
export type NearMeResult =
  | { kind: 'found'; property: PropertyRef; position: Position }
  | { kind: 'none'; position: Position } // no property within 60 m
  | { kind: 'outside'; position: Position } // not in Philadelphia
  | { kind: 'denied'; canAskAgain: boolean }
  | { kind: 'unavailable' }; // location services off, or no fix in time

/** A generous box around the city: the parcel lookup decides what's really inside. */
const BOUNDS = { south: 39.86, north: 40.14, west: -75.29, east: -74.95 };
export const inPhiladelphia = (lat: number, lon: number) =>
  lat >= BOUNDS.south && lat <= BOUNDS.north && lon >= BOUNDS.west && lon <= BOUNDS.east;

export type NearMeDeps = {
  requestPermission: () => Promise<{ granted: boolean; canAskAgain: boolean }>;
  getPosition: () => Promise<Position | null>;
  lookup: (lat: number, lon: number) => Promise<PropertyRef | null>;
};

const FIX_TIMEOUT_MS = 15_000;

async function currentPosition(): Promise<Position | null> {
  const fix = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).then((l) => l.coords);
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), FIX_TIMEOUT_MS));
  // No fresh fix in time (indoors): a position from the last minute is still useful.
  const coords =
    (await Promise.race([fix, timeout]).catch(() => null)) ??
    (await Location.getLastKnownPositionAsync({ maxAge: 60_000 }).catch(() => null))?.coords;
  return coords ? { lat: coords.latitude, lon: coords.longitude } : null;
}

export const defaultDeps: NearMeDeps = {
  requestPermission: () => Location.requestForegroundPermissionsAsync(),
  getPosition: currentPosition,
  lookup: (lat, lon) => propertyAt(lat, lon),
};

/** Ask (if needed), locate once, and find the nearest property. Throws only if the lookup fails. */
export async function findPropertyNearMe(deps: NearMeDeps = defaultDeps): Promise<NearMeResult> {
  const perm = await deps.requestPermission();
  if (!perm.granted) return { kind: 'denied', canAskAgain: perm.canAskAgain };
  const pos = await deps.getPosition().catch(() => null);
  if (!pos) return { kind: 'unavailable' };
  if (!inPhiladelphia(pos.lat, pos.lon)) return { kind: 'outside', position: pos };
  const property = await deps.lookup(pos.lat, pos.lon);
  return property ? { kind: 'found', property, position: pos } : { kind: 'none', position: pos };
}
