import { haversineM } from './geo';

// The walking estimate, the same as the web app's (apps/web/lib/walk.ts), so the hours rule
// asks about the arrival time the user is shown. walk.spec.ts checks both against the same
// vectors: change the two together.

type LatLng = { lat: number; lng: number };

/** Manhattan's avenues run this many degrees east of true north. */
export const GRID_ROTATION_DEG = 29;
/** Outside Manhattan's grid, streets are not on a known angle: straight line times this. */
export const OFF_GRID_FACTOR = 1.3;
/** An easy walking pace, about 4.8 km/h. To be tuned, with CROSSING_ALLOWANCE_S, from Apple Maps comparisons. */
export const WALK_M_PER_MIN = 80;

/**
 * Waiting to cross. The estimate adds this many seconds for each street or avenue crossed on
 * Manhattan's grid. Zero until it is tuned from comparisons with Apple Maps, so the estimate is
 * the walking pace alone for now.
 */
export const CROSSING_ALLOWANCE_S = 0;
/** Typical distance between cross streets, and between avenues, in metres: for counting crossings. */
export const STREET_SPACING_M = 80;
export const AVENUE_SPACING_M = 250;

const EARTH_RADIUS_M = 6_371_008.8;
const RAD = Math.PI / 180;

// A rough outline of Manhattan island, [lat, lng].
const MANHATTAN: readonly (readonly [number, number])[] = [
  [40.7005, -74.0170],
  [40.7050, -74.0200],
  [40.7120, -74.0195],
  [40.7200, -74.0175],
  [40.7350, -74.0120],
  [40.7500, -74.0060],
  [40.7700, -73.9960],
  [40.7900, -73.9850],
  [40.8100, -73.9690],
  [40.8400, -73.9490],
  [40.8700, -73.9330],
  [40.8780, -73.9230],
  [40.8730, -73.9130],
  [40.8500, -73.9270],
  [40.8200, -73.9340],
  [40.8000, -73.9330],
  [40.7900, -73.9450],
  [40.7700, -73.9520],
  [40.7500, -73.9660],
  [40.7300, -73.9730],
  [40.7150, -73.9760],
  [40.7080, -73.9790],
  [40.7030, -73.9930],
  [40.7010, -74.0050],
];

function inManhattan(p: LatLng): boolean {
  let inside = false;
  for (let i = 0, j = MANHATTAN.length - 1; i < MANHATTAN.length; j = i++) {
    const [latI, lngI] = MANHATTAN[i];
    const [latJ, lngJ] = MANHATTAN[j];
    if (latI > p.lat !== latJ > p.lat && p.lng < ((lngJ - lngI) * (p.lat - latI)) / (latJ - latI) + lngI) inside = !inside;
  }
  return inside;
}

export interface Walk {
  distanceM: number;
  minutes: number;
}

/** Estimated walking distance and whole minutes (never less than one) from one point to another. */
export function estimateWalk(a: LatLng, b: LatLng): Walk {
  let distance = haversineM(a.lat, a.lng, b.lat, b.lng) * OFF_GRID_FACTOR;
  let crossed = 0;
  if (inManhattan(a) && inManhattan(b)) {
    const dy = (b.lat - a.lat) * RAD * EARTH_RADIUS_M;
    const dx = (b.lng - a.lng) * RAD * EARTH_RADIUS_M * Math.cos(((a.lat + b.lat) / 2) * RAD);
    const t = GRID_ROTATION_DEG * RAD;
    const alongStreets = Math.abs(dx * Math.cos(t) - dy * Math.sin(t));
    const alongAvenues = Math.abs(dx * Math.sin(t) + dy * Math.cos(t));
    distance = alongStreets + alongAvenues;
    crossed = Math.floor(alongStreets / AVENUE_SPACING_M) + Math.floor(alongAvenues / STREET_SPACING_M);
  }
  const distanceM = Math.round(distance);
  const minutes = Math.max(1, Math.round(distanceM / WALK_M_PER_MIN + (crossed * CROSSING_ALLOWANCE_S) / 60));
  return { distanceM, minutes };
}
