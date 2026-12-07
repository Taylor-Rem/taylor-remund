/**
 * The world's sound: when the grains fall (plan WD4). Pure and seeded: the same seed and the same steps give the same
 * events, at any frame rate's worth of steps to within the step (a stream's events depend on time, not on frames).
 */
import type { Strike } from '../contract.ts';
import { seeded, wobble } from './dsp.ts';
import { thunderDelay, thunderOf, TUNING, type ThunderOf } from './levels.ts';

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
  private pending: { left: number; peak: number; variant: number; pan: number }[] = [];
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
      if (this.pending.length < 2) this.pending.push({ left: a + (b - a) * this.rnd(), peak: flash, variant: Math.floor(this.rnd() * this.variants), pan: (this.rnd() * 2 - 1) * 0.35 });
    } else if (!this.armed) {
      this.quiet = flash < THUNDER.off ? this.quiet + dt : 0;
      if (this.quiet >= THUNDER.rearm) this.armed = true;
    }
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i]!;
      p.left -= dt;
      if (p.left <= 0) {
        out.push({ at: Math.max(0, dt + p.left), variant: p.variant, strength: Math.min(1, 0.45 + 0.55 * p.peak), pan: p.pan });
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
 * `strike` in the state (an older sky), `Thunder` above hears rises in `flash` instead.
 *
 * Many sound at once in a storm. At most `TUNING.thunder.voices`: when another comes, the one that is quietest now (a
 * thunder fades as it goes on, so the oldest of a kind is the quietest) gives way, or the newcomer is let go if it is
 * quieter still. Pure: the engine and the measuring in Node play what it says.
 */
export class Thunderer {
  private readonly rnd: () => number;
  private readonly fallback: Thunder;
  private readonly variants: Readonly<Record<ThunderOf['kind'], number>>;
  private readonly seconds: (kind: ThunderOf['kind'], variant: number) => number;
  private readonly heard = new Set<number>();
  private pending: { due: number; v: Omit<ThunderVoice, 'at' | 'id'> }[] = [];
  private sounding: { id: number; t0: number; t1: number; gain: number }[] = [];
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

  /** thunders waiting, and sounding */
  get waiting(): number {
    return this.pending.length;
  }
  get voices(): number {
    return this.sounding.filter((v) => v.t1 > this.t).length;
  }

  /**
   * One step: `strike` as the sky gives it (undefined for a sky that sends none), `flash` for the fallback, `panOf`
   * for the side of a direction from the listener. Returns the thunders to start in this step and those to stop.
   */
  step(dt: number, flash: number, strike: Strike | null | undefined, panOf: (toward: readonly number[]) => number): { start: ThunderVoice[]; stop: { id: number; at: number }[] } {
    const start: ThunderVoice[] = [];
    const stop: { id: number; at: number }[] = [];
    if (!(dt > 0)) return { start, stop };
    const t0 = this.t;
    if (strike !== undefined) {
      if (strike && !this.heard.has(strike.seq)) {
        this.heard.add(strike.seq);
        if (this.heard.size > 64) this.heard.delete(this.heard.values().next().value!);
        this.strikes++;
        const delay = thunderDelay(strike.distance, strike.age);
        if (delay !== null) this.queue(t0 + delay, delay, strike.power, strike.distance, panOf(strike.toward));
      }
    } else {
      for (const roll of this.fallback.step(dt, flash)) {
        this.strikes++;
        // a roll heard from a flash: as far as its delay says, as big as its flash was bright
        const d = 3 + 5 * this.rnd();
        this.queue(t0 + roll.at, d, roll.strength, d * TUNING.thunder.sound, roll.pan);
      }
    }
    this.t = t0 + dt;
    // what falls due in this step
    this.pending.sort((a, b) => a.due - b.due);
    while (this.pending.length && this.pending[0]!.due < this.t) {
      const p = this.pending.shift()!;
      const at = Math.max(0, p.due - t0);
      const tStart = t0 + at;
      const len = this.seconds(p.v.kind, p.v.variant) / p.v.rate;
      this.sounding = this.sounding.filter((s) => s.t1 > tStart);
      if (this.sounding.length >= TUNING.thunder.voices) {
        // the quietest now gives way (each fades over its length), or the newcomer if it is quieter still
        const now = (s: { t0: number; t1: number; gain: number }): number => s.gain * Math.max(0, 1 - Math.max(0, tStart - s.t0) / (s.t1 - s.t0));
        let q = 0;
        for (let i = 1; i < this.sounding.length; i++) if (now(this.sounding[i]!) < now(this.sounding[q]!)) q = i;
        if (now(this.sounding[q]!) >= p.v.gain) continue;
        stop.push({ id: this.sounding[q]!.id, at });
        this.sounding.splice(q, 1);
      }
      const id = this.nextId++;
      this.sounding.push({ id, t0: tStart, t1: tStart + len, gain: p.v.gain });
      start.push({ ...p.v, id, at });
    }
    return { start, stop };
  }

  private queue(due: number, delay: number, power: number, distance: number, pan: number): void {
    const th = thunderOf(power, distance, this.rnd());
    const variant = Math.floor(this.rnd() * this.variants[th.kind]) % this.variants[th.kind];
    this.pending.push({ due, v: { ...th, variant, pan, delay, power, distance } });
  }
}
