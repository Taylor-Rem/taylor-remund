/**
 * Plan L2: the workstation's and the ledger fixture's TRANSIENT drawing state, declared here and nowhere else (the
 * plan's Lifecycle). The simulation moves things in one step (a crate seated in the well, a token dealt into a cup,
 * the fixture gone back into its crate); this is how the view shows the trip, and nothing more: it holds no durable
 * state, writes none, and is never saved.
 *
 * What it holds, all of it:
 *  - `trays`: the fixture's train, 0 in the crate, 1 out on the bed, and its travel between them;
 *  - `crate`: the docked crate's trip (down the well as it docks; up out of it and set down in front as it leaves);
 *  - `flights`: a token's trip from where it was drawn to where the simulation put it (a beat's hop, a rise out of the
 *    well onto the rail, a drop into a cup);
 *  - `homes`: a token the simulation has put away in its crate (out of the world), drawn flying home into it;
 *  - `flags`: each month's flag's swing (a spring);
 *  - `lever`, `eject`: when each was last worked (their travel and spring back), and the lever's drawn turn;
 *  - `carriage`, `wheel`, `iris`, `lift`: where each is drawn, easing toward what the simulation says.
 *
 * `cut()` is THE one place it is cut: every show in progress jumps to its end, so what is drawn is what the simulation
 * says at once (the plan's Lifecycle: an undo, a reset, an eject, a cancelled run). The view calls it on each of those,
 * and on a reset (and with reduced motion) draws the state with no show at all; a reload starts a new one (nothing of
 * it survives). After an undo, an eject or a cancelled run the change itself is then shown from there: the tokens
 * hop back, the trays fold in, the tokens fly home.
 *
 * Pure: numbers and plain tuples, no Three.js; tests/unit/view/workstation-show.test.ts holds it.
 */
import type { Id, Pose, Vec3 } from '../../sim/types.ts';

/** Tune here: how the machine moves (view only; simulation seconds, units). */
export const WS_FEEL = {
  /** Docking: the crate goes down the well over this long; the train comes out starting this long after, over this long. */
  sink: 0.45,
  traysAfter: 0.12,
  trays: 0.55,
  /** Leaving: the train goes back in over this long; then the crate comes up out of the well and is set down in front. */
  traysIn: 0.4,
  crateOut: 0.55,
  crateOutAfter: 0.42,
  /** A token rising out of the crate onto the rail: over this long, one after another this far apart. */
  rise: 0.34,
  riseAfter: 0.1,
  riseGap: 0.035,
  /** A beat's hop: over this long; its arc's height (a base, and more per unit it travels). */
  hop: 0.24,
  hopH: 0.06,
  hopPerUnit: 0.22,
  /** A token flying home into its crate: over this long, one after another this far apart; its arc. */
  home: 0.36,
  homeGap: 0.03,
  homeH: 0.25,
  /** The carriage and the handwheel ease to the stop (rate, 1/s); the handwheel turns this much a stop. */
  carriageRate: 9,
  wheelPerStop: Math.PI * 0.9,
  /** The lever: down and back over this long. Eject: out and back over this long. */
  lever: 0.32,
  eject: 0.36,
  /** The great wheel: its speed while the machine works (rad/s), and how fast it gets there and runs down (1/s). */
  wheelSpeed: 3.2,
  wheelSpinUp: 3.5,
  wheelSpinDown: 0.9,
  /** The iris: how fast it opens and closes (rate, 1/s). */
  irisRate: 7,
  /** A month's flag: up 0, down `flagDown`; its spring (stiff and damped enough to rest easy on the eye while it is up). */
  flagDown: -1.45,
  flagOmega: 18,
  flagZeta: 0.5,
} as const;

export type Quat = readonly [number, number, number, number];

/** A trip: from a pose, over `dur` from `t0` (a delay before it is still at `from`), with an arc `h` high at its middle. */
export interface Trip {
  readonly from: Pose;
  readonly t0: number;
  readonly dur: number;
  readonly h: number;
  /** Straight down (a crate going down the well), no arc. */
  readonly straight?: boolean;
}

/** A token gone home: drawn from where it was to its crate, then not at all. */
export interface Home {
  readonly id: Id;
  readonly tier: number;
  readonly from: Pose;
  readonly to: Vec3;
  readonly t0: number;
}

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

/** Where a trip is at `now`, toward `to` (a live target: it may move while the trip plays). Null once it has ended. */
export function tripAt(trip: Trip, to: Pose, now: number): Pose | null {
  const u = (now - trip.t0) / trip.dur;
  if (u >= 1) return null;
  if (u <= 0) return trip.from;
  const k = ease(u);
  const a = trip.from.p, b = to.p;
  const lift = trip.straight ? 0 : trip.h * 4 * u * (1 - u);
  const p: Vec3 = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + lift, a[2] + (b[2] - a[2]) * k];
  return { p, q: slerp(trip.from.q, to.q, k) };
}

function slerp(a: Quat, b: Quat, t: number): Quat {
  let [bx, by, bz, bw] = b;
  let d = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (d < 0) {
    bx = -bx; by = -by; bz = -bz; bw = -bw;
    d = -d;
  }
  if (d > 0.9995) {
    const q: [number, number, number, number] = [a[0] + (bx - a[0]) * t, a[1] + (by - a[1]) * t, a[2] + (bz - a[2]) * t, a[3] + (bw - a[3]) * t];
    const n = Math.hypot(...q) || 1;
    return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
  }
  const th = Math.acos(d), s = Math.sin(th);
  const wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
  return [a[0] * wa + bx * wb, a[1] * wa + by * wb, a[2] * wa + bz * wb, a[3] * wa + bw * wb];
}

const dist = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The one record of everything the workstation's view is showing between two states of the simulation. */
export class WorkstationShow {
  /** The train: drawn where (0 in, 1 out), and its travel (from `from` to `to`, over `dur` from `t0`). */
  trays = { at: 0, from: 0, to: 0, t0: 0, dur: 0 };
  /** The docked crate's trip (its id, the trip), or null. */
  crate: { id: Id; trip: Trip } | null = null;
  /** Each token's trip (and where it ends), by its id. */
  readonly flights = new Map<Id, Trip & { readonly end: Pose }>();
  /** Each token as it was last drawn (where a new trip starts from), by its id. */
  readonly drawn = new Map<Id, Pose>();
  /** Tokens put away in their crate, drawn flying home. */
  homes: Home[] = [];
  /** Each month's flag: its angle and its speed. */
  readonly flags: Array<{ a: number; v: number }> = [];
  /** When the lever and eject were last worked (simulation seconds). */
  lever = -Infinity;
  eject = -Infinity;
  /** The carriage's drawn x and the handwheel's drawn turn (null: not drawn yet: placed where the state says). */
  carriage: number | null = null;
  handwheel = 0;
  /** The great wheel's turn and speed; the iris's drawn angle; the lift's drawn share of its travel (0 up, 1 down). */
  wheel = { a: 0, v: 0 };
  iris: number | null = null;
  lift: number | null = null;
  /** The lever's drawn turn about its hub (null: not drawn yet: placed where the state says). */
  leverTurn: number | null = null;

  constructor(months: number) {
    for (let m = 0; m < months; m++) this.flags.push({ a: WS_FEEL.flagDown, v: 0 });
  }

  /** THE cut: every show in progress jumps to its end (what is drawn is what the simulation says, at once). */
  cut(): void {
    this.trays = { at: this.trays.to, from: this.trays.to, to: this.trays.to, t0: 0, dur: 0 };
    this.crate = null;
    // a token on a trip is where the trip was taking it (a change after the cut is a trip from there: an undo's runs back)
    for (const [id, t] of this.flights) this.drawn.set(id, t.end);
    this.flights.clear();
    this.homes = [];
    this.lever = -Infinity;
    this.eject = -Infinity;
    this.carriage = null;
    this.iris = null;
    this.lift = null;
    this.leverTurn = null;
    this.wheel.v = 0;
    for (const f of this.flags) f.v = 0;
    this.flagsCut = true;
  }
  /** Set by `cut`: the flags are put where the state says on the next frame (then cleared). */
  flagsCut = true;

  /** Is a show playing (a trip, the train's travel, a token flying home)? The machine's drive turns while one is. */
  busy(now: number): boolean {
    return this.trays.at !== this.trays.to || this.crate !== null || this.flights.size > 0 || this.homes.some((h) => now - h.t0 < WS_FEEL.home);
  }

  /** The train toward `to` (1 out, 0 in), starting `after` from `now`, over `dur`. */
  traysTo(to: number, now: number, after: number, dur: number): void {
    if (this.trays.to === to) return;
    this.trays = { at: this.trays.at, from: this.trays.at, to, t0: now + after, dur };
  }
  /** The train now. */
  traysAt(now: number): number {
    const t = this.trays;
    if (t.at === t.to) return t.at;
    const u = t.dur > 0 ? (now - t.t0) / t.dur : 1;
    t.at = u >= 1 ? t.to : t.from + (t.to - t.from) * ease(u);
    return t.at;
  }

  /**
   * A token where the simulation has it now (`target`, in the machine's hands): its drawn pose. A new target starts a
   * trip from where it was last drawn (`kind` says which: a rise out of the crate, a beat's hop); `snap` draws it there.
   */
  token(id: Id, target: Pose, now: number, snap: boolean, start?: { from: Pose; after: number; dur: number; h: number }): Pose {
    if (snap) {
      this.flights.delete(id);
      this.drawn.set(id, target);
      return target;
    }
    let trip = this.flights.get(id);
    if (start) {
      trip = { from: start.from, t0: now + start.after, dur: start.dur, h: start.h, end: target };
      this.flights.set(id, trip);
    } else {
      // a new place (the trip's end, or where it rests, is not where the simulation has it now): a hop from where it is drawn
      const was = this.drawn.get(id);
      const moved = trip ? dist(trip.end.p, target.p) > 1e-3 : was !== undefined && dist(was.p, target.p) > 1e-3;
      if (moved && was) {
        const d = dist(was.p, target.p);
        trip = { from: was, t0: now, dur: WS_FEEL.hop + Math.min(0.12, d * 0.05), h: WS_FEEL.hopH + WS_FEEL.hopPerUnit * d, end: target };
        this.flights.set(id, trip);
      }
    }
    if (trip) {
      const at = tripAt(trip, target, now);
      if (at) {
        this.drawn.set(id, at);
        return at;
      }
      this.flights.delete(id);
    }
    this.drawn.set(id, target);
    return target;
  }
  /** A token no longer in the machine's hands (held, loose: the parts view draws it): forget its trip; `at`, where it is drawn. */
  release(id: Id, at: Pose | null): void {
    this.flights.delete(id);
    if (at) this.drawn.set(id, at);
    else this.drawn.delete(id);
  }
  /** The end of a frame: a cut's "put the flags where the state says" has been done. */
  frameDone(): void {
    this.flagsCut = false;
  }

  /** The crate's pose now on its trip (null: none, or it has ended: drawn where the simulation has it). */
  crateAt(id: Id, target: Pose, now: number): Pose | null {
    const c = this.crate;
    if (!c || c.id !== id) return null;
    const at = tripAt(c.trip, target, now);
    if (!at) this.crate = null;
    return at;
  }

  /** A month's flag toward up (true) or down, on its spring; `snap` puts it there. Its angle. */
  flag(m: number, up: boolean, dt: number, snap: boolean): number {
    const f = this.flags[m]!;
    const goal = up ? 0 : WS_FEEL.flagDown;
    if (snap || this.flagsCut) {
      f.a = goal;
      f.v = 0;
      return f.a;
    }
    const w = WS_FEEL.flagOmega, z = WS_FEEL.flagZeta;
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      f.v += (-w * w * (f.a - goal) - 2 * z * w * f.v) * h;
      f.a += f.v * h;
    }
    return f.a;
  }
}
