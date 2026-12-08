/**
 * The northern lights' wash (WD1c): a faint light of their colour on the floors where their sky comes in, painted like
 * the lamps' pools (it adds to what is under it and writes no depth), so it costs no light, no shadow and no pass.
 *
 * They are a broad, soft light of the sky's upper half centred on where they stand (`SkyState.aurora.dir`: overhead
 * when they are strong, leaning north-east and lower as they weaken), so it does not ask whether that one direction
 * passes through a glass. Under the skylight it is most when they stand high (the glass faces up), in one place, the
 * glass's square straight below it (where it moved with their direction it popped on by the south wall at a fifth of
 * their strength, slid five metres across the loft as they rose, and jumped from the boards under the bed onto the
 * mattress): on the daybed's top within the bed's own footprint, and on the loft's boards beside the bed toward the
 * room, never under it (seen low, the boards under the bed showed green through its open frame). It is a touch of cool
 * green, its colour a quarter of the way toward the night sky's own (at twice this, in theirs, the loft read mint; a
 * third of the way toward a clear night's blue comes out all but aqua, its blue nine tenths of its green). Before the
 * walls' tall glass (the lounge's east and south, the hall's gable and its north-east window) it is sky light on the
 * floor near the glass, a little more of it, and a little further into the room, the more they lean toward that glass
 * (a metre at most, at the degree or two a second the sky turns them; the hall's two faint and close to their glass).
 *
 * It follows their strength and adds no movement of its own: no easing, nothing in time; the sky already lets their
 * strength change by no more than a tenth of its range a second. Under reduced motion nothing of it moves at all (the
 * walls' pools keep the place they have with no lean); it only fades. Absent, null or 0 (dusk, day, cloud, rain, storm,
 * fog, snow): every patch is hidden and the house is as it was without them. Fades with the house's share (none in the
 * bench's view).
 */
import { Group, type Mesh, type MeshBasicMaterial } from 'three';
import type { SkyState, V3 } from '../contract.ts';
import { lightPoolMesh } from '../kit/house-light.ts';
import { lightPoolMaterial } from '../materials/house.ts';
import { BAY, FB, F, HALL, LOFT, LOFT_X, OPENINGS, PITCH, SKYLIGHT } from './layout.ts';
import type { HouseBuild } from './index.ts';

/** How bright the wash is with the lights at full: under the skylight with them straight over it, and before a wall's
 *  glass (`base` of it whatever their lean, the rest as they lean toward the glass); how far the skylight's colour goes
 *  from theirs toward the night sky's own (`SkyState.ambient.sky`), `cool`; and the share of the skylight's on the
 *  boards beside the bed, `beside` (a broad faint spill: as bright as the bed's top, it read as a blob on the floor). */
export const WASH = { sky: 0.15, wall: 0.12, base: 0.5, cool: 0.25, beside: 0.5 } as const;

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
    // the gable's glass is high over the bay's roof: its sky falls on the hall's floor in from the east wall. The hall's
    // two are kept faint and near their glass (the coordinator's stills, 2026-12-07: at 0.6 and 0.8, reaching ten to
    // fifteen in, the middle of the hall read teal-green)
    { name: 'east-gable', normal: [1, 0, 0], floor: F, line: HALL.x1, along: (BAY.z0 + BAY.z1) / 2, half: (BAY.z1 - BAY.z0) / 2 + 4, inNear: 7, inFar: 10, depth: 6, gain: 0.36 },
    { name: 'north-east', normal: [0, 0, -1], floor: F, line: HALL.z0, along: (ne.a0 + ne.a1) / 2, half: (ne.a1 - ne.a0) / 2, inNear: 3, inFar: 5.5, depth: 3.5, gain: 0.48 },
  ];
})();

export interface Wash {
  object: Group;
  update(sky: SkyState, share: number): void;
}

export function auroraWash(build: Pick<HouseBuild, 'things'>, o: { reducedMotion: boolean } = { reducedMotion: false }): Wash {
  const object = new Group();
  object.name = 'house-wash';
  const walls = WALL_GLASS.map((g, i) => ({ g, p: patch(object, 1, 61 + i, g.name) }));
  const sky = patch(object, 1, 67, 'skylight');
  const onTop = patch(object, 1, 68, 'skylight-bed');

  // the skylight: its middle and the slope's outward normal (it is in the south slope: up and south)
  const mid = [(SKYLIGHT.x0 + SKYLIGHT.x1) / 2, (SKYLIGHT.z0 + SKYLIGHT.z1) / 2] as const;
  const pitch = (PITCH * Math.PI) / 180;
  const up: V3 = [0, Math.cos(pitch), Math.sin(pitch)];
  // the daybed under it: its top (the mattress) and its footprint, turned with it
  const bed = build.things.find((t) => t.placement.id === 'daybed');
  const bedTop = bed ? bed.placement.at[1] + bed.thing.size[1] * 0.6 + 0.04 : 0;
  const turned = bed ? Math.abs(Math.sin((bed.placement.yaw * Math.PI) / 180)) > 0.7 : false;
  const half = bed ? (turned ? [bed.thing.size[2] / 2, bed.thing.size[0] / 2] : [bed.thing.size[0] / 2, bed.thing.size[2] / 2]) : [0, 0];
  // its place, the glass's square straight below it: on the bed's top where the square and the bed's footprint meet,
  // inside the bed's edges (the pool's rim wavers out to 1.08 of its radius), and on the loft's boards beside the bed
  // on the side toward the room (the loft's open edge), from a little off the bed's side to near that edge, as long as
  // the bed and fainter than its top, so none lies under the bed. With no bed under it, the boards' patch is the whole
  // square, its edge soft.
  const top = bed
    ? {
        x0: Math.max(SKYLIGHT.x0, bed.placement.at[0] - half[0]!),
        x1: Math.min(SKYLIGHT.x1, bed.placement.at[0] + half[0]!),
        z0: Math.max(SKYLIGHT.z0, bed.placement.at[2] - half[1]!),
        z1: Math.min(SKYLIGHT.z1, bed.placement.at[2] + half[1]!),
      }
    : null;
  const bedLit = !!top && top.x1 - top.x0 > 0.5 && top.z1 - top.z0 > 0.5;
  // (the loft lies west of its open edge, so the room's side of the bed is its east side)
  const side = bed ? bed.placement.at[0] + half[0]! + 0.15 : 0;
  const reach = LOFT_X - 0.5;
  const beside = bedLit && reach - side > 0.8;
  if (top && bedLit) {
    onTop.mesh.position.set((top.x0 + top.x1) / 2, bedTop, (top.z0 + top.z1) / 2);
    onTop.mesh.scale.set(((top.x1 - top.x0) / 2) * 0.9, 1, ((top.z1 - top.z0) / 2) * 0.9);
  }
  if (bed && bedLit) {
    sky.mesh.position.set((side + reach) / 2, LOFT + 0.05, bed.placement.at[2]);
    sky.mesh.scale.set((reach - side) / 2 / 1.08, 1, half[1]!);
  } else {
    sky.mesh.position.set(mid[0], LOFT + 0.05, mid[1]);
    sky.mesh.scale.set((SKYLIGHT.x1 - SKYLIGHT.x0) * 0.62, 1, (SKYLIGHT.z1 - SKYLIGHT.z0) * 0.62);
  }
  // (the skylight's colour this frame, kept in place)
  const tint: [number, number, number] = [0, 0, 0];

  const hideAll = (): void => {
    for (const w of walls) w.p.mesh.visible = false;
    sky.mesh.visible = false;
    onTop.mesh.visible = false;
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
        const inward = g.inNear + (g.inFar - g.inNear) * (o.reducedMotion ? 0 : lean);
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

      // under the skylight: as much as the glass faces them, their colour a share of the way toward the night sky's
      // own (its hue at their brightness)
      const k = strength * WASH.sky * Math.max(0, d[0] * up[0] + d[1] * up[1] + d[2] * up[2]);
      const n = state.ambient.sky, nm = Math.max(n[0], n[1], n[2]), cm = Math.max(c[0], c[1], c[2]);
      const cool = nm > 1e-6 ? WASH.cool : 0;
      for (let i = 0; i < 3; i++) tint[i] = c[i]! * (1 - cool) + (nm > 1e-6 ? (n[i]! / nm) * cm * cool : 0);
      onTop.material.color.fromArray(tint).multiplyScalar(k);
      onTop.mesh.visible = bedLit && k >= HIDE;
      const kb = bedLit ? k * WASH.beside : k;
      sky.material.color.fromArray(tint).multiplyScalar(kb);
      sky.mesh.visible = (!bedLit || beside) && kb >= HIDE;
    },
  };
}
