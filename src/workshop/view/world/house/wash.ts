/**
 * The northern lights' wash (WD1c): a faint light of their colour on the floors where their sky comes in, painted like
 * the lamps' pools (it adds to what is under it and writes no depth), so it costs no light, no shadow and no pass.
 *
 * They are a broad, soft light of the sky's upper half centred on where they stand (`SkyState.aurora.dir`: overhead
 * when they are strong, leaning north-east and lower as they weaken), so it does not ask whether that one direction
 * passes through a glass. Under the skylight it is most when they stand high (the glass faces up), falling as the
 * glass's square falls: on the daybed if it lands there, else on the loft's boards. Before the walls' tall glass (the
 * lounge's east and south, the hall's gable and its north-east window) it is sky light on the floor near the glass, a
 * little more of it, and a little further into the room, the more they lean toward that glass.
 *
 * It follows their strength and adds no movement of its own: no easing, nothing in time; the sky already lets their
 * strength change by no more than a tenth of its range a second, and where they stand turns a degree or two a second at
 * most, which moves the patches as slowly. Absent, null or 0 (dusk, day, cloud, rain, storm, fog, snow): every patch is
 * hidden and the house is as it was without them. Fades with the house's share (none in the bench's view).
 */
import { Group, type Mesh, type MeshBasicMaterial } from 'three';
import type { SkyState, V3 } from '../contract.ts';
import { lightPoolMesh } from '../kit/house-light.ts';
import { lightPoolMaterial } from '../materials/house.ts';
import { BAY, FB, F, HALL, LOFT, LOFT_X, OPENINGS, PITCH, SKYLIGHT, roofY } from './layout.ts';
import type { HouseBuild } from './index.ts';

/** How bright the wash is with the lights at full: under the skylight with them straight over it, and before a wall's
 *  glass (`base` of it whatever their lean, the rest as they lean toward the glass). */
export const WASH = { sky: 0.3, wall: 0.12, base: 0.5 } as const;

/** Below this a patch is hidden. */
const HIDE = 0.0015;

interface Patch {
  mesh: Mesh;
  material: MeshBasicMaterial;
}

function patch(group: Group, radius: number, seed: number, name: string): Patch {
  const material = lightPoolMaterial();
  const mesh = lightPoolMesh(material, radius, seed);
  mesh.name = `house-wash:${name}`;
  mesh.visible = false;
  group.add(mesh);
  return { mesh, material };
}

/** A wall's glass the wash comes in by: its outward normal, the floor before it, where along it the pool lies and how
 *  long, how far in its middle lies with no lean and with all of it, and how deep it is. */
interface WallGlass {
  name: string;
  normal: V3;
  floor: number;
  /** the glass's line (x for an east wall, z for a north or south one), and the middle and half-length along it */
  line: number;
  along: number;
  half: number;
  /** how far in from the glass the pool's middle lies, leaning not at all and wholly toward the glass */
  inNear: number;
  inFar: number;
  depth: number;
  /** its share of the wall's gain (the high gable's light is spread widest and kept faintest) */
  gain: number;
}

const opening = (id: string) => OPENINGS.find((o) => o.id === id)!;

export const WALL_GLASS: readonly WallGlass[] = (() => {
  const e = opening('bay-east'), s = opening('bay-south'), ne = opening('north-east');
  return [
    // the lounge's east glass: down to the floor, so its light lies close in
    { name: 'bay-east', normal: [1, 0, 0], floor: FB, line: BAY.x1, along: (e.a0 + e.a1) / 2, half: (e.a1 - e.a0) / 2 + 1, inNear: 3.6, inFar: 7, depth: 5, gain: 1 },
    { name: 'bay-south', normal: [0, 0, 1], floor: FB, line: BAY.z1, along: (s.a0 + s.a1) / 2, half: (s.a1 - s.a0) / 2 + 1, inNear: 3.2, inFar: 6, depth: 4.2, gain: 0.8 },
    // the gable's glass is high over the bay's roof: its sky falls on the hall's floor well in from the east wall
    { name: 'east-gable', normal: [1, 0, 0], floor: F, line: HALL.x1, along: (BAY.z0 + BAY.z1) / 2, half: (BAY.z1 - BAY.z0) / 2 + 8, inNear: 10, inFar: 15, depth: 9, gain: 0.6 },
    { name: 'north-east', normal: [0, 0, -1], floor: F, line: HALL.z0, along: (ne.a0 + ne.a1) / 2, half: (ne.a1 - ne.a0) / 2, inNear: 4, inFar: 8, depth: 4.5, gain: 0.8 },
  ];
})();

export interface Wash {
  object: Group;
  update(sky: SkyState, share: number): void;
}

export function auroraWash(build: Pick<HouseBuild, 'things'>): Wash {
  const object = new Group();
  object.name = 'house-wash';
  const walls = WALL_GLASS.map((g, i) => ({ g, p: patch(object, 1, 61 + i, g.name) }));
  const sky = patch(object, 1, 67, 'skylight');

  // the skylight: its corners, its middle, the slope's outward normal (it is in the south slope: up and south)
  const corners: V3[] = [];
  for (const x of [SKYLIGHT.x0, SKYLIGHT.x1]) for (const z of [SKYLIGHT.z0, SKYLIGHT.z1]) corners.push([x, roofY(z), z]);
  const mid: V3 = [(SKYLIGHT.x0 + SKYLIGHT.x1) / 2, roofY((SKYLIGHT.z0 + SKYLIGHT.z1) / 2), (SKYLIGHT.z0 + SKYLIGHT.z1) / 2];
  const pitch = (PITCH * Math.PI) / 180;
  const up: V3 = [0, Math.cos(pitch), Math.sin(pitch)];
  // the daybed under it: its top (the mattress) and its footprint, turned with it
  const bed = build.things.find((t) => t.placement.id === 'daybed');
  const bedTop = bed ? bed.placement.at[1] + bed.thing.size[1] * 0.6 + 0.04 : 0;
  const turned = bed ? Math.abs(Math.sin((bed.placement.yaw * Math.PI) / 180)) > 0.7 : false;
  const half = bed ? (turned ? [bed.thing.size[2] / 2, bed.thing.size[0] / 2] : [bed.thing.size[0] / 2, bed.thing.size[2] / 2]) : [0, 0];
  const onBed = (x: number, z: number): boolean => !!bed && Math.abs(x - bed.placement.at[0]) < half[0]! && Math.abs(z - bed.placement.at[2]) < half[1]!;

  const hideAll = (): void => {
    for (const w of walls) w.p.mesh.visible = false;
    sky.mesh.visible = false;
  };

  return {
    object,
    update(state, share) {
      const a = state.aurora;
      const strength = a ? Math.min(1, Math.max(0, a.strength)) * Math.min(1, Math.max(0, share)) : 0;
      if (!a || !(strength > 0)) {
        hideAll();
        return;
      }
      const d = a.dir;
      const c = a.colour;

      // before the walls' glass
      for (const { g, p } of walls) {
        const lean = Math.max(0, d[0] * g.normal[0] + d[1] * g.normal[1] + d[2] * g.normal[2]);
        const k = strength * WASH.wall * g.gain * (WASH.base + (1 - WASH.base) * lean);
        if (k < HIDE) {
          p.mesh.visible = false;
          continue;
        }
        const inward = g.inNear + (g.inFar - g.inNear) * lean;
        // (never reaching back past the glass onto the sill or out of the house)
        const deep = Math.min(g.depth, inward - 0.4);
        // (east walls: the line is x and the pool runs along z; north and south: the line is z, along x)
        const east = g.normal[0] !== 0;
        const sign = east ? g.normal[0] : g.normal[2];
        const across = g.line - sign * inward;
        const y = g.floor + 0.25;
        if (east) {
          p.mesh.position.set(across, y, g.along);
          p.mesh.scale.set(deep, 1, g.half);
        } else {
          p.mesh.position.set(g.along, y, across);
          p.mesh.scale.set(g.half, 1, deep);
        }
        p.material.color.fromArray(c).multiplyScalar(k);
        p.mesh.visible = true;
      }

      // under the skylight: the glass's square falling along their light, as much as the glass faces them
      const facing = Math.max(0, d[0] * up[0] + d[1] * up[1] + d[2] * up[2]);
      const k = strength * WASH.sky * facing;
      // (their light falls from where they stand; never flatter than straight down leaning a little, so a low field
      // never throws the patch off the loft)
      const len = Math.hypot(d[0], Math.max(d[1], 0.6), d[2]);
      const fall: V3 = [d[0] / len, Math.max(d[1], 0.6) / len, d[2] / len];
      const land = (p: V3, y: number): [number, number] => {
        const t = (p[1] - y) / fall[1];
        return [p[0] - fall[0] * t, p[2] - fall[2] * t];
      };
      let y = bedTop;
      let [cx, cz] = land(mid, y);
      if (!onBed(cx, cz)) {
        y = LOFT + 0.05;
        [cx, cz] = land(mid, y);
      }
      if (k < HIDE || cx > LOFT_X - 0.6 || cx < HALL.x0 + 0.3 || cz < HALL.z0 + 0.3 || cz > HALL.z1 - 0.3) {
        sky.mesh.visible = false;
        return;
      }
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const q of corners) {
        const [x, z] = land(q, y);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
      }
      sky.mesh.position.set(cx, y, cz);
      sky.mesh.scale.set(Math.max(0.5, (x1 - x0) * 0.62), 1, Math.max(0.5, (z1 - z0) * 0.62));
      sky.material.color.fromArray(c).multiplyScalar(k);
      sky.mesh.visible = true;
    },
  };
}
