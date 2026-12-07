// Lightning: the strikes of a storm and the light they give (Taylor, 2026-12-07: "don't be afraid of loud thunder
// after a lightning strike ... it would be cool if you could actually see the bolt sometimes. Don't be afraid of having
// small and big strikes, and making it so there's almost a continuous noise of thunder outside").
//
// Strikes come in clusters and lulls, a few seconds apart on average, seeded. Most are small (a flicker inside a far
// cloud), some middling (cloud to cloud, or a far bolt), now and then a great bolt to the ground; a good share of the
// bigger ones fall over the canyon to the east and south-east, where the Relaxation Area's glass and the hall's gable
// look, so a bolt is seen every half minute or so. Every strike is given to the world (for its thunder), under
// reduced motion too. Its light is not a strobe: each strike that is seen gets a brightening with a rise and a fall one
// can follow, never more than three rises in any one second; a strike that comes too soon after another is heard and
// not seen (a cluster's small ones share the swell already on the rooms).

import type { Strike, V3 } from '../contract.ts';
import type { Rng } from './land/noise.ts';

/** The bolt that is being drawn, as the dome's shader takes it. */
export interface BoltView {
  /** bearing (degrees from north, clockwise) */
  az: number;
  /** elevations (degrees) of the cloud's base above it and of the ground under it, as seen from the eye */
  elTop: number;
  elBottom: number;
  /** 0..1+ the channel's light now: bright for a fraction of a second, a short afterglow */
  channel: number;
  /** 0..1 the cloud round it lit from inside, now */
  glow: number;
  /** degrees: how far round it the cloud is lit */
  reach: number;
  seed: number;
  /** 0 inside a cloud (no channel), 1 cloud to cloud, 2 to the ground */
  kind: number;
  power: number;
  /** metres from the eye */
  distance: number;
}

export interface LightningFrame {
  /** 0..1 the summed light on the rooms */
  flash: number;
  strike: Strike | null;
  /** the two bolts that can be drawn at once (each held from its rise to the end of its afterglow: a bolt never jumps
   *  to another strike, and a patch of cloud lit by one never goes dark in a frame for another's) */
  bolt: BoltView;
  bolt2: BoltView;
}

interface Brightening {
  at: number;
  amp: number;
  /** a strike's own bolt: a second beat (a return stroke) */
  double: boolean;
  soft: boolean;
  bolt: Omit<BoltView, 'channel' | 'glow'> | null;
}

/** The light of one brightening over time: a rise one can follow, one beat or two, a slow fall. */
export function brighteningCurve(t: number, double: boolean, soft: boolean): number {
  const len = soft ? 0.9 : 1.5;
  if (t < 0 || t > len) return 0;
  if (soft) return Math.sin(Math.min(1, t / len) * Math.PI) ** 1.5 * (1 - smooth(0.6, len, t) * 0.3);
  const beat1 = smooth(0, 0.14, t) * (1 - smooth(0.16, 0.34, t) * 0.55);
  const beat2 = double ? smooth(0.32, 0.46, t) * 0.28 : 0;
  return clamp(beat1 + beat2) * (1 - smooth(0.5, len, t));
}

/** The channel's own light over time: up in a few hundredths of a second, held a moment, then an afterglow. */
function channelCurve(t: number, double: boolean): number {
  if (t < 0) return 0;
  const first = smooth(0, 0.03, t) * (t < 0.16 ? 1 : Math.exp(-(t - 0.16) / 0.09));
  const second = double ? smooth(0.33, 0.36, t) * (t < 0.42 ? 0.8 : 0.8 * Math.exp(-(t - 0.42) / 0.1)) : 0;
  const after = smooth(0, 0.05, t) * 0.12 * Math.exp(-t / 0.45);
  return Math.max(first, second) + after;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp = (x: number): number => Math.max(0, Math.min(1, x));
const DEG = 180 / Math.PI;

/** The bearings where the house's large glass looks out over the open canyon (the Relaxation Area's east glass, the
 *  hall's gable): the lake and the far range, the skyline low and many kilometres off. Most bigger strikes are aimed
 *  there and nearer than the far range, so their bolts are seen against it and not hidden behind it. */
export const SEEN = { from: 86, to: 124 } as const;
/** How high the storm's cloud base is above the eye (m). */
const BASE_ABOVE = 650;
/** A newest strike older than this (s) is no longer given. */
const LATELY = 30;

export class Lightning {
  private t = 0;
  private next = 2;
  private cluster = false;
  private modeUntil = 0;
  private seq = 0;
  private last: { strike: Omit<Strike, 'age'>; at: number } | null = null;
  private readonly bright: Brightening[] = [];
  /** the brightenings whose bolt and lit cloud are drawn, one a slot, each until its light is done */
  private readonly slots: Array<Brightening | null> = [null, null];
  private readonly r: Rng;
  private readonly eyeZ: number;
  private readonly floorZ: number;

  constructor(r: Rng, eyeZ: number, floorZ: number) {
    this.r = r;
    this.eyeZ = eyeZ;
    this.floorZ = floorZ;
  }

  /** `storm` and `rain` are the weather's 0..1; `reduced`: no light, but strikes still given. */
  step(dt: number, storm: number, rain: number, reduced: boolean): LightningFrame {
    this.t += dt;
    const t = this.t;
    const stormy = storm > 0.55;
    const showery = !stormy && rain > 0.45;
    if (!stormy && !showery) this.next = Math.max(this.next, t + 2);
    else if (t >= this.next) {
      this.strike(stormy, reduced);
      this.next = t + this.interval(stormy);
    }
    // the light now: the brightenings still running, summed
    let flash = 0;
    for (let i = this.bright.length - 1; i >= 0; i--) {
      const b = this.bright[i]!;
      if (t - b.at > 1.6) {
        this.bright.splice(i, 1);
        continue;
      }
      flash += brighteningCurve(t - b.at, b.double, b.soft) * b.amp;
    }
    const strength = Math.min(1, Math.max(storm, showery ? 0.6 : 0) * 1.2);
    flash = clamp(flash) * strength;
    // each slot's bolt and lit cloud by its own brightening's light, from its rise to the end of its afterglow
    const view = (k: number): BoltView => {
      const b = this.slots[k];
      if (!b || !b.bolt) return NO_BOLT;
      const age = t - b.at;
      if (age > lifeOf(b)) {
        this.slots[k] = null;
        return NO_BOLT;
      }
      return { ...b.bolt, channel: b.bolt.kind > 0 ? channelCurve(age, b.double) * strength : 0, glow: brighteningCurve(age, b.double, b.soft) * b.amp * strength };
    };
    const strike = this.last && t - this.last.at < LATELY ? { ...this.last.strike, age: t - this.last.at } : null;
    return { flash, strike, bolt: view(0), bolt2: view(1) };
  }

  private interval(stormy: boolean): number {
    const r = this.r;
    if (!stormy) return 30 + 60 * r();
    // clusters and lulls: a cluster's strikes come a second or two apart, a lull's several seconds
    if (this.t >= this.modeUntil) {
      this.cluster = !this.cluster;
      this.modeUntil = this.t + (this.cluster ? 6 + 12 * r() : 8 + 12 * r());
    }
    return this.cluster ? 0.7 + 2.2 * r() : 3 + 7 * r();
  }

  private strike(stormy: boolean, reduced: boolean): void {
    const r = this.r;
    const power = stormy ? r() ** 2 : 0.05 + 0.2 * r();
    const kind = power < 0.3 ? 0 : power < 0.6 ? (r() < 0.5 ? 1 : 2) : 2;
    const aimed = stormy && power >= 0.3 && r() < 0.65;
    const az = aimed ? SEEN.from + (SEEN.to - SEEN.from) * r() : 360 * r();
    const distance = !stormy ? 12000 + 13000 * r() : kind === 0 ? 5000 + 15000 * r() : aimed ? (kind === 2 ? 1600 + 3400 * r() : 3000 + 5000 * r()) : power < 0.6 ? 4000 + 10000 * r() : power > 0.9 && r() < 0.5 ? 1200 + 1800 * r() : 1800 + 6200 * r();
    const a = az / DEG;
    const toward: V3 = [Math.sin(a), 0, -Math.cos(a)];
    this.seq += 1;
    this.last = { strike: { seq: this.seq, power, toward, distance }, at: this.t };
    if (reduced) return;
    // seen, if there is room for another rise in this second
    const t = this.t;
    let rises = 0, lastAt = -1e9, lastDouble = false;
    for (const b of this.bright) {
      if (t - b.at < 1) rises += b.double ? 2 : 1;
      if (b.at > lastAt) {
        lastAt = b.at;
        lastDouble = b.double;
      }
    }
    const double = kind === 2 && r() < 0.6;
    if (rises + (double ? 2 : 1) > 3 || t - lastAt < (lastDouble ? 0.55 : 0.32)) return;
    const near = Math.min(1, Math.max(0.2, 2500 / distance)) ** 0.7;
    const amp = (0.15 + 0.85 * power) * near;
    const elTop = Math.atan2(BASE_ABOVE - (distance * distance) / (2 * 6371000), distance) * DEG;
    const elBottom = Math.atan2(this.floorZ - this.eyeZ - (distance * distance) / (2 * 6371000), distance) * DEG;
    const b: Brightening = {
      at: t,
      amp,
      double,
      soft: kind === 0,
      bolt: { az, elTop, elBottom, reach: Math.min(40, 12 + 30 * power * near), seed: r() * 100, kind, power, distance },
    };
    this.bright.push(b);
    // drawn in a free slot; with both still lit, it is felt (the flash) and not drawn
    const free = this.slots.findIndex((x) => x === null || t - x.at > lifeOf(x));
    if (free >= 0) this.slots[free] = b;
  }
}

/** How long a brightening's bolt and lit cloud last (s): to the end of its curve, its channel's afterglow with it. */
const lifeOf = (b: Brightening): number => (b.soft ? 0.9 : 1.5);

export const NO_BOLT: BoltView = { az: 0, elTop: 0, elBottom: 0, channel: 0, glow: 0, reach: 20, seed: 0, kind: 0, power: 0, distance: 1e9 };
