/**
 * The world's sound: when the grains fall (plan WD4). Pure and seeded: the same seed and the same steps give the same
 * events, at any frame rate's worth of steps to within the step (a stream's events depend on time, not on frames).
 */
import type { Gust, Strike } from '../contract.ts';
import { clamp01, seeded, wobble } from './dsp.ts';
import { thunderAs, thunderDelay, thunderOf, TUNING, type ThunderOf } from './levels.ts';

/** One event of a stream: when, as seconds into this step, and three seeded numbers in 0..1 for what it is. */
export interface Grain {
  at: number;
  r: readonly [number, number, number];
}

/**
 * Events at a rate that may change every step (a Poisson process in the stream's own time): each step adds
 * `rate × dt` to a count, and an event falls each time the count passes the next seeded exponential threshold, placed
 * inside the step where it passed.
 */
export class Stream {
  private readonly rnd: () => number;
  private acc = 0;
  private next: number;
  constructor(seed: number) {
    this.rnd = seeded(seed);
    this.next = this.expo();
  }
  private expo(): number {
    return -Math.log(1 - this.rnd() * 0.999999);
  }
  step(dt: number, rate: number): Grain[] {
    const out: Grain[] = [];
    if (!(dt > 0) || !(rate > 0)) return out;
    const add = rate * dt;
    const from = this.acc;
    this.acc += add;
    while (this.acc >= this.next) {
      out.push({ at: ((this.next - from) / add) * dt, r: [this.rnd(), this.rnd(), this.rnd()] });
      this.next += this.expo();
    }
    // keep the numbers small over hours
    if (this.acc > 1e6) {
      this.next -= this.acc;
      this.acc = 0;
    }
    return out;
  }
}

/** A fire's crackle is bursty: a stream whose rate swells and falls on a slow seeded wobble. */
export class Crackle {
  private readonly stream: Stream;
  private readonly swell: (t: number) => number;
  private t = 0;
  constructor(seed: number) {
    this.stream = new Stream(seed);
    this.swell = wobble(seeded(seed ^ 0x5bd1e995), 0.08, 0.6, 4);
  }
  step(dt: number, rate: number): Grain[] {
    this.t += Math.max(0, dt);
    const k = Math.max(0, 0.15 + 1.4 * (0.5 + 0.5 * this.swell(this.t)) ** 2);
    return this.stream.step(dt, rate * k);
  }
}

/** Thunder: what a strike is, and how long after it the roll comes. */
export const THUNDER = {
  /** a rise of `flash` above this starts a strike */
  on: 0.12,
  /** the next strike is possible only once `flash` has stayed below this for `rearm` seconds (a strike's beats are about a second apart) */
  off: 0.04,
  rearm: 2.5,
  /** the roll comes this many seconds after the strike began */
  delay: [3, 8] as const,
} as const;

/** A roll to play: when (seconds into this step), which variant, how strong (0..1, from the strike's brightness). */
export interface Roll {
  at: number;
  variant: number;
  strength: number;
  /** the brightest the strike's flash was (0..1), and how long the roll waited after it (s) */
  peak: number;
  delay: number;
  pan: number;
}

/**
 * The fallback for a sky that sends no `strike` (an older sky): hears `flash` and answers each strike with one roll,
 * three to eight seconds later. One strike gives one roll however many beats it has; the roll's strength is the
 * brightest the strike was. (Under reduced motion such a sky sends no flash, and so this hears no thunder; a sky that
 * sends `strike` is heard under reduced motion too: see `Thunderer`.)
 */
export class Thunder {
  private readonly rnd: () => number;
  private armed = true;
  private quiet = 0;
  private pending: { left: number; wait: number; peak: number; variant: number; pan: number }[] = [];
  /** strikes heard so far (the page shows it) */
  strikes = 0;
  private readonly variants: number;
  constructor(seed: number, variants: number) {
    this.rnd = seeded(seed);
    this.variants = variants;
  }
  /** Let go of every roll still waiting (after a silence, when the strike that made it was long ago). */
  forget(): void {
    this.pending = [];
  }
  /** rolls waiting */
  get waiting(): number {
    return this.pending.length;
  }
  step(dt: number, flash: number): Roll[] {
    const out: Roll[] = [];
    if (!(dt > 0)) return out;
    // the strike that is still flashing keeps its brightest
    const last = this.pending[this.pending.length - 1];
    if (last && !this.armed) last.peak = Math.max(last.peak, flash);
    if (this.armed && flash > THUNDER.on) {
      this.armed = false;
      this.quiet = 0;
      this.strikes++;
      const [a, b] = THUNDER.delay;
      // at most two rolls waiting: a storm of strikes does not pile thunder up
      if (this.pending.length < 2) {
        const wait = a + (b - a) * this.rnd();
        this.pending.push({ left: wait, wait, peak: flash, variant: Math.floor(this.rnd() * this.variants), pan: (this.rnd() * 2 - 1) * 0.35 });
      }
    } else if (!this.armed) {
      this.quiet = flash < THUNDER.off ? this.quiet + dt : 0;
      if (this.quiet >= THUNDER.rearm) this.armed = true;
    }
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i]!;
      p.left -= dt;
      if (p.left <= 0) {
        out.push({ at: Math.max(0, dt + p.left), variant: p.variant, strength: Math.min(1, 0.45 + 0.55 * p.peak), peak: Math.min(1, p.peak), delay: p.wait, pan: p.pan });
        this.pending.splice(i, 1);
      }
    }
    return out;
  }
}

/** One thunder to start: when (seconds into this step), its kind and variant, its level, top and pitch, its side. */
export interface ThunderVoice extends ThunderOf {
  id: number;
  at: number;
  variant: number;
  pan: number;
  /** what it came from, for the page to show: seconds from the strike being seen to the thunder, and the strike */
  delay: number;
  power: number;
  distance: number;
}

/**
 * Thunder, strike by strike (Taylor, 2026-12-07). With `strike` in the sky's state: one thunder for each `seq`, never
 * twice, arriving `distance / 343` seconds after the strike (less its `age`, so a strike first seen late is still
 * timed right), from the side it struck, its kind and level from its power and distance (levels.ts `thunderOf`).
 * The sky sends `strike` under reduced motion too (no flash then, no bolt): the thunder is still heard. Without
 * `strike` in the state (an older sky), `Thunder` above hears rises in `flash` instead, and each of its rolls is given
 * a seeded distance, so the fallback too is mostly small and far, sometimes middling, now and then big.
 *
 * Many sound at once in a storm, and the sum is what is limited, not only the count:
 *   - a thunder does not start within `TUNING.thunder.gap` of the start of another of its kind or a bigger one: it
 *     is played as the next smaller kind (a crack as a roll, a roll as a grumble), and a grumble too soon is let go.
 *     The earlier wins: it has already sounded;
 *   - at most `TUNING.thunder.voices` at once: the one quietest now gives way (a thunder fades as it goes on), never
 *     one in its first `protect` seconds and never to a newcomer as quiet or quieter; otherwise the newcomer is let go.
 *
 * Strikes from a sky being built are taken carefully: one whose power, distance or age is not a number is ignored, a
 * direction that is not one gives the middle, and a `seq` smaller than the last starts a new run (the sky made again).
 *
 * Pure: the engine and the measuring in Node play what it says. Its clock is the wall time it is given (`dt` as it
 * came, not capped), so a long frame does not make waiting thunder late.
 */
export class Thunderer {
  private readonly rnd: () => number;
  private readonly fallback: Thunder;
  private readonly variants: Readonly<Record<ThunderOf['kind'], number>>;
  private readonly seconds: (kind: ThunderOf['kind'], variant: number) => number;
  private readonly heard = new Set<number>();
  private lastSeq = -Infinity;
  private pending: { due: number; v: Omit<ThunderVoice, 'at' | 'id'> }[] = [];
  private sounding: { id: number; kind: ThunderOf['kind']; t0: number; t1: number; gain: number }[] = [];
  private t = 0;
  private nextId = 1;
  /** strikes heard so far */
  strikes = 0;
  constructor(seed: number, variants: Readonly<Record<ThunderOf['kind'], number>>, seconds: (kind: ThunderOf['kind'], variant: number) => number) {
    this.rnd = seeded(seed);
    this.fallback = new Thunder(seed ^ 0x5bd1e995, 4);
    this.variants = variants;
    this.seconds = seconds;
  }

  /** Let go of every thunder still waiting (after a silence). */
  forget(): void {
    this.pending = [];
    this.fallback.forget();
  }

  /** A silence (off, the mute, a hidden tab): nothing waits and nothing is sounding any more (the engine stops them). */
  silence(): void {
    this.forget();
    this.sounding = [];
  }

  /** thunders waiting, and sounding */
  get waiting(): number {
    return this.pending.length;
  }
  get voices(): number {
    return this.sounding.filter((v) => v.t1 > this.t).length;
  }

  /**
   * One step of `dt` wall seconds: `strike` as the sky gives it (undefined for a sky that sends none), `flash` for the
   * fallback, `panOf` for the side of a level unit direction from the listener. Returns the thunders to start in this
   * step and those to stop, each `at` seconds into the step.
   */
  step(dt: number, flash: number, strike: Strike | null | undefined, panOf: (toward: readonly number[]) => number): { start: ThunderVoice[]; stop: { id: number; at: number }[] } {
    const start: ThunderVoice[] = [];
    const stop: { id: number; at: number }[] = [];
    if (!(dt > 0) || !Number.isFinite(dt)) return { start, stop };
    const t0 = this.t;
    if (strike !== undefined) {
      if (strike && Number.isFinite(strike.seq)) {
        // the sky made again: its numbers start over
        if (strike.seq < this.lastSeq) this.heard.clear();
        this.lastSeq = strike.seq;
        if (!this.heard.has(strike.seq)) {
          this.heard.add(strike.seq);
          if (this.heard.size > 64) this.heard.delete(this.heard.values().next().value!);
          if (Number.isFinite(strike.power) && Number.isFinite(strike.distance) && Number.isFinite(strike.age)) {
            this.strikes++;
            const delay = thunderDelay(Math.max(1, strike.distance), strike.age);
            if (delay !== null) this.queue(t0 + delay, delay, clamp01(strike.power), Math.max(1, strike.distance), this.side(strike.toward, panOf));
          }
        }
      }
    } else {
      for (const roll of this.fallback.step(dt, Number.isFinite(flash) ? flash : 0)) {
        this.strikes++;
        // a roll heard from a flash: as big as the flash was bright, as far as a seeded draw says (mostly far)
        const T = TUNING.thunder;
        const distance = T.far * Math.pow(T.near / T.far, Math.pow(this.rnd(), 4));
        this.queue(t0 + roll.at, roll.delay, roll.peak, distance, roll.pan);
      }
    }
    this.t = t0 + dt;
    // what falls due in this step
    this.pending = this.pending.filter((p) => Number.isFinite(p.due));
    this.pending.sort((a, b) => a.due - b.due);
    while (this.pending.length && this.pending[0]!.due < this.t) {
      const p = this.pending.shift()!;
      const at = Math.max(0, p.due - t0);
      const tStart = t0 + at;
      this.sounding = this.sounding.filter((s) => s.t1 > tStart);
      // the sum: too soon after another of its kind or bigger, it is played smaller, or let go
      let v: Omit<ThunderVoice, 'at' | 'id'> | null = p.v;
      while (v && this.sounding.some((s) => RANK[s.kind] >= RANK[v!.kind] && tStart - s.t0 < TUNING.thunder.gap[v!.kind])) {
        v = v.kind === 'crack' ? { ...v, ...thunderAs(v, 'roll'), variant: v.variant % this.variants.roll } : v.kind === 'roll' ? { ...v, ...thunderAs(v, 'grumble'), variant: v.variant % this.variants.grumble } : null;
      }
      if (!v) continue;
      const len = this.seconds(v.kind, v.variant) / v.rate;
      if (this.sounding.length >= TUNING.thunder.voices) {
        // the one quietest now gives way (each fades over its length), never in its first seconds, never to one as quiet
        const now = (s: { t0: number; t1: number; gain: number }): number => s.gain * Math.max(0, 1 - Math.max(0, tStart - s.t0) / (s.t1 - s.t0));
        let q = -1;
        for (let i = 0; i < this.sounding.length; i++) {
          const s = this.sounding[i]!;
          if (tStart - s.t0 < TUNING.thunder.protect) continue;
          if (q < 0 || now(s) < now(this.sounding[q]!)) q = i;
        }
        if (q < 0 || now(this.sounding[q]!) >= v.gain) continue;
        stop.push({ id: this.sounding[q]!.id, at });
        this.sounding.splice(q, 1);
      }
      const id = this.nextId++;
      this.sounding.push({ id, kind: v.kind, t0: tStart, t1: tStart + len, gain: v.gain });
      start.push({ ...v, id, at });
    }
    return { start, stop };
  }

  /** The side of a direction: the middle for one that is not a direction. */
  private side(toward: readonly number[] | undefined, panOf: (toward: readonly number[]) => number): number {
    const x = toward?.[0], z = toward?.[2];
    if (!Number.isFinite(x) || !Number.isFinite(z)) return 0;
    const l = Math.hypot(x!, z!);
    if (!(l > 1e-6)) return 0;
    const p = panOf([x! / l, 0, z! / l]);
    return Number.isFinite(p) ? p : 0;
  }

  private queue(due: number, delay: number, power: number, distance: number, pan: number): void {
    const th = thunderOf(power, distance, this.rnd());
    const variant = Math.floor(this.rnd() * this.variants[th.kind]) % this.variants[th.kind];
    this.pending.push({ due, v: { ...th, variant, pan: Number.isFinite(pan) ? pan : 0, delay, power, distance } });
  }
}

const RANK = { grumble: 0, roll: 1, crack: 2 } as const;

/** What the wind and the rain on the glass do in one step: the gust (0..1, the graph's band and level follow it), the
 *  swell of the rain on the panes (0..1), and the sky's gust if one was taken in this step. */
export interface Blow {
  gust: number;
  glass: number;
  taken: { seq: number; strength: number; age: number } | null;
}

/** The rise, hold and fall of a swell, 0..1, `s` seconds after it began. */
export function swellAt(s: number, rise: number, hold: number, fall: number): number {
  if (!(s >= 0)) return 0;
  if (s < rise) {
    const x = s / rise;
    return x * x * (3 - 2 * x);
  }
  if (s < rise + hold) return 1;
  if (s < rise + hold + fall) return 0.5 + 0.5 * Math.cos((Math.PI * (s - rise - hold)) / fall);
  return 0;
}

/**
 * The wind's gusts. With `gust` in the sky's state (a value or null) they come from it, one swell for each gust, timed
 * from its start (its `age` counted, so one first seen late is still in time), over a quieter floor that moves slowly
 * (`TUNING.gust`). Without it (an older sky), the wind gusts on its own as it always has: the wobble at its full depth.
 *
 * Taken carefully, as strikes are: a gust whose seq, strength or age is not a number is ignored, its strength is
 * clamped to 0..1, a seq other than the last is a new gust (so one that goes backwards starts a new run), and a burst
 * cannot stack: the newest takes over the swell from where it is, rising from there to its own strength.
 *
 * Pure: the engine and the measuring in Node play what it says. The swell's clock is the wall time given (`dt`
 * uncapped); the floor's wobble moves in the engine's capped time, as it always has.
 */
export class Gusts {
  private readonly wobble: (t: number) => number;
  private tw = 0;
  private lastSeq = NaN;
  /** the swell running: its start (on this clock), its strength, where it rose from */
  private wind: { t0: number; strength: number; from: number } | null = null;
  private glass: { t0: number; strength: number; from: number } | null = null;
  private t = 0;
  /** gusts taken so far */
  taken = 0;
  constructor(wobble: (t: number) => number) {
    this.wobble = wobble;
  }

  /** After a silence: no swell carries on; a gust still blowing is taken again, at its age. */
  forget(): void {
    this.wind = null;
    this.glass = null;
    this.lastSeq = NaN;
  }

  step(dt: number, gust: Gust | null | undefined): Blow {
    const dtc = Math.min(Number.isFinite(dt) && dt > 0 ? dt : 0, 0.25);
    this.tw += dtc;
    const w = this.wobble(this.tw);
    // an older sky: the wind's own gusts, as before
    if (gust === undefined) return { gust: 0.5 + 0.5 * w, glass: 0, taken: null };
    if (Number.isFinite(dt) && dt > 0) this.t += dt;
    const G = TUNING.gust;
    let taken: Blow['taken'] = null;
    if (gust && Number.isFinite(gust.seq) && Number.isFinite(gust.strength) && Number.isFinite(gust.age) && gust.seq !== this.lastSeq) {
      this.lastSeq = gust.seq;
      const age = Math.max(0, gust.age);
      if (age < G.over) {
        const strength = clamp01(gust.strength);
        this.taken++;
        taken = { seq: gust.seq, strength, age };
        // the newest takes over from where the swell is now
        this.wind = { t0: this.t - age, strength, from: this.windNow() };
        this.glass = { t0: this.t - age, strength, from: this.glassNow() };
      }
    }
    const floor = G.floor + G.floorDepth * w;
    return { gust: floor + (1 - floor) * Math.pow(this.windNow(), G.curve), glass: this.glassNow(), taken };
  }

  private windNow(): number {
    const G = TUNING.gust;
    return this.now(this.wind, G.rise, G.hold, G.fall);
  }
  private glassNow(): number {
    const G = TUNING.gust;
    return this.now(this.glass, G.glassRise, G.glassHold, G.glassFall);
  }
  private now(sw: { t0: number; strength: number; from: number } | null, rise: number, hold: number, fall: number): number {
    if (!sw) return 0;
    const s = this.t - sw.t0;
    // rising from where the last left it to its own strength, then its own hold and fall
    if (s < rise) return sw.from + (sw.strength - sw.from) * swellAt(s, rise, hold, fall);
    return sw.strength * swellAt(s, rise, hold, fall);
  }
}
