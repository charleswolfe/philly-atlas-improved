/**
 * The only location analytics ever receives: a position rounded to 2 decimal places (about 1 km;
 * a neighborhood, not a house). Used for the "near me" button only, so we can see where in the city
 * people use it and whether it finds a property there. Never send coordinates any other way.
 */
export function coarseLocation(pos: { lat: number; lon: number }): { approx_lat: number; approx_lon: number } {
  const round = (v: number) => Math.round(v * 100) / 100;
  return { approx_lat: round(pos.lat), approx_lon: round(pos.lon) };
}
