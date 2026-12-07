// How the house sits on the map. House space (contract.ts): +x east, -z north, +y up, one unit UNIT_M metres, the bench
// top at y = 0 and the hall's floor 3.5 units below it. The map (land/geo.ts): metres, x east, y north, z above sea
// level, the workshop's floor at the origin at 2120 m. The house point (9, -3.5, 12) stands on the map's origin: the
// middle of the hall's floor on the shelf, as the canyon study placed building α (its views.ts), so the shelf's level
// pad (map x -10..10, y -5..5 m and the cable's station west of it) is under the building.

import { UNIT_M, type V3 } from '../contract.ts';
import { WORKSHOP_Z, type P3 } from './land/geo.ts';

export const HOUSE_ORIGIN: V3 = [9, -3.5, 12];

export function houseToMap(p: V3): P3 {
  return { x: (p[0] - HOUSE_ORIGIN[0]) * UNIT_M, y: -(p[2] - HOUSE_ORIGIN[2]) * UNIT_M, z: WORKSHOP_Z + (p[1] - HOUSE_ORIGIN[1]) * UNIT_M };
}

export function mapToHouse(q: P3): V3 {
  return [HOUSE_ORIGIN[0] + q.x / UNIT_M, HOUSE_ORIGIN[1] + (q.z - WORKSHOP_Z) / UNIT_M, HOUSE_ORIGIN[2] - q.y / UNIT_M];
}

const RAD = Math.PI / 180;

/** A bearing (degrees clockwise from north) and an elevation (degrees) as a unit vector in house space. */
export function houseDir(az: number, el: number): V3 {
  return [Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), -Math.cos(az * RAD) * Math.cos(el * RAD)];
}

/** A house-space direction as a bearing and an elevation (degrees). */
export function bearingOf(d: V3): { az: number; el: number } {
  let az = Math.atan2(d[0], -d[2]) / RAD;
  if (az < 0) az += 360;
  return { az, el: Math.atan2(d[1], Math.hypot(d[0], d[2])) / RAD };
}
