// The land, made once round one eye: the map, the survey of it all the way round, the laying-in and the strokes, the
// town's windows, the cable. Plain data out (typed arrays a worker can hand over without copying); nothing of it
// knows the hour or the weather. Runs in a worker (bake.worker.ts) so the page never waits on it.

import { makeCanyon } from './canyon.ts';
import type { P3 } from './geo.ts';
import { paintFall } from './fall.ts';
import { BandMarks, landStrokes, layIn, ledgePines, river, town, trees } from './paint.ts';
import { rng } from './noise.ts';
import { BANDS, panoOf, survey, type Pano } from './survey.ts';

export interface LandBake {
  pano: Pano;
  eye: P3;
  lakeLevel: number;
  L0: Uint8Array;
  L1: Uint8Array;
  L2: Uint8Array;
  /** MARK_FLOATS floats a mark, far to near */
  marks: Float32Array;
  /** per column: the skyline's elevation (degrees) */
  skyline: Float32Array;
  /** five floats a light the land does not hide: x, y, z (map m), the darkness it comes on at, its size */
  lights: Float32Array;
  /** the cable, CABLE_SAMPLES points, three floats each (map m); and whether each sample is seen from the eye */
  cable: Float32Array;
  cableSeen: Uint8Array;
  /** where the fall's spray hangs (fall.ts SPRAYS × SPRAY_FLOATS: map x, y, z, radius in metres) */
  spray: Float32Array;
  /** the falling water's pieces (fall.ts FALL_SEGS × FALL_FLOATS) */
  fall: Float32Array;
  ms: { map: number; survey: number; layIn: number; marks: number };
  counts: { marks: number; trees: number; lights: number };
}

export const CABLE_SAMPLES = 160;

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : 0);

/** The land round an eye at `ppd` pixels a degree. `coarse` is the first picture: the map on wider grids, no single
 *  trees (the forests' tone carries them), everything else as the full one, so the full one replaces it without a
 *  jump. */
export function bakeLand(eye: P3, ppd: number, seed = 7, coarse = false): LandBake {
  const t0 = now();
  const world = makeCanyon('a', coarse);
  const t1 = now();
  const pano = panoOf(ppd);
  const s = survey(world, eye, pano);
  const t2 = now();
  const field = layIn(s);
  const t3 = now();
  const MB = new BandMarks(pano.w, BANDS);
  const r = rng(seed * 7 + 3);
  landStrokes(s, field, MB, r);
  ledgePines(s, field, MB, r);
  river(s, MB, r);
  const { spray, veil: fall } = paintFall(s, MB, r);
  // the town's clearing: no tree is painted over the houses
  const tc = s.see({ ...world.town.centre, z: world.town.centre.z + 4 });
  const clear = Math.atan2(260, tc.d) * (180 / Math.PI) * ppd;
  const near = (x: number, y: number): boolean => {
    let dx = Math.abs(x - tc.x);
    if (dx > pano.w / 2) dx = pano.w - dx;
    return dx < clear && Math.abs(y - tc.y) < clear * 0.35;
  };
  const nTrees = coarse ? 0 : trees(s, MB, rng(seed * 31 + 5), near);
  const lightsRaw = town(s, MB, rng(seed + 7));
  const marks = MB.data();
  const t4 = now();

  // the lights the land does not hide
  const lights: number[] = [];
  for (let i = 0; i < lightsRaw.length; i += 5) {
    const q = { x: lightsRaw[i]!, y: lightsRaw[i + 1]!, z: lightsRaw[i + 2]! };
    if (s.see(q, 2).vis) lights.push(q.x, q.y, q.z, lightsRaw[i + 3]!, lightsRaw[i + 4]!);
  }
  const cable = new Float32Array(CABLE_SAMPLES * 3);
  const cableSeen = new Uint8Array(CABLE_SAMPLES);
  for (let i = 0; i < CABLE_SAMPLES; i++) {
    const q = world.cable(i / (CABLE_SAMPLES - 1));
    cable[i * 3] = q.x;
    cable[i * 3 + 1] = q.y;
    cable[i * 3 + 2] = q.z;
    cableSeen[i] = s.see(q, 0.6).vis ? 1 : 0;
  }
  return {
    pano,
    eye,
    lakeLevel: world.lakeLevel,
    L0: field.L0,
    L1: field.L1,
    L2: field.L2,
    marks,
    skyline: s.skyline,
    lights: new Float32Array(lights),
    cable,
    cableSeen,
    spray,
    fall,
    ms: { map: t1 - t0, survey: t2 - t1, layIn: t3 - t2, marks: t4 - t3 },
    counts: { marks: marks.length / 20, trees: nTrees, lights: lights.length / 5 },
  };
}
