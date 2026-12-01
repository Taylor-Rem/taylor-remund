/**
 * Plan L2 (the development page's `?work=1` only; nothing of it ships): THE WORKSTATION, drawn as the wheel (study W4,
 * design b, chosen by the owner on 2026-11-30), on W3's workings, at the simulation's numbers (sim/scenes/bench.ts
 * `WORKSTATION`). The same machine for every crate: it carries nothing that belongs to one project; a crate's fixture
 * (fixture.ts) comes out of the crate onto its bare bed.
 *
 * A slant-bed lathe whose chuck faces up and is an iris. World space (the piece's origin is the bench's). Left to right:
 *
 *  - the HEADSTOCK, a tall cast cabinet. Its top is the CHUCK: a turned collar with a brass IRIS (`blade-0..7`) over a
 *    deep WELL. A docked crate rides the LIFT (`lift`) down into it. Round the collar, the RING GEAR (`ring-gear`) drives
 *    the CHANGE GEARS (`gear-1`, `gear-2`) that turn the LEAD SCREW. Its face carries the COUNTER, the RUN LAMP
 *    (`run-lit`, `run-unlit`) and EJECT (`eject`). Its right wall has the PORT the fixture's trays come out of.
 *  - THE WHEEL (`flywheel`): one great spoked wheel behind the headstock, on a stub axle from a cast bracket bolted to
 *    the headstock's back. (W4 stood it taller and larger on a pedestal of its own on the bench: there it hid the
 *    switchboard's jacks from the opening view, and its pedestal stood in Revert's track to its park, which runs behind
 *    the machine at z -1.8 with a body 1.34 high. Here its rim clears 1.42 above the bench and its top stays under the
 *    jacks on the screen; see `WHEEL`.)
 *  - the BED: two ground WAYS on cast legs, tilted toward the visitor. Over its back, the LEAD SCREW (`screw`) and the RAIL
 *    things wait on in their order; the FUNNEL over the screw's head. Under its front, the TROUGH.
 *  - the CARRIAGE (`carriage`, slides along X): shoes on both ways, two cheek rods down the slope, a crossbar with a
 *    pointer down at the tray it stands over, the APRON at the front with the HANDWHEEL (`handwheel`: choose) and the
 *    LEVER (`lever`: run).
 *  - the TAILSTOCK: its quill toward the headstock, the trough running into its foot.
 *
 * Every colour a palette token; every mesh from the kit. No words: blank tape and pips (the names are the owner's).
 */
import { Matrix4, Vector3 } from 'three';
import type { KitOptions, KitPart, Piece } from '../../types.ts';
import { chain, part, piece, place, T } from '../../compose.ts';
import { extrude, lathe, taperBox } from '../../solids.ts';
import { profile } from '../../profile.ts';
import { bevelBox, ridgedBand, stud } from '../../cheap.ts';
import { pilotLamp, louvre } from '../../details.ts';
import { transform } from '../../deform.ts';
import { setFinish } from '../../space.ts';
import { sweep, sections } from '../../sweep.ts';
import { rng } from '../../rng.ts';
import { DEG, boltAt, counter, rivetAt, rodG, blankTape, type V3 } from './common.ts';
import { ballLever, drum, funnel, gearG, handwheel, pullHandle, rod, Y_TO_X, Y_TO_Z } from './bits.ts';

/** The headstock (world): its body's extent and its top. */
// (plan L3, H5: 0.25 lower and 0.1 narrower each way than L2's -1.52..-0.18 x -1.2..0.2, top 1.62; the simulation's `WORKSTATION.headstock`)
export const HS = { x0: -1.47, x1: -0.23, z0: -1.14, z1: 0.14, y0: 0.07, top: 1.37 } as const;
/** The well: middle (x, z) and radius; its floor. */
/** (L3: the floor raised so a docked large crate, 0.8 tall, stands with its top third proud of the collar: `WORKSTATION.well`) */
export const WELL = { x: -0.85, z: -0.5, r: 0.575, floor: 0.878 } as const;
/** The chuck: the collar's outer radius and top; the iris (pivot radius, blade length; angles open / clamped on each crate size / shut). */
export const CHUCK = { out: 0.61, top: HS.top + 0.05, pivotR: 0.59, blade: 0.48, open: 70 * DEG, clampL: 44 * DEG, clampM: 31 * DEG, clampS: 22 * DEG, shut: 8 * DEG, gearR: 0.63 } as const;
/** The lift's plate: up (a crate set in the chuck stands with its foot at the collar's top) and down (sunk to the floor). */
export const LIFT = { up: CHUCK.top + 0.005, down: WELL.floor + 0.012 } as const;

/** The bed: the two ways' top lines (y, z), the slant, and the slope's length from the upper way to the lower. */
const UP: readonly [number, number] = [1.18, -0.8];
const LOW: readonly [number, number] = [0.88, -0.28];
export const BED = {
  x0: HS.x1,
  x1: 1.92,
  up: UP,
  low: LOW,
  tilt: Math.atan2(UP[0] - LOW[0], LOW[1] - UP[1]),
  len: Math.hypot(UP[0] - LOW[0], LOW[1] - UP[1]),
  /** A way's width (down the slope) and depth. */
  wayW: 0.075,
  wayD: 0.065,
  /** The legs under the bed (x of each). */
  legs: [0.06, 1.0] as const,
} as const;
/** The tray every fixture is made of (the crate's, not the machine's; here because the ways set it): its width along X, the pitch of the detents, its span down the slope (s from `s0` to `s1`), its board's thickness, the fold line. */
export const TRAY = { w: 0.3, pitch: 0.33, s0: -0.03, s1: 0.63, t: 0.022, fold: 0.3 } as const;
/** The rail: the brass shelf in front of the screw (y of its top, z of its front and back); the screw (y, z, r). */
export const RAIL = { y: 1.27, z0: -0.93, z1: -0.83, x0: -0.14, x1: 1.86 } as const;
export const SCREW = { y: 1.33, z: -0.98, r: 0.045, x0: -0.2, x1: 1.9 } as const;
/** The tailstock's body (world). */
export const TAIL = { x0: 1.94, x1: 2.38, z0: -1.04, z1: -0.16, top: 1.38 } as const;
/**
 * THE WHEEL: its middle and radius, and where its bracket's foot is bolted to the headstock's back. Plan L3, H5 (the
 * owner: "the wheel which could also be smaller ... it covers up the switchboard a bit"): radius 0.5 (L2: 0.76; W4:
 * 1.06), its middle at 1.93 (L2: 2.18) and 0.17 behind the headstock's back, so its rim's foot stands at 1.43, over Revert
 * (1.34 high) on its track behind the machine, and its top at 2.43 stays under the switchboard's desk top from the
 * opening view (at the camera's 33 degrees a point at z -1.31 hides the board at its own height less 1.94).
 */
export const WHEEL = { c: [-0.85, 1.93, -1.31] as const, r: 0.5, bracketFoot: 1.1 } as const;
/** (W3's face flywheel, left out by the wheel: its place still sets the maker's plate and an oil cup on the face.) */
export const FLY = { x: -1.12, y: 0.98, r: 0.3, z: 0.2 } as const;
export const MOTOR = { x: -1.12, y: 0.3 } as const;
/** The carriage's apron (y extent, z of its back face) and where the handwheel and the lever sit on it (x from its middle). */
export const APRON = { y0: 0.5, y1: 0.8, z: -0.1, wheelDX: -0.05, leverDX: 0.13 } as const;
/** The trough: its floor at the headstock end and at the tailstock, its z (back and front). */
export const TROUGH = { yA: 0.79, yB: 0.73, z0: -0.25, z1: -0.14 } as const;
/** The port: where the trays leave the headstock (its x; the slant opening's s extent and its height off the face). */
export const PORT = { x: HS.x1, s0: -0.09, s1: 0.69, h: 0.2 } as const;
/** The throat in the well: where the twisting ways end over the sunk crate's mouth (x; the two rails' (y, z) there). */
export const THROAT = { x: WELL.x + 0.12, up: [0.93, -0.8] as const, low: [0.93, -0.2] as const } as const;

/** The bed face's frame: x along the bed, y out of the face, z (s) down the slope (0 at the upper way's top line). */
export const bedFrame = (): Matrix4 => chain(T(0, BED.up[0], BED.up[1]), new Matrix4().makeRotationX(BED.tilt));
/** A point on the bed's face (world). */
export function onBed(x: number, s: number, out = 0): V3 {
  return new Vector3(x, out, s).applyMatrix4(bedFrame()).toArray() as V3;
}

export function workstation(o: KitOptions = {}): Piece {
  // (W4's design b: W3's workings, its face's drive and its ticket frame left out; the wheel behind instead)
  const sh = { headstock: true, face: true, funnel: true, gears: true, tailstock: true } as const;
  const seed = o.seed ?? 21;
  const detail = o.detail ?? 'high';
  const R = rng(seed * 31 + 7);
  const b = piece('workstation-w4', { detail, seed });
  const add = (...ps: KitPart[]): void => void b.add(...ps);
  const F = bedFrame();
  const inF = (p: KitPart, m: Matrix4 = new Matrix4()): KitPart => ({ ...p, geometry: transform(p.geometry, chain(F, m)) });
  const bolt = (p: V3, n: V3, af = 0.03): void => void b.small(() => boltAt(p, n, af, R.int(0, 999)));

  // ================================================================================================================
  // the BASE: one cast plate under the whole machine, a moulded edge, bolted down
  // ================================================================================================================
  {
    const outline: Array<[number, number]> = [
      [HS.x0 - 0.03, HS.z1 + 0.03],
      [HS.x1 + 0.08, HS.z1 + 0.03],
      [HS.x1 + 0.26, -0.02],
      [TAIL.x1 + 0.03, -0.02],
      [TAIL.x1 + 0.03, HS.z0 - 0.01],
      [HS.x0 - 0.03, HS.z0 - 0.01],
    ];
    add(part('steel', extrude(outline, 0.07, { axis: 'y', radius: [0.05, 0.08, 0.12, 0.05, 0.05, 0.05], bevel: 0.02, detail }), 'teal-panel', { seed, shade: 0.8, jitter: 0.03 }));
    for (const [x, z] of [[HS.x0 + 0.05, HS.z1 - 0.01], [HS.x0 + 0.05, HS.z0 + 0.06], [TAIL.x1 - 0.04, -0.07], [TAIL.x1 - 0.04, HS.z0 + 0.06], [0.55, -0.07], [0.55, HS.z0 + 0.06]] as const) bolt([x, 0.07, z], [0, 1, 0], 0.04);
    // the bedplate under the gap: a shallow cast pan between the legs (what falls through the gap lands here)
    add(part('steel', bevelBox({ min: [HS.x1, 0.07, -0.98], max: [TAIL.x0, 0.13, -0.08], c: 0.012, wear: 0.9 }), 'teal-deep', { seed: seed + 2, shade: 1.35 }));
    add(setFinish(part('brass', bevelBox({ min: [HS.x1 + 0.02, 0.13, -0.1], max: [TAIL.x0 - 0.02, 0.145, -0.085], c: 0.004 }), 'brass', { seed: seed + 3, shade: 0.8 }), 0.35));
  }

  // ================================================================================================================
  // the HEADSTOCK: a tall casting bored through for the well, a foot band, a cornice; the port in its right wall
  // ================================================================================================================
  if (sh.headstock) {
    const plan: Array<[number, number]> = [[HS.x0, HS.z0], [HS.x1, HS.z0], [HS.x1, HS.z1], [HS.x0, HS.z1]];
    const bore: Array<[number, number]> = Array.from({ length: 48 }, (_, i) => [WELL.x + Math.cos((i / 48) * Math.PI * 2) * (WELL.r + 0.005), WELL.z + Math.sin((i / 48) * Math.PI * 2) * (WELL.r + 0.005)] as [number, number]);
    // the casting, in two lifts: a plinth (slightly larger) and the body over it
    add(part('steel', transform(extrude(plan.map(([x, z]) => [x + (x < -0.85 ? -0.025 : 0.025), z + (z < -0.5 ? -0.02 : 0.02)] as [number, number]), 0.32, { axis: 'y', radius: 0.07, bevel: 0.025, holes: [bore], holeRadius: 0, detail, segs: 2 }), T(0, HS.y0, 0)), 'teal-panel', { seed: seed + 30, jitter: 0.04, shade: 0.92 }));
    add(part('steel', transform(extrude(plan, HS.top - HS.y0 - 0.32, { axis: 'y', radius: 0.09, bevel: 0.04, bevelBase: 0, holes: [bore], holeRadius: 0, detail, segs: 3 }), T(0, HS.y0 + 0.32, 0)), 'teal-panel', { seed: seed + 31, jitter: 0.04, shade: 1.05 }));
    // the brass band where the body meets the plinth, bolted
    add(setFinish(part('brass', bevelBox({ min: [HS.x0 - 0.014, HS.y0 + 0.3, HS.z0 - 0.014], max: [HS.x1 + 0.014, HS.y0 + 0.345, HS.z1 + 0.014], c: 0.008 }), 'brass', { seed: seed + 32, shade: 0.85 }), 0.35));
    for (let i = 0; i < 6; i++) bolt([HS.x0 + 0.08 + (i * (HS.x1 - HS.x0 - 0.16)) / 5, HS.y0 + 0.322, HS.z1 + 0.014], [0, 0, 1], 0.026);
    // the cornice under the chuck: a heavier lip round the top, stepped
    const wide: Array<[number, number]> = [[HS.x0 - 0.03, HS.z0 - 0.03], [HS.x1 + 0.03, HS.z0 - 0.03], [HS.x1 + 0.03, HS.z1 + 0.03], [HS.x0 - 0.03, HS.z1 + 0.03]];
    add(part('steel', transform(extrude(wide, 0.05, { axis: 'y', radius: 0.1, bevel: 0.018, holes: [bore], holeRadius: 0, detail, segs: 2 }), T(0, HS.top - 0.07, 0)), 'teal-light', { seed: seed + 33, shade: 0.72 }));
    // the raised panel on the face's right part (the counter, the run lamp, EJECT), riveted
    add(part('steel', bevelBox({ min: [-0.78, 0.6, HS.z1 - 0.01], max: [HS.x1 - 0.07, HS.top - 0.14, HS.z1 + 0.016], c: 0.012, omit: ['nz'] }), 'teal-panel', { seed: seed + 34, shade: 0.88 }));
    for (const [x, y] of [[-0.75, 0.63], [HS.x1 - 0.1, 0.63], [-0.75, HS.top - 0.17], [HS.x1 - 0.1, HS.top - 0.17]] as const) b.small(() => [rivetAt([x, y, HS.z1 + 0.016], [0, 0, 1], 0.011, seed + 35)]);
    // ribs down the left end and the back (the casting's stiffeners)
    for (const z of [-0.95, -0.05]) add(part('steel', bevelBox({ min: [HS.x0 - 0.04, HS.y0 + 0.34, z - 0.035], max: [HS.x0 + 0.01, HS.top - 0.1, z + 0.035], c: 0.014, omit: ['px'] }), 'teal-panel', { seed: seed + 36, shade: 0.95 }));
    for (const x of [HS.x0 + 0.25, HS.x1 - 0.25]) add(part('steel', bevelBox({ min: [x - 0.035, HS.y0 + 0.34, HS.z0 - 0.04], max: [x + 0.035, HS.top - 0.1, HS.z0 + 0.01], c: 0.014, omit: ['pz'] }), 'teal-panel', { seed: seed + 37, shade: 0.95 }));
    // louvres on the plinth's front (the motor's air)
    add(...place(louvre({ w: 0.3, h: 0.12, count: 5, depth: 0.01, seed: seed + 38, detail }), T(-0.45, 0.22, HS.z1 + 0.02)));
    // (round two) the second scale: a stepped capital under the cornice; a pilaster rib between the drive and the panel;
    // a blank brass maker's plate over the flywheel; a bolted access door in the left end; oil cups
    {
      const cap: Array<[number, number]> = [[HS.x0 - 0.016, HS.z0 - 0.016], [HS.x1 + 0.016, HS.z0 - 0.016], [HS.x1 + 0.016, HS.z1 + 0.016], [HS.x0 - 0.016, HS.z1 + 0.016]];
      add(part('steel', transform(extrude(cap, 0.05, { axis: 'y', radius: 0.095, bevel: 0.02, holes: [bore], holeRadius: 0, detail, segs: 2 }), T(0, HS.top - 0.15, 0)), 'teal-panel', { seed: seed + 39, shade: 0.9 }));
      add(part('steel', bevelBox({ min: [-0.845, HS.y0 + 0.35, HS.z1 - 0.01], max: [-0.795, HS.top - 0.16, HS.z1 + 0.03], c: 0.014, omit: ['nz'] }), 'teal-panel', { seed: seed + 140, shade: 1.0 }));
      add(setFinish(part('brass', bevelBox({ min: [-1.33, HS.top - 0.29, HS.z1 - 0.002], max: [-0.92, HS.top - 0.19, HS.z1 + 0.012], c: 0.006, wear: 0.8 }), 'brass', { seed: seed + 141, warm: 0.04 }), 0.55));
      for (const [x, y] of [[-1.31, HS.top - 0.27], [-0.94, HS.top - 0.27], [-1.31, HS.top - 0.21], [-0.94, HS.top - 0.21]] as const) b.small(() => [rivetAt([x, y, HS.z1 + 0.012], [0, 0, 1], 0.008, seed + 142)]);
      // the door on the left end: a plate proud of the casting, bolts round it, two hinge knuckles, a brass knob
      const dx = HS.x0 - 0.012;
      add(part('steel', bevelBox({ min: [dx, 0.5, -0.82], max: [HS.x0 + 0.01, 1.28, -0.18], c: 0.016, omit: ['px'] }), 'teal-panel', { seed: seed + 143, shade: 0.9 }));
      for (let i = 0; i < 5; i++) for (const zz of [-0.8, -0.2]) bolt([dx, 0.54 + i * 0.175, zz], [-1, 0, 0], 0.024);
      for (const yy of [0.62, 1.16]) add(setFinish(part('brass', transform(drum(0.016, -0.05, 0.05, 0.004, 10), T(dx - 0.012, yy, -0.83)), 'brass', { seed: seed + 144 }), 0.5));
      add(setFinish(part('brass', transform(drum(0.03, 0, 0.035, 0.008, 14), chain(T(dx, 0.9, -0.28), new Matrix4().makeRotationZ(Math.PI / 2))), 'brass', { seed: seed + 145 }), 0.6));
      const oil = (x: number, y: number, z: number, k: number): void => void b.small(() => [setFinish(part('brass', transform(lathe(profile(0, 0).to(0.02, 0, { sharp: true }).to(0.02, 0.028).to(0.03, 0.046, { fillet: 0.006, segs: 1 }).to(0.024, 0.056).to(0, 0.058), { segs: 10, support: false }), T(x, y, z)), 'brass', { seed: seed + 146 + k }), 0.6)]);
      oil(HS.x1 - 0.1, HS.top, HS.z1 - 0.08, 0);
      oil(FLY.x, FLY.y + 0.1, HS.z1 + 0.03, 1);
      oil(HS.x0 + 0.1, HS.top, HS.z0 + 0.08, 2);
    }
  }

  // ---- the port in the right wall: a brass-framed slant opening, dark inside, where the ways go in ----
  if (sh.headstock) {
    const s0 = PORT.s0, s1 = PORT.s1, h = PORT.h;
    // the dark of the opening (a plate a hair outside the wall)
    const dark = extrude([[-s0, -0.06], [-s1, -0.06], [-s1, h], [-s0, h]].map(([z, y]) => [z, y] as [number, number]), 0.01, { radius: 0.01, bevel: 0.003, detail: 'low' });
    add(inF(part('steel', transform(dark, chain(T(PORT.x + 0.004, 0, 0), new Matrix4().makeRotationY(Math.PI / 2))), 'teal-deep', { seed: seed + 40, shade: 0.35 })));
    // its brass frame: four bars round it, standing proud
    const bar = (a: V3, c: V3, r = 0.016): void => add(setFinish(part('brass', rodG(a, c, r, 8), 'brass', { seed: seed + 41, warm: 0.03 }), 0.45));
    const P = (s: number, y: number): V3 => { const w = onBed(0, s, y); return [PORT.x + 0.018, w[1], w[2]]; };
    bar(P(s0, -0.07), P(s1, -0.07));
    bar(P(s0, h + 0.01), P(s1, h + 0.01));
    bar(P(s0, -0.07), P(s0, h + 0.01));
    bar(P(s1, -0.07), P(s1, h + 0.01));
    for (const [s, y] of [[s0, -0.07], [s1, -0.07], [s0, h + 0.01], [s1, h + 0.01]] as const) b.small(() => [rivetAt(P(s, y), [1, 0, 0], 0.02, seed + 42)]);
  }

  // ---- the chuck: a turned collar, its brass lip, the dark well, the iris, the ring gear, the lift ----
  {
    const C = CHUCK;
    const at = (x: number, y: number, z: number): V3 => [WELL.x + x, y, WELL.z + z];
    const collar = lathe(
      profile(WELL.r, HS.top - 0.03)
        .to(C.out - 0.03, HS.top - 0.03, { sharp: true })
        .to(C.out - 0.03, C.top - 0.03, { fillet: 0.01 })
        .to(C.out, C.top - 0.015, { fillet: 0.01 })
        .to(C.out - 0.015, C.top, { fillet: 0.008 })
        .to(WELL.r + 0.012, C.top, { fillet: 0.006 })
        .to(WELL.r, C.top - 0.012)
        .close(),
      { segs: 56, detail },
    );
    add(part('steel', transform(collar, T(WELL.x, 0, WELL.z)), 'teal-light', { seed: seed + 50, shade: 0.78, jitter: 0.03 }));
    add(setFinish(part('brass', transform(lathe(profile(WELL.r - 0.004, C.top - 0.004).to(WELL.r + 0.05, C.top - 0.004, { sharp: true }).to(WELL.r + 0.05, C.top + 0.004, { fillet: 0.003 }).to(WELL.r - 0.004, C.top + 0.004).close(), { segs: 48, support: false }), T(WELL.x, 0, WELL.z)), 'brass', { seed: seed + 51, warm: 0.03 }), 0.45));
    // the well's bore: dark, down to the floor
    add(part('steel', transform(lathe(profile(WELL.r, C.top - 0.01).to(WELL.r, WELL.floor, { sharp: true }).to(0, WELL.floor), { segs: 40, support: false, caps: false }), T(WELL.x, 0, WELL.z)), 'teal-deep', { seed: seed + 52, shade: 0.55 }));
    // the iris: eight brass blades on brass pivots, nodes turning about their own Y
    const L = C.blade;
    const pts: Array<[number, number]> = [];
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const wdt = 0.075 * (1 - 0.55 * t) + 0.012;
      pts.push([L * t, -0.06 * Math.sin(Math.PI * t) + wdt / 2]);
    }
    for (let i = n; i >= 0; i--) {
      const t = i / n;
      const wdt = 0.075 * (1 - 0.55 * t) + 0.012;
      pts.push([L * t, -0.06 * Math.sin(Math.PI * t) - wdt / 2]);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 11 * DEG;
      const p = at(Math.cos(a) * C.pivotR, C.top + 0.004 + i * 0.0016, Math.sin(a) * C.pivotR);
      const nb = b.node(`blade-${i}`, chain(T(p[0], p[1], p[2]), new Matrix4().makeRotationY(Math.PI - a)));
      nb.add(setFinish(part('brass', extrude(pts, 0.008, { axis: 'y', radius: 0.006, bevel: 0.002, segs: 1, detail: 'low' }), 'brass', { seed: seed + 60 + i, jitter: 0.05, warm: 0.03 }), 0.4));
      add(part('brass', transform(stud(0.017, 0.015, 8), T(p[0], C.top, p[2])), 'brass', { seed: seed + 70 + i }));
    }
    // the ring gear round the collar
    const rg = b.node('ring-gear', T(WELL.x, C.top - 0.055, WELL.z));
    rg.add(setFinish(part('brass', gearG(C.gearR, 76, 0.026, 0.038, C.gearR - 0.045), 'brass', { seed: seed + 80, warm: 0.02, shade: 0.9 }), 0.45));
    // the lift in the well: a steel plate, four brass corner shoes that centre any crate (a crate's corners stand in them)
    const lift = b.node('lift', T(WELL.x, LIFT.up, WELL.z));
    lift.add(part('steel', lathe(profile(0, -0.03).to(WELL.r - 0.02, -0.03, { sharp: true }).to(WELL.r - 0.02, 0, { fillet: 0.006 }).to(0, 0), { segs: 40, support: false }), 'teal-panel', { seed: seed + 81, shade: 0.7 }));
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      const g = bevelBox({ min: [-0.012, 0, -0.06], max: [0.012, 0.05, 0.06], c: 0.005 });
      lift.add(part('brass', transform(g, chain(T(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5), new Matrix4().makeRotationY(-a))), 'brass', { seed: seed + 82 + k }));
    }
    // the throat: the ways go on into the headstock and twist down from the bed's slant at the port to level over the
    // sunk crate's mouth (a folded tray drawn out of the crate rides up them and leaves through the port at the slant)
    const [x0, x1] = [THROAT.x, PORT.x];
    for (const [a, c] of [[THROAT.up, onBed(x1, 0, 0)], [THROAT.low, onBed(x1, BED.len, 0)]] as const) {
      add(setFinish(part('metal', rodG([x0, a[0], a[1]], [x1 + 0.02, c[1] - 0.02, c[2]], 0.022, 8), 'steel', { seed: seed + 86, shade: 1.05 }), 0.6));
    }
  }

  // ---- the change gears on the headstock's back right corner, the bevel down to the screw ----
  const G1: V3 = [WELL.x + Math.cos(-33 * DEG) * (CHUCK.gearR + 0.13 - 0.004), CHUCK.top - 0.055, WELL.z + Math.sin(-33 * DEG) * (CHUCK.gearR + 0.13 - 0.004)];
  const G2: V3 = [G1[0] + 0.11, G1[1], G1[2] - 0.17];
  if (sh.gears) {
    const plate: Array<[number, number]> = [[G1[0] - 0.14, G1[2] + 0.1], [G2[0] + 0.1, G2[2] + 0.16], [G2[0] + 0.1, G2[2] - 0.08], [G1[0] - 0.16, G2[2] - 0.08]];
    add(part('steel', transform(extrude(plate, 0.03, { axis: 'y', radius: 0.04, bevel: 0.008, detail: 'low' }), T(0, G1[1] - 0.035, 0)), 'teal-panel', { seed: seed + 91, shade: 0.95 }));
    const g1 = b.node('gear-1', T(...G1));
    g1.add(setFinish(part('brass', gearG(0.13, 22, 0.024, 0.034, 0.02), 'brass', { seed: seed + 92, warm: 0.03 }), 0.5));
    g1.add(part('steel', drum(0.035, -0.01, 0.05, 0.008, 12), 'teal-light', { seed: seed + 93 }));
    const g2 = b.node('gear-2', T(...G2));
    g2.add(setFinish(part('brass', gearG(0.085, 14, 0.024, 0.034, 0.015), 'brass', { seed: seed + 94, warm: 0.03 }), 0.5));
    g2.add(part('steel', drum(0.028, -0.01, 0.05, 0.008, 12), 'teal-light', { seed: seed + 95 }));
    // the shaft down from gear 2 to a bevel pinion on the screw's head, in a cast column
    add(part('metal', rod([G2[0], G1[1] - 0.04, G2[2]], [G2[0], SCREW.y + 0.04, G2[2]], 0.016, 8), 'steel', { seed: seed + 96 }));
    add(part('steel', bevelBox({ min: [G2[0] - 0.05, SCREW.y - 0.06, G2[2] - 0.05], max: [G2[0] + 0.05, SCREW.y + 0.08, G2[2] + 0.05], c: 0.014 }), 'teal-panel', { seed: seed + 97, shade: 1.05 }));
  }

  // ---- the face's controls: the counter, the run lamp, EJECT ----
  if (sh.headstock && sh.face) {
    const fz = HS.z1 + 0.016;
    add(...counter(0.24, 0.1, seed + 130).map((p) => ({ ...p, geometry: transform(p.geometry, T(-0.5, HS.top - 0.32, fz + 0.07)) })));
    add({ ...blankTape(0.22, 0.04, 'ink', seed + 131), geometry: transform(blankTape(0.22, 0.04, 'ink', seed + 131).geometry, T(-0.5, HS.top - 0.22, fz)) });
    // the run lamp: one, a big one, beside the counter
    const L = pilotLamp({ r: 0.04, seed: seed + 132 });
    const m = chain(T(-0.29, HS.top - 0.32, fz), Y_TO_Z);
    add(...place(L.fixed, m));
    b.node('run-lit', m).add(L.lit);
    b.node('run-unlit', m).add(L.unlit);
    // EJECT: a brass T-pull low on the panel, red tape over it (its word is the owner's)
    pullHandle(b, 'eject', { seed: seed + 133, span: 0.18, at: chain(T(-0.42, 0.84, fz), Y_TO_Z) });
    add({ ...blankTape(0.2, 0.04, 'cable-red', seed + 134), geometry: transform(blankTape(0.2, 0.04, 'cable-red', seed + 134).geometry, T(-0.42, 0.95, fz)) });
    b.small(() => [setFinish(part('brass', transform(lathe(profile(0, 0).to(0.022, 0, { sharp: true }).to(0.022, 0.03).to(0.032, 0.05, { fillet: 0.006, segs: 1 }).to(0.026, 0.06).to(0, 0.062), { segs: 10, support: false }), T(HS.x0 + 0.1, HS.top, HS.z1 - 0.08)), 'brass', { seed: seed + 135 }), 0.6)]);
  }

  // ================================================================================================================
  // the BED: two ground ways and the gap between them, on cast legs; the rail and the screw over its back; the trough
  // ================================================================================================================
  {
    const { x0, x1 } = BED;
    const W = BED.wayW, D = BED.wayD;
    // the ways: ground steel bars, their tops on the face, a dovetail's shadow line under each
    for (const s of [0, BED.len]) {
      add(inF(setFinish(part('metal', bevelBox({ min: [x0 - 0.02, -D, s - W / 2], max: [x1, 0, s + W / 2], c: 0.008, wear: 1 }), 'steel', { seed: seed + 200, shade: 1.08 }), 0.6)));
      add(inF(part('steel', bevelBox({ min: [x0, -D - 0.05, s - W / 2 + 0.012], max: [x1, -D + 0.002, s + W / 2 - 0.012], c: 0.01 }), 'teal-panel', { seed: seed + 201, shade: 0.9 })));
    }
    // the detents: a brass pip in the upper way's back edge at each tray's place (the trays click into them)
    b.small(() => {
      const out: KitPart[] = [];
      for (let x = 0.13 + TRAY.pitch / 2; x < x1 - 0.1; x += TRAY.pitch) out.push(inF(setFinish(part('brass', transform(stud(0.011, 0.008, 6), T(x, 0, -W / 2 - 0.004)), 'brass', { seed: seed + 202 }), 0.5), new Matrix4().makeRotationX(-0.6)));
      return out;
    });
    // the rack under the lower way's front (the handwheel's pinion runs on it)
    const rackA = onBed(0, BED.len + W / 2 + 0.004, -D - 0.02);
    add(part('metal', bevelBox({ min: [x0 + 0.04, rackA[1] - 0.04, rackA[2] - 0.006], max: [x1 - 0.04, rackA[1], rackA[2] + 0.01], c: 0.003 }), 'steel', { seed: seed + 203, shade: 0.8 }));
    b.small(() => {
      const teeth: KitPart[] = [];
      for (let x = x0 + 0.06; x < x1 - 0.06; x += 0.03) teeth.push(part('metal', bevelBox({ min: [x - 0.007, rackA[1] - 0.038, rackA[2] + 0.01], max: [x + 0.007, rackA[1] - 0.002, rackA[2] + 0.018], c: 0.002, omit: ['nz'] }), 'steel', { seed: seed + 204, shade: 0.9 }));
      return teeth;
    });
    // the legs: cast webs under both ways, an arch through each (you see the bedplate through it)
    for (const lx of BED.legs) {
      const a = onBed(0, -W / 2 - 0.03, -D - 0.04), c = onBed(0, BED.len + W / 2 + 0.03, -D - 0.04);
      const outline: Array<[number, number]> = [[c[2] + 0.06, 0.07], [c[2] + 0.02, c[1]], [a[2], a[1]], [a[2] - 0.08, a[1] - 0.04], [a[2] - 0.12, 0.07]];
      const zm = (a[2] + c[2]) / 2;
      const arch: Array<[number, number]> = [];
      for (let i = 0; i <= 12; i++) { const t = Math.PI - (i / 12) * Math.PI; arch.push([zm + Math.cos(t) * 0.26, 0.2 + Math.sin(t) * 0.36]); }
      arch.push([zm + 0.26, 0.15], [zm - 0.26, 0.15]);
      const g = extrude(outline.map(([z, y]) => [-z, y] as [number, number]), 0.09, { radius: [0.03, 0.02, 0.02, 0.03, 0.03], bevel: 0.02, holes: [arch.map(([z, y]) => [-z, y] as [number, number]).reverse()], holeRadius: 0.02, detail, segs: 2 });
      add(part('steel', transform(g, chain(T(lx - 0.045, 0, 0), new Matrix4().makeRotationY(Math.PI / 2))), 'teal-panel', { seed: seed + 210, jitter: 0.04, shade: 1.02 }));
      for (const zz of [c[2] + 0.03, a[2] - 0.09]) bolt([lx, 0.07, zz], [0, 1, 0], 0.035);
    }
    // the trough under the front: a brass channel falling to the tailstock, on brackets
    {
      const L = TAIL.x0 - x0 + 0.02;
      const ch = extrude(([[0, 0], [TROUGH.z1 - TROUGH.z0, 0], [TROUGH.z1 - TROUGH.z0, 0.045], [TROUGH.z1 - TROUGH.z0 - 0.012, 0.045], [TROUGH.z1 - TROUGH.z0 - 0.012, 0.012], [0.012, 0.012], [0.012, 0.03], [0, 0.03]] as Array<[number, number]>).map(([z, y]) => [-z, y] as [number, number]), L, { radius: 0.003, bevel: 0.003, detail: 'low', segs: 1 });
      const fall = Math.atan2(TROUGH.yA - TROUGH.yB, L);
      add(setFinish(part('brass', transform(ch, chain(T(x0, TROUGH.yA, TROUGH.z0), new Matrix4().makeRotationZ(-fall), new Matrix4().makeRotationY(Math.PI / 2))), 'brass', { seed: seed + 220, warm: 0.03, shade: 0.9 }), 0.4));
      for (const x of [0.5, 1.45]) add(part('steel', bevelBox({ min: [x - 0.02, 0.5, TROUGH.z0 + 0.01], max: [x + 0.02, TROUGH.yA - ((x - x0) / L) * (TROUGH.yA - TROUGH.yB) - 0.004, TROUGH.z1 - 0.01], c: 0.006 }), 'teal-panel', { seed: seed + 221 }));
    }
    // the rail: a brass shelf in front of the screw (what goes in rides on it, in its order), a lip at its front
    add(setFinish(part('brass', bevelBox({ min: [RAIL.x0, RAIL.y - 0.02, RAIL.z0], max: [RAIL.x1, RAIL.y, RAIL.z1], c: 0.004 }), 'brass', { seed: seed + 230, shade: 0.9 }), 0.4));
    add(setFinish(part('brass', bevelBox({ min: [RAIL.x0, RAIL.y - 0.02, RAIL.z1 - 0.006], max: [RAIL.x1, RAIL.y + 0.012, RAIL.z1 + 0.004], c: 0.003 }), 'brass', { seed: seed + 231 }), 0.5));
    // the rail's brackets down to the upper way's back
    for (const x of [0.2, 0.95, 1.7]) add(part('steel', bevelBox({ min: [x - 0.025, BED.up[0] - 0.08, RAIL.z0 - 0.02], max: [x + 0.025, RAIL.y - 0.02, RAIL.z1 - 0.01], c: 0.008 }), 'teal-panel', { seed: seed + 232, shade: 1.05 }));
    // the lead screw (node `screw`, turns about X): a threaded steel rod, its bearings at both ends
    {
      const sc = b.node('screw', T(0, SCREW.y, SCREW.z));
      const L = SCREW.x1 - SCREW.x0;
      const p = profile(0, 0).to(SCREW.r * 0.7, 0, { sharp: true });
      const pitch = 0.04;
      for (let y = 0.01; y < L - 0.02; y += pitch) p.to(SCREW.r, y + pitch * 0.25, { sharp: true }).to(SCREW.r * 0.72, y + pitch * 0.5, { sharp: true });
      p.to(SCREW.r * 0.7, L, { sharp: true }).to(0, L);
      sc.add(setFinish(part('metal', transform(lathe(p, { segs: 10, support: false }), chain(T(SCREW.x0, 0, 0), Y_TO_X)), 'steel', { seed: seed + 240, shade: 1.0 }), 0.6));
      for (const x of [(SCREW.x0 + SCREW.x1) / 2]) add(part('steel', bevelBox({ min: [x - 0.03, RAIL.y - 0.04, SCREW.z - 0.07], max: [x + 0.03, SCREW.y + 0.03, SCREW.z + 0.02], c: 0.012 }), 'teal-panel', { seed: seed + 241, shade: 1.1 }));
      const gd = lathe(profile(SCREW.r + 0.025, 0).to(SCREW.r + 0.035, 0, { sharp: true }).to(SCREW.r + 0.035, L - 0.06, { sharp: true }).to(SCREW.r + 0.025, L - 0.06, { sharp: true }).close(), { from: Math.PI * 0.45, to: Math.PI * 1.25, segs: 10, support: false });
      add(setFinish(part('brass', transform(gd, chain(T(SCREW.x0 + 0.03, SCREW.y, SCREW.z), Y_TO_X)), 'brass', { seed: seed + 242, warm: 0.03 }), 0.35));
      for (let x = SCREW.x0 + 0.2; x < SCREW.x1 - 0.1; x += 0.45) b.small(() => [setFinish(part('brass', transform(drum(SCREW.r + 0.042, -0.012, 0.012, 0.004, 16), chain(T(x, SCREW.y, SCREW.z), Y_TO_X)), 'brass', { seed: seed + 243, shade: 0.8 }), 0.4)]);
    }
  }

  // ---- the funnel over the screw's head, on two stays from the headstock ----
  if (sh.funnel) {
    const fx = 0.02, fy = 1.5, fzz = (RAIL.z0 + RAIL.z1) / 2 - 0.02;
    add(...place(funnel({ mouth: 0.19, throat: 0.055, h: 0.3, seed: seed + 250, neck: 0.12 }), T(fx, fy, fzz)));
    for (const s of [-1, 1]) add(part('brass', rod([fx - 0.12, fy + 0.2, fzz + s * 0.08], [HS.x1 - 0.02, HS.top - 0.1, fzz + s * 0.15], 0.009, 6), 'brass', { seed: seed + 251 }));
    b.small(() => [part('brass', transform(drum(0.075, 0, 0.03, 0.008, 18), T(fx, fy - 0.03, fzz)), 'brass', { seed: seed + 252, shade: 0.75 })]);
    // its throat down to the rail
    add(part('steel', rodG([fx, fy - 0.12, fzz], [fx, RAIL.y + 0.04, fzz], 0.05, 12), 'teal-light', { seed: seed + 253, shade: 0.9 }));
  }

  // ================================================================================================================
  // the CARRIAGE: shoes on both ways, two cheek rods down the slope, the crossbar with the gate over the rail, the hook,
  // the apron with the handwheel (choose) and the lever (run)
  // ================================================================================================================
  {
    const c = b.node('carriage', T(0, 0, 0));
    const hw = TRAY.w / 2 + 0.03;
    const W = BED.wayW, D = BED.wayD;
    // the shoes: cast blocks riding each way's sides, at both cheeks
    for (const s of [-1, 1]) {
      for (const ss of [0, BED.len]) c.add(inF(part('steel', bevelBox({ min: [s * hw - 0.035, -D - 0.03, ss - W / 2 - 0.03], max: [s * hw + 0.035, 0.03, ss + W / 2 + 0.03], c: 0.012 }), 'teal-light', { seed: seed + 300, shade: 0.95 })));
      // the cheek rod: down the slope, standing off the face (frames the tray under it, hides nothing)
      const a = onBed(s * hw, -0.02, 0.1), z1 = onBed(s * hw, BED.len + 0.02, 0.1);
      c.add(part('steel', rodG(a, z1, 0.014, 8), 'teal-light', { seed: seed + 301, shade: 0.9 }));
      for (const ss of [-0.02, BED.len + 0.02]) { const p = onBed(s * hw, ss, 0); c.add(part('steel', rodG(p, onBed(s * hw, ss, 0.11), 0.016, 8), 'teal-light', { seed: seed + 302 })); }
    }
    // the crossbar over the upper way, up to the rail; the gate: a brass flap at the rail's front edge (things on the rail drop off here onto the tray under the carriage)
    const top = onBed(0, -0.02, 0.1);
    c.add(part('steel', bevelBox({ min: [-hw - 0.03, top[1] - 0.025, top[2] - 0.03], max: [hw + 0.03, top[1] + 0.03, top[2] + 0.03], c: 0.012 }), 'teal-light', { seed: seed + 303, shade: 0.9 }));
    c.add(part('steel', bevelBox({ min: [-0.07, top[1], RAIL.z1 - 0.02], max: [0.07, RAIL.y + 0.09, top[2] + 0.01], c: 0.012 }), 'teal-light', { seed: seed + 304, shade: 0.95 }));
    c.add(setFinish(part('brass', bevelBox({ min: [-0.06, RAIL.y + 0.005, RAIL.z0 + 0.02], max: [0.06, RAIL.y + 0.012, RAIL.z1 + 0.02], c: 0.003 }), 'brass', { seed: seed + 305, warm: 0.04 }), 0.5));
    c.add(setFinish(part('brass', transform(extrude([[-0.03, 0.05], [0.03, 0.05], [0, 0]], 0.014, { radius: 0.002, bevel: 0.002, detail: 'low' }), T(0, RAIL.y + 0.09, RAIL.z1 + 0.01)), 'brass', { seed: seed + 306 }), 0.4));
    // (L2) the pointer: a brass arrowhead on the crossbar's front, down the slope at the tray the carriage stands over
    c.add(inF(setFinish(part('brass', extrude([[-0.04, 0], [0.04, 0], [0, 0.075]], 0.014, { axis: 'y', radius: 0.004, bevel: 0.003, detail: 'low' }), 'brass', { seed: seed + 309, warm: 0.05 }), 0.6), T(0, 0.085, 0.012)));
    // the coupling hook: a brass hook under the left cheek's foot, the trays' eyes take it
    const hk = onBed(-hw - 0.01, BED.len * 0.5, 0.02);
    c.add(setFinish(part('brass', rodG([hk[0], hk[1], hk[2]], [hk[0] - 0.06, hk[1], hk[2]], 0.012, 8), 'brass', { seed: seed + 307 }), 0.5));
    c.add(setFinish(part('brass', rodG([hk[0] - 0.06, hk[1], hk[2]], [hk[0] - 0.06, hk[1] + 0.035, hk[2] + 0.01], 0.012, 8), 'brass', { seed: seed + 308 }), 0.5));
    // the apron: a cast plate hanging in front of the lower way and the trough
    const az = APRON.z;
    c.add(part('steel', transform(taperBox({ w: TRAY.w + 0.1, h: APRON.y1 - APRON.y0, d: 0.06, rPlan: 0.02, rTop: 0.01, rBottom: 0.03, topW: TRAY.w + 0.1, topD: 0.06, segs: 2, detail }), T(0, APRON.y0, az + 0.03)), 'teal-light', { seed: seed + 310, shade: 0.95 }));
    // the apron's hanger: from the lower way's shoes over the trough
    for (const s of [-1, 1]) c.add(part('steel', bevelBox({ min: [s * hw - 0.03, APRON.y1 - 0.03, TROUGH.z0 - 0.06], max: [s * hw + 0.03, 0.9, az + 0.02], c: 0.012 }), 'teal-light', { seed: seed + 311, shade: 0.88 }));
    c.add(setFinish(part('brass', bevelBox({ min: [-TRAY.w / 2 - 0.054, APRON.y1 - 0.02, az + 0.055], max: [TRAY.w / 2 + 0.054, APRON.y1, az + 0.066], c: 0.003, wear: 1 }), 'brass', { seed: seed + 312, shade: 0.85 }), 0.4));
    const wy = (APRON.y0 + APRON.y1) / 2 - 0.01;
    const wheel = c.node('handwheel', chain(T(APRON.wheelDX, wy, az + 0.12), Y_TO_Z));
    handwheel(wheel, { r: 0.12, seed: seed + 320, spokes: 3, t: 0.016, handle: false });
    c.add(part('brass', transform(drum(0.03, 0, 0.06, 0.006, 12), chain(T(APRON.wheelDX, wy, az + 0.06), Y_TO_Z)), 'brass', { seed: seed + 321 }));
    const lx = APRON.leverDX, ly = APRON.y0 + 0.07;
    c.add(setFinish(part('brass', transform(lathe(profile(0.17, 0).to(0.2, 0, { sharp: true }).to(0.2, 0.01, { fillet: 0.003, segs: 1 }).to(0.17, 0.01).close(), { from: Math.PI * 0.32, to: Math.PI * 0.68, segs: 8, support: false }), chain(T(lx, ly, az + 0.07), new Matrix4().makeRotationX(-Math.PI / 2))), 'brass', { seed: seed + 330 }), 0.4));
    ballLever(c, 'lever', { len: 0.23, seed: seed + 331, ball: 0.04, at: T(lx, ly, az + 0.08), boss: 0.035 });
  }

  // ================================================================================================================
  // the TAILSTOCK: a casting on its plinth, its quill and dead centre toward the headstock, its handwheel, the trough's
  // mouth in its foot, the tube's flange on its top
  // ================================================================================================================
  if (sh.tailstock) {
    add(part('steel', transform(taperBox({ w: TAIL.x1 - TAIL.x0 + 0.06, h: 0.3, d: TAIL.z1 - TAIL.z0 + 0.06, rPlan: 0.05, rTop: 0.01, rBottom: 0.035, topW: TAIL.x1 - TAIL.x0 + 0.02, topD: TAIL.z1 - TAIL.z0 + 0.02, segs: 2, detail }), T((TAIL.x0 + TAIL.x1) / 2, 0.07, (TAIL.z0 + TAIL.z1) / 2)), 'teal-panel', { seed: seed + 400, shade: 0.92 }));
    const outline: Array<[number, number]> = [[TAIL.x0, 0.36], [TAIL.x1, 0.36], [TAIL.x1 - 0.03, TAIL.top], [TAIL.x0 + 0.08, TAIL.top + 0.02]];
    add(part('steel', transform(extrude(outline, TAIL.z1 - TAIL.z0, { radius: [0.02, 0.02, 0.1, 0.1], bevel: 0.03, detail, segs: 3 }), T(0, 0, TAIL.z0)), 'teal-panel', { seed: seed + 401, shade: 1.04, jitter: 0.04 }));
    add(setFinish(part('brass', bevelBox({ min: [TAIL.x0 - 0.014, 0.35, TAIL.z0 - 0.014], max: [TAIL.x1 + 0.014, 0.39, TAIL.z1 + 0.014], c: 0.008 }), 'brass', { seed: seed + 402, shade: 0.85 }), 0.35));
    const qy = 1.12, qz = -0.62;
    add(part('steel', transform(drum(0.09, 0, 0.05, 0.012, 18), chain(T(TAIL.x0, qy, qz), new Matrix4().makeRotationZ(Math.PI / 2))), 'teal-panel', { seed: seed + 403, shade: 1.1 }));
    add(setFinish(part('metal', rod([TAIL.x0 - 0.02, qy, qz], [TAIL.x0 - 0.16, qy, qz], 0.045, 14), 'steel', { seed: seed + 404 }), 0.6));
    add(setFinish(part('metal', transform(lathe(profile(0, 0).to(0.032, 0, { sharp: true }).to(0, 0.08), { segs: 12, support: false }), chain(T(TAIL.x0 - 0.16, qy, qz), new Matrix4().makeRotationZ(Math.PI / 2))), 'steel', { seed: seed + 405 }), 0.8));
    add(part('metal', rod([TAIL.x0 + 0.14, TAIL.top, -0.34], [TAIL.x0 + 0.14, TAIL.top + 0.1, -0.24], 0.012, 6), 'steel', { seed: seed + 406 }));
    add(part('rubber', transform(drum(0.022, 0, 0.05, 0.01, 10), chain(T(TAIL.x0 + 0.14, TAIL.top + 0.1, -0.24), new Matrix4().makeRotationX(0.8))), 'ink', { seed: seed + 407 }));
    const tw = b.node('tail-wheel', chain(T(TAIL.x1 + 0.012, qy, qz), Y_TO_X));
    handwheel(tw, { r: 0.075, seed: seed + 408, spokes: 3, t: 0.011, handle: false });
    add(part('metal', rod([TAIL.x1 - 0.02, qy, qz], [TAIL.x1 + 0.012, qy, qz], 0.02, 8), 'steel', { seed: seed + 409 }));
    // the trough's mouth in its left face: a dark port with a brass frame
    add(part('steel', bevelBox({ min: [TAIL.x0 - 0.008, TROUGH.yB - 0.03, TROUGH.z0 - 0.02], max: [TAIL.x0 + 0.006, TROUGH.yB + 0.1, TROUGH.z1 + 0.02], c: 0.008 }), 'teal-deep', { seed: seed + 410, shade: 0.45 }));
    add(setFinish(part('brass', bevelBox({ min: [TAIL.x0 - 0.016, TROUGH.yB + 0.1, TROUGH.z0 - 0.03], max: [TAIL.x0 + 0.004, TROUGH.yB + 0.125, TROUGH.z1 + 0.03], c: 0.005 }), 'brass', { seed: seed + 411 }), 0.45));
    // a door on its front, riveted
    add(part('steel', bevelBox({ min: [TAIL.x0 + 0.08, 0.48, TAIL.z1 - 0.01], max: [TAIL.x1 - 0.08, TAIL.top - 0.16, TAIL.z1 + 0.012], c: 0.01, omit: ['nz'] }), 'teal-panel', { seed: seed + 412, shade: 0.88 }));
    for (const [x, y] of [[TAIL.x0 + 0.11, 0.51], [TAIL.x1 - 0.11, 0.51], [TAIL.x0 + 0.11, TAIL.top - 0.19], [TAIL.x1 - 0.11, TAIL.top - 0.19]] as const) b.small(() => [rivetAt([x, y, TAIL.z1 + 0.012], [0, 0, 1], 0.011, seed + 413)]);
  }

  // ================================================================================================================
  // THE WHEEL: a great spoked wheel behind the headstock on a stub axle, its bracket bolted to the headstock's back
  // ================================================================================================================
  {
    const { c, r } = WHEEL;
    const zb = HS.z0 - 0.002;
    const cast = (g: Parameters<typeof part>[1], k: number, shade = 1): KitPart => part('steel', g, 'teal-panel', { seed: seed + k, jitter: 0.04, shade });
    const brass = (g: Parameters<typeof part>[1], k: number, f = 0.45): KitPart => setFinish(part('brass', g, 'brass', { seed: seed + k, warm: 0.03 }), f);
    // the bracket: a cast standard, a bolting flange on the headstock's back (over Revert's height), tapering up to a boss
    const y0 = WHEEL.bracketFoot, y1 = c[1];
    const out: Array<[number, number]> = [[c[0] - 0.24, y0], [c[0] + 0.24, y0], [c[0] + 0.24, y0 + 0.16], [c[0] + 0.13, y0 + 0.34], [c[0] + 0.11, y1 - 0.05], [c[0] + 0.15, y1 + 0.1], [c[0] - 0.15, y1 + 0.1], [c[0] - 0.11, y1 - 0.05], [c[0] - 0.13, y0 + 0.34], [c[0] - 0.24, y0 + 0.16]];
    add(cast(transform(extrude(out, 0.07, { radius: [0.02, 0.02, 0.06, 0.12, 0.04, 0.08, 0.08, 0.04, 0.12, 0.06], bevel: 0.018, segs: 3, detail }), T(0, 0, zb - 0.07)), 500, 1.02));
    for (const x of [c[0] - 0.19, c[0] + 0.19]) bolt([x, y0 + 0.08, zb - 0.07], [0, 0, -1], 0.03);
    // a rib down the bracket's back
    add(cast(bevelBox({ min: [c[0] - 0.025, y0 + 0.12, zb - 0.12], max: [c[0] + 0.025, y1 - 0.1, zb - 0.06], c: 0.012 }), 501, 0.95));
    // the bearing on the boss, its cap bolted over it
    add(brass(transform(drum(0.13, -0.035, 0.035, 0.012, 24), chain(T(c[0], c[1], zb - 0.105), Y_TO_Z)), 502));
    for (const sx of [-1, 1]) bolt([c[0] + sx * 0.09, c[1] + 0.09, zb - 0.14], [0, 0, -1], 0.022);
    // the axle through the bearing and the hub
    add(setFinish(part('metal', rodG([c[0], c[1], zb - 0.06], [c[0], c[1], c[2] - 0.16], 0.04, 12), 'steel', { seed: seed + 503 }), 0.6));
    // the wheel itself (node `flywheel`, turns about its own Z): a heavy cast rim with a brass tyre, six curved spokes, the hub
    const w = b.node('flywheel', T(c[0], c[1], c[2]));
    // (L3: its sections in proportion to its radius: L2's numbers were for 0.76)
    const k = r / 0.76;
    const rim = lathe(profile(r - 0.085 * k, -0.06 * k).to(r, -0.06 * k, { fillet: 0.018 * k, segs: 2 }).to(r + 0.008 * k, 0).to(r, 0.06 * k, { fillet: 0.018 * k, segs: 2 }).to(r - 0.085 * k, 0.06 * k, { fillet: 0.01 * k, segs: 1 }).to(r - 0.1 * k, 0).close(), { segs: 64, support: false });
    w.add(cast(transform(rim, Y_TO_Z), 504, 1.02));
    w.add(brass(transform(ridgedBand(r + 0.01 * k, 0.075 * k, 84, 0.005 * k), chain(Y_TO_Z, T(0, -0.0375 * k, 0))), 505, 0.4));
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2 + 0.25;
      const pts: Vector3[] = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; const rr = 0.13 * k + t * (r - 0.21 * k); const a = a0 + Math.sin(t * Math.PI) * 0.22; pts.push(new Vector3(Math.cos(a) * rr, Math.sin(a) * rr, 0)); }
      w.add(cast(sweep({ points: pts }, { radius: 0.042 * k, taper: (t) => 1.15 - 0.45 * t, segs: 10, ends: 'flat' }), 506 + k, 0.98));
    }
    w.add(cast(transform(drum(0.17 * k, -0.085 * k, 0.085 * k, 0.025 * k, 24), Y_TO_Z), 512, 1.06));
    w.add(brass(transform(drum(0.085 * k, 0.085 * k, 0.14 * k, 0.018 * k, 18), Y_TO_Z), 513));
    // a balance weight cast into the rim between two spokes (it shows the wheel turning, even slowly)
    w.add(cast(transform(bevelBox({ min: [-0.07 * k, r - 0.16 * k, -0.05 * k], max: [0.07 * k, r - 0.085 * k, 0.05 * k], c: 0.02 * k }), new Matrix4().makeRotationZ(0.25 + Math.PI / 6)), 514, 0.9));
  }

  b.socket('crate', T(WELL.x, LIFT.up, WELL.z));
  return b.build();
}

