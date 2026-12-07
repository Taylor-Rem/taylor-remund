/**
 * The world's sound: how loud each source is, from where the listener stands and from the sky's state (plan WD4).
 * Pure: no Web Audio, no clock. `hear` is the place (what is near, and on which side); `targets` is the place under
 * the weather (each source's gain, each stream's rate, the snow's hush). The engine eases toward these over `dt`.
 *
 * Every level is chosen in `TUNING` and nowhere else.
 */
import { UNIT_M, type PaneSpec, type SkyState, type SoundScene, type V3 } from '../contract.ts';
import { clamp01, dbToGain } from './dsp.ts';

export const TUNING = {
  /** each source's gain at full strength, dB, on a bed rendered at -20 dBFS RMS or a grain at -3 dBFS peak (render.ts) */
  db: { glass: -29, wall: -31, wind: -20, breath: -24, crackle: -20, drop: -30, drip: -31 },
  /** the wind's low breath under its moving band, as a share of the band's level (for headphones) */
  windLow: 0.35,
  /** the glass: half as loud at this distance (m) */
  glassHalf: 2.5,
  /** the broad wall: this much of the sphere round the listener in glass is a full wall (the bay is about this) */
  wallFull: 0.14,
  /** under the skylight the wash on its glass is heard as well as the nearest wall's, and carries the rain there */
  overheadWash: 2.2,
  /** the skylight overhead: heard by being under it. Full anywhere inside its footprint (the glass straight above),
   *  falling off outside it: half as loud this far outside, as a share of its half-width or half-height */
  overheadOutside: 0.3,
  /** and, more gently, by how high above it is: half as loud at this distance straight up (m) */
  overheadHalf: 8,
  /** a window one stands in front of is heard more than one seen edge-on: the share of a wall pane's nearness that
   *  depends on being in front of it (its footprint along its normal), and how gently it falls off outside */
  frontShare: 0.3,
  frontOutside: 0.6,
  /** the fire: full within this distance (m), falling as the square beyond, gone under `fireGate` */
  fireNear: 6,
  fireGate: 0.07,
  /** the fire burns whatever the hour, more as it darkens (as the house lights it: house/light.ts 0.45 + 0.55 × level) */
  fireBase: 0.45,
  /** streams, events a second at full strength */
  rate: { crackle: 5, drop: 38, drip: 1.2 },
  /** the snow's hush: the low-pass on everything outside the glass, clear and in deep snow (Hz), and how much quieter
   *  the outside is (the fire is in the room, and the snow does not hush it) */
  hushHz: [9000, 2400] as const,
  hushDb: -8,
  /** the outside in the heaviest rain, this much quieter (dB), rising from nothing at this much rain */
  stormDb: -1.5,
  stormFrom: 0.6,
  /**
   * Thunder, by strike (Taylor, 2026-12-07: loud after a near strike, small and big, nearly continuous in a storm).
   * A strike's weight is the geometric mean of its power and its nearness (1 at `near` metres, 0 at `far`); the
   * weight chooses the kind (a crack from `crack` up, a roll from `roll`, a grumble under) and the level, between
   * the points of `db` (weight, dB on a grain rendered at -3 dBFS peak). The air takes the top off with distance:
   * the voice's low-pass is `cutoff` Hz at `near`, falling as distance to the power `cutoffFall`, never under
   * `cutoffMin`. The sound arrives at `sound` m/s after the strike, never sooner than `delay[0]` nor later than
   * `delay[1]` seconds; a strike whose thunder has been gone `stale` seconds is let go.
   */
  thunder: {
    near: 350,
    far: 12000,
    crack: 0.62,
    roll: 0.3,
    db: [
      [0, -30],
      [0.3, -20],
      [0.62, -10.5],
      [1, -5],
    ] as readonly (readonly [number, number])[],
    cutoff: 8000,
    cutoffFall: 0.62,
    cutoffMin: 650,
    sound: 343,
    delay: [0.3, 12] as const,
    stale: 2,
    /** at most this many thunders at once: the quietest gives way, but never one in its first `protect` seconds */
    voices: 10,
    protect: 2.5,
    /**
     * The sum, not only the count: a thunder does not start within `gap` seconds of the start of another of its kind
     * or a bigger one; it is played as the next smaller kind instead (`demoteDb` under that kind's loudest), and a
     * grumble too soon after another is let go. So a burst of strikes is a crack, then rolls, then grumbles, never ten
     * cracks at their attacks.
     */
    gap: { crack: 1.5, roll: 0.6, grumble: 0.25 },
    demoteDb: 2,
  },
  /**
   * The wind's gusts from the sky (`SkyState.gust`, Taylor, 2026-12-07: the gust on the glass is "awesome"), so what is
   * heard and what is seen are one gust. Between gusts the wind keeps a quieter floor that moves slowly (`floor` and
   * `floorDepth`, on the gust scale 0..1 the graph's band and level follow). Each gust swells it toward 1 by its
   * strength (raised to `curve`): a rise over the half second in which the front crosses the pane, a hold, a fall over a few seconds. The
   * newest takes over the swell from where it is (never a sum). The water thrown at the glass swells the rain on the
   * panes too, faster and briefer: `glassDb` on the glass bed and the drops at its top, and the drops `patter` times
   * denser. A gust first seen `over` seconds or more after it began is over.
   */
  gust: {
    floor: 0.2,
    floorDepth: 0.12,
    /** the swell's height is the strength raised to this: a light gust is still heard as one */
    curve: 0.8,
    rise: 0.5,
    hold: 0.6,
    fall: 3,
    glassRise: 0.12,
    glassHold: 0.35,
    glassFall: 1.1,
    glassDb: 4,
    patter: 2,
    over: 8,
  },
  /** a pan is never harder than this */
  panMax: 0.75,
  /** how quickly the levels follow the sky and the listener (s, time constant) */
  tau: 0.6,
} as const;

/** What the place gives, before any weather: how near each source is (0..1) and on which side (-1 left .. 1 right). */
export interface Heard {
  glass: { near: number; pan: number };
  /** how much of the listener's surroundings is glass, 0..1 */
  wall: number;
  overhead: { near: number; pan: number };
  fire: { near: number; pan: number };
}

const sub = (a: V3, b: V3): [number, number, number] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The point of a pane nearest `p` (a rectangle, or the disc of a round pane). */
export function nearestOnPane(pane: PaneSpec, p: V3): V3 {
  const up = cross(pane.normal, pane.along);
  const d = sub(p, pane.centre);
  let a = dot(d, pane.along);
  let b = dot(d, up);
  if (pane.kind === 'round') {
    const r = pane.width / 2;
    const k = Math.hypot(a, b);
    if (k > r) {
      a *= r / k;
      b *= r / k;
    }
  } else {
    a = Math.max(-pane.width / 2, Math.min(pane.width / 2, a));
    b = Math.max(-pane.height / 2, Math.min(pane.height / 2, b));
  }
  const c = pane.centre;
  return [c[0] + pane.along[0] * a + up[0] * b, c[1] + pane.along[1] * a + up[1] * b, c[2] + pane.along[2] * a + up[2] * b];
}

/** Which side a point is on for a listener facing `facing`: -1 hard left .. 1 hard right, by its bearing on the level. */
export function panOf(listener: V3, facing: V3, at: V3): number {
  const right: V3 = [-facing[2], 0, facing[0]];
  const rl = Math.hypot(right[0], right[2]);
  const d = sub(at, listener);
  const dl = Math.hypot(d[0], d[2]);
  if (rl < 1e-6 || dl < 1e-6) return 0;
  const s = (d[0] * right[0] + d[2] * right[2]) / (rl * dl);
  return Math.max(-1, Math.min(1, s)) * TUNING.panMax;
}

const UP: V3 = [0, 1, 0];
const half = (dMetres: number, halfAt: number): number => 1 / (1 + (dMetres / halfAt) ** 2);

/**
 * The solid angle (steradians) of a pane's rectangle seen from `p`: exact for a rectangle (the four corners' terms
 * about the foot of the perpendicular); a round pane counts as the square of its area.
 */
export function solidAngle(pane: PaneSpec, p: V3): number {
  const up = cross(pane.normal, pane.along);
  const d = sub(p, pane.centre);
  const h = Math.abs(dot(d, pane.normal));
  const a = dot(d, pane.along);
  const b = dot(d, up);
  const s = pane.kind === 'round' ? (pane.width * Math.sqrt(Math.PI)) / 2 : 0;
  const w = s || pane.width;
  const ht = s || pane.height;
  const x1 = -w / 2 - a, x2 = w / 2 - a, y1 = -ht / 2 - b, y2 = ht / 2 - b;
  const hh = Math.max(h, 1e-3);
  const F = (x: number, y: number): number => Math.atan((x * y) / (hh * Math.sqrt(x * x + y * y + hh * hh)));
  return Math.abs(F(x2, y2) - F(x1, y2) - F(x2, y1) + F(x1, y1));
}

/**
 * How far inside a pane's footprint a point is, seen along `dir` (the glass straight up from a listener under a
 * skylight; straight out in front, for a window): 1 anywhere the line through the point meets the glass, falling
 * smoothly outside it (half at `outside` of the half-width or half-height beyond the edge), 0 when the line runs
 * along the glass. Also how far along `dir` the glass is (units).
 */
export function footprint(pane: PaneSpec, p: V3, dir: V3, outside: number): { inside: number; dist: number } {
  const facing = dot(dir, pane.normal);
  if (Math.abs(facing) < 1e-3) return { inside: 0, dist: Infinity };
  const t = dot(sub(pane.centre, p), pane.normal) / facing;
  const hit: V3 = [p[0] + dir[0] * t, p[1] + dir[1] * t, p[2] + dir[2] * t];
  const up = cross(pane.normal, pane.along);
  const d = sub(hit, pane.centre);
  const a = dot(d, pane.along), b = dot(d, up);
  const u = pane.kind === 'round' ? Math.hypot(a, b) / (pane.width / 2) : Math.max(Math.abs(a) / (pane.width / 2), Math.abs(b) / (pane.height / 2));
  const beyond = Math.max(0, u - 1) / outside;
  return { inside: 1 / (1 + beyond * beyond), dist: Math.abs(t) };
}

/** Is the listener on the inside of this pane (its glass is the listener's room's, not glass the listener is outside of)? */
const inside = (pane: PaneSpec, p: V3): boolean => dot(sub(p, pane.centre), pane.normal) < 0;

/** The place: what is near the listener and where. Weather does not enter here. */
export function hear(scene: SoundScene, listener: V3, facing: V3): Heard {
  let glass = { near: 0, pan: 0 };
  let overhead = { near: 0, pan: 0 };
  let cover = 0;
  for (const pane of scene.panes) {
    if (!inside(pane, listener)) continue;
    const q = nearestOnPane(pane, listener);
    const d = sub(q, listener);
    const dm = len(d) * UNIT_M;
    if (pane.kind === 'skylight') {
      // rain on a roof window is heard by being under it: how far inside its footprint straight up, then how high
      const f = footprint(pane, listener, UP, TUNING.overheadOutside);
      const near = d[1] > 0 ? f.inside * half(f.dist * UNIT_M, TUNING.overheadHalf) : 0;
      if (near > overhead.near) overhead = { near, pan: panOf(listener, facing, q) };
    } else {
      // the share of the sphere round the listener that is this glass
      cover += solidAngle(pane, listener) / (4 * Math.PI);
      // nearness, and a little more for a window one is in front of than for one seen edge-on
      const front = footprint(pane, listener, pane.normal, TUNING.frontOutside).inside;
      const near = half(dm, TUNING.glassHalf) * (1 - TUNING.frontShare + TUNING.frontShare * front);
      if (near > glass.near) glass = { near, pan: panOf(listener, facing, q) };
    }
  }
  const fd = len(sub(scene.hearth, listener)) * UNIT_M;
  const raw = Math.min(1, (TUNING.fireNear / Math.max(0.01, fd)) ** 2);
  const fire = { near: Math.max(0, raw - TUNING.fireGate) / (1 - TUNING.fireGate), pan: panOf(listener, facing, scene.hearth) };
  return { glass, wall: clamp01(cover / TUNING.wallFull), overhead, fire };
}

/** What a strike's thunder is: its kind, its level (linear, on the rendered grain), its top, its pitch. */
export interface ThunderOf {
  kind: 'grumble' | 'roll' | 'crack';
  weight: number;
  gain: number;
  db: number;
  cutoff: number;
  rate: number;
}

/** The level (dB) for a weight, between the points of `TUNING.thunder.db`. */
function thunderDb(weight: number): number {
  const T = TUNING.thunder;
  let db = T.db[0]![1];
  for (let i = 1; i < T.db.length; i++) {
    const [w0, d0] = T.db[i - 1]!, [w1, d1] = T.db[i]!;
    if (weight <= w1) return d0 + ((d1 - d0) * (weight - w0)) / (w1 - w0);
    db = d1;
  }
  return db;
}

/**
 * The thunder of a strike of `power` (0..1) at `distance` metres; `r` (0..1, seeded) varies its pitch a little. A value
 * that is not a number counts as the least it could be (no power, as far as thunder is heard), never the loudest.
 */
export function thunderOf(power: number, distance: number, r: number): ThunderOf {
  const T = TUNING.thunder;
  const d = Number.isFinite(distance) ? Math.max(T.near, distance) : T.far;
  const nearness = clamp01(Math.log(T.far / d) / Math.log(T.far / T.near));
  const weight = Math.sqrt((Number.isFinite(power) ? clamp01(power) : 0) * nearness);
  const kind = weight >= T.crack ? 'crack' : weight >= T.roll ? 'roll' : 'grumble';
  const db = thunderDb(weight);
  const cutoff = Math.max(T.cutoffMin, T.cutoff * Math.pow(T.near / d, T.cutoffFall));
  // bigger is a little deeper
  const rate = 1.08 - 0.16 * weight + ((Number.isFinite(r) ? clamp01(r) : 0.5) - 0.5) * 0.12;
  return { kind, weight, gain: dbToGain(db), db, cutoff, rate };
}

/**
 * The same thunder played as a smaller kind (a crack too soon after another crack is heard as a roll, a roll too soon
 * after another as a grumble): the level at the top of that kind's range, less `TUNING.thunder.demoteDb`, if that is
 * quieter than its own.
 */
export function thunderAs(th: ThunderOf, kind: ThunderOf['kind']): ThunderOf {
  const T = TUNING.thunder;
  const top = thunderDb(kind === 'roll' ? T.crack : kind === 'grumble' ? T.roll : 1) - T.demoteDb;
  const db = Math.min(th.db, top);
  return { ...th, kind, db, gain: dbToGain(db) };
}

/** When a strike's thunder arrives (s from now), or null if it has come and gone already. */
export function thunderDelay(distance: number, age: number): number | null {
  const T = TUNING.thunder;
  if (!Number.isFinite(distance) || !Number.isFinite(age)) return null;
  const d = distance / T.sound - Math.max(0, age);
  if (d < -T.stale) return null;
  return Math.min(T.delay[1], Math.max(T.delay[0], d));
}

/** The sky's values the sound follows (a `SkyState` will do). */
export type SkyHeard = Pick<SkyState, 'rain' | 'snow' | 'wind' | 'wet' | 'dark'>;

/** Where every level is going: gains (linear), rates (events a second), pans, and the hush. */
export interface Targets {
  glass: number;
  wall: number;
  /** the wind's level before its gusts (the engine gusts it) */
  wind: number;
  breath: number;
  crackle: number;
  drop: number;
  drip: number;
  thunder: number;
  rate: { crackle: number; drop: number; drip: number };
  pan: { glass: number; overhead: number; fire: number };
  /** the low-pass on what is outside the glass (Hz) */
  hushHz: number;
}

/** The place under the weather. */
export function targets(sky: SkyHeard, h: Heard): Targets {
  const g = (k: keyof typeof TUNING.db): number => dbToGain(TUNING.db[k]);
  const rain = clamp01(sky.rain);
  const snow = clamp01(sky.snow);
  const wind = clamp01(sky.wind);
  const wet = clamp01(sky.wet);
  const dark = clamp01(sky.dark);
  // snow hushes everything outside: a quieter, darker house; and the heaviest rain is held back a little, so a storm
  // sits under the ceiling whatever its thunder and its gusts do (the fire, in the room, is neither)
  const hush = dbToGain(TUNING.hushDb * snow + TUNING.stormDb * clamp01((rain - TUNING.stormFrom) / (1 - TUNING.stormFrom)));
  const fire = TUNING.fireBase + (1 - TUNING.fireBase) * dark;
  // drips are the after-rain: the glass wet and the rain stopped (in rain they are lost in it anyway)
  const after = wet * (1 - rain) ** 2;
  return {
    glass: g('glass') * Math.pow(rain, 1.2) * (0.25 + 0.75 * h.glass.near + TUNING.overheadWash * h.overhead.near) * hush,
    wall: g('wall') * Math.pow(rain, 1.4) * Math.pow(h.wall, 3) * hush,
    wind: g('wind') * Math.pow(wind, 1.3) * (0.55 + 0.45 * Math.max(h.glass.near, h.wall)) * hush,
    breath: g('breath') * fire * h.fire.near,
    crackle: g('crackle') * h.fire.near,
    drop: g('drop') * h.overhead.near * hush,
    drip: g('drip') * (0.35 + 0.65 * h.glass.near) * hush,
    // thunder's own level comes with each strike (`thunderOf`); this is what the house and the snow do to it
    thunder: hush,
    rate: {
      crackle: h.fire.near > 0 ? TUNING.rate.crackle * fire : 0,
      drop: h.overhead.near > 0.02 ? TUNING.rate.drop * (0.15 + 0.85 * rain) * (rain > 0.02 ? 1 : 0) : 0,
      drip: after > 0.02 ? TUNING.rate.drip * after : 0,
    },
    pan: { glass: h.glass.pan, overhead: h.overhead.pan, fire: h.fire.pan },
    hushHz: TUNING.hushHz[0] * Math.pow(TUNING.hushHz[1] / TUNING.hushHz[0], snow),
  };
}
