// The northern lights (Taylor, 2026-12-07: "don't be afraid of making the night sky magnificent. Especially at the
// deepest dark of night. It would be cool if you could see the milky way or even some northern lights").
//
// They come with the deep of a clear night: out for most of it, with quiet spells, their strength rising and falling
// in slow surges over a minute or so by a seeded curve, so someone who sits at two in the morning for a minute or two
// sees them arrive, bloom and thin. Before the deep hours a hint at most. As they strengthen their curtains come south,
// from low over the north-east (where the canyon's own wall hides most of the northern sky) to overhead; strong, they
// arch across the zenith. Under cloud they are seen only through its gaps (the dome draws them under the cloud); none
// in rain, storm, snow or fog. Their folds drift by a clock of their own that runs with the wall's time, never the
// sky's hour (the hour can be run fast; they must not race); under reduced motion that clock stops and they hang still
// at a middling strength. When they are strong, now and then a further curtain stands far off in the east, an arc over
// the far range from the north round into the east, where the lounge's glass looks: it comes and goes by a slower
// curve of its own, with spells when it is not there.
//
// Nothing makes them flicker: whatever moves their strength (the development switch pressed as fast as a hand can, the
// weather closing, the hour jumping, a surge), it is smoothed twice and can change by no more than a small part of its
// range in a second, and the curtains' place has a limit of its own, so a curtain can only turn back over seconds. Under
// reduced motion the curtains stand in one place and a change of strength is only a slow fade.

import type { Rng } from './land/noise.ts';

export type AuroraMode = 'night' | 'off' | 'strong';
export const AURORA_MODES: readonly AuroraMode[] = ['night', 'off', 'strong'];

export interface AuroraNow {
  /** 0..1 how strong, now */
  k: number;
  /** seconds: the clock their folds drift by (wall time; still under reduced motion) */
  t: number;
  /** km: how far north of the eye the nearer curtain's foot runs (below zero it has come past the zenith) */
  y: number;
  /** 0..1 how strong the arc in the east is (never more than they are) */
  arc: number;
}

export const NO_AURORA: AuroraNow = { k: 0, t: 0, y: 200, arc: 0 };

/** The development switch (the sky's control: off, as the night has it, strong), one for every sky on the page; a
 *  visitor's page never moves it from the night's own. */
let switched: AuroraMode = 'night';
export function setAuroraMode(m: AuroraMode): void {
  if ((AURORA_MODES as readonly string[]).includes(m)) switched = m;
}
export const auroraMode = (): AuroraMode => switched;

/** The nearer curtain's distance north (km) when faint and when strongest. */
export const AURORA_REACH = { faint: 190, strong: -30 } as const;
/** Seconds their strength takes to follow (a switch of mode, the weather closing, the hour moving): first the
 *  target is smoothed, then the strength follows the smoothed target. */
const SMOOTH = 2;
const EASE = 3;
/** The most their strength, and the arc's, may change in a second, whatever the cause. */
export const AURORA_RATE = 0.08;
/** The most the nearer curtain may move in a second, km; the seconds it takes to follow their strength; and how far
 *  (km) their strength may ask it to move before it moves at all, so a small swing of their strength never sways it. */
export const AURORA_Y_RATE = 3;
const Y_EASE = 2;
const Y_SLACK = 3;
/** Under reduced motion the curtains stand where they would at this strength. */
export const AURORA_STILL_K = 0.6;

const reachAt = (k: number): number => AURORA_REACH.faint + (AURORA_REACH.strong - AURORA_REACH.faint) * Math.pow(k, 1.3);
/** x moved toward `to` by the share `e` of the way, but never by more than `most`. */
const follow = (x: number, to: number, e: number, most: number): number => x + Math.max(-most, Math.min(most, (to - x) * e));

const TAU = Math.PI * 2;

export class Aurora {
  private t = 0;
  private k = 0;
  private kW = 0;
  private arc = 0;
  private arcW = 0;
  private y: number = AURORA_REACH.faint;
  private readonly ph: number[];
  /** the first step takes its strength at once (a page opening on two in the morning opens on the lights) */
  private fresh = true;
  constructor(r: Rng) {
    this.ph = [r(), r(), r(), r()].map((x) => x * TAU);
    // (a clock started somewhere along its curve, so every page does not open on the same moment of it)
    this.t = 600 * r();
  }

  /** The activity alone (0..1) at a time on their clock: slow surges, with quiet spells now and then. */
  activity(t: number): number {
    const p = this.ph;
    const v = 0.52 + 0.3 * Math.sin((TAU * t) / 230 + p[0]!) + 0.22 * Math.sin((TAU * t) / 97 + p[1]!) + 0.12 * Math.sin((TAU * t) / 47 + p[2]!);
    const x = Math.max(0, Math.min(1, (v - 0.22) / 0.6));
    return x * x * (3 - 2 * x);
  }

  /** The arc in the east (0..1) at a time on their clock, as far as their strength allows it: slower surges than
   *  theirs, and spells without it. */
  arcActivity(t: number): number {
    const p = this.ph;
    const v = 0.5 + 0.35 * Math.sin((TAU * t) / 190 + p[3]!) + 0.2 * Math.sin((TAU * t) / 83 + p[0]! * 1.7);
    const x = Math.max(0, Math.min(1, (v - 0.35) / 0.45));
    return x * x * (3 - 2 * x);
  }

  /** One step. `deep` 0..1 is how far into the deep of the night it is, `dark` how dark the hour alone makes it (they
   *  are a hint before the deep, and when asked for strong, out all night), `open` 0..1 how much of the sky the
   *  weather leaves open to them. */
  step(dt: number, deep: number, dark: number, open: number, reduced: boolean): AuroraNow {
    dt = dt >= 0 && Number.isFinite(dt) ? Math.min(dt, 0.5) : 0;
    if (!reduced) this.t += dt;
    const t = this.t;
    const mode = switched;
    let want = 0;
    if (mode === 'strong') want = dark * dark * open;
    else if (mode === 'night') want = (reduced ? 0.6 : this.activity(t)) * (0.12 * dark + 0.88 * deep) * open;
    want = Math.max(0, Math.min(1, Number.isFinite(want) ? want : 0));
    const smooth = 1 - Math.exp(-dt / SMOOTH);
    const ease = 1 - Math.exp(-dt / EASE);
    const most = AURORA_RATE * dt;
    if (this.fresh) this.kW = this.k = want;
    else {
      this.kW += (want - this.kW) * smooth;
      this.k = follow(this.k, this.kW, ease, most);
    }
    const k = this.k;
    const g = Math.max(0, Math.min(1, (k - 0.45) / 0.4));
    // (never more than they are)
    const arcWant = Math.min(k, g * g * (3 - 2 * g) * this.arcActivity(t));
    if (this.fresh) this.arcW = this.arc = arcWant;
    else {
      this.arcW += (arcWant - this.arcW) * smooth;
      this.arc = Math.min(1, Math.max(0, follow(this.arc, this.arcW, ease, most)));
    }
    const yWant = reachAt(reduced ? AURORA_STILL_K : k);
    const yTo = Math.max(yWant - Y_SLACK, Math.min(yWant + Y_SLACK, this.y));
    this.y = this.fresh || reduced ? yWant : follow(this.y, yTo, 1 - Math.exp(-dt / Y_EASE), AURORA_Y_RATE * dt);
    this.fresh = false;
    return { k, t, y: this.y, arc: this.arc };
  }
}

// ---- the lights as the rooms feel them (SkyState.aurora): from where they stand, their strength as open and dark as
// the sky is, both slower than the sky itself, so nothing lit from them can flicker where the sky does not

/** Where the dome draws them (glsl.ts: AUR_NORTH, ARC_OUT and the arc's 400 km; the second curtain 120 km beyond the
 *  first): map directions, east and north. */
const CURTAINS_OUT: readonly [number, number] = [0.2924, 0.9563];
const ARC_OUT: readonly [number, number] = [0.9397, 0.342];
const ARC_REACH = 400;
const SECOND_BEYOND = 120;
/** km: the height of their brightest light, above their sharp lower edge */
const LIGHT_HEIGHT = 130;

type Dir = [number, number, number];
const unit = (v: Dir): Dir => {
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};
/** A map direction (east, north, up) toward a curtain whose foot runs `y` km out along `out` (below zero, behind),
 *  the earth's curve counted. */
const toward = (out: readonly [number, number], y: number): Dir => unit([out[0] * y, out[1] * y, LIGHT_HEIGHT - (y * y) / 12742]);

/** Where the lights stand in the sky as a map direction: the two curtains and the arc, weighted by their light as the
 *  dome gives it (1, 0.6, and 2.4 the arc's strength). */
export function auroraWhere(y: number, arc: number): Dir {
  const a = toward(CURTAINS_OUT, y), b = toward(CURTAINS_OUT, y + SECOND_BEYOND), c = toward(ARC_OUT, ARC_REACH);
  const wc = 2.4 * Math.max(0, arc);
  return unit([a[0] + 0.6 * b[0] + wc * c[0], a[1] + 0.6 * b[1] + wc * c[1], a[2] + 0.6 * b[2] + wc * c[2]]);
}

/** The most the rooms' light from them may change in a second (of its 0..1), and the most its direction may turn in a
 *  second (degrees), whatever moves them; and the seconds each takes to follow. */
export const AURORA_LIGHT_RATE = 0.08;
export const AURORA_LIGHT_TURN = 3;
const LIGHT_EASE = 1;
const TURN_EASE = 3;

export class AuroraLight {
  private dir: Dir = [0, 0, 1];
  private s = 0;
  private fresh = true;

  /** One step: `now` the lights (Aurora.step), `open` 0..1 how much of the sky the weather leaves open, `night` 0..1
   *  how far into the night it is (0 until the dusk is over). Returns a map direction (east, north, up) and the
   *  strength 0..1. Under reduced motion the arc is not counted, so the direction stands still (the curtains do) and
   *  the light only fades. */
  step(dt: number, now: AuroraNow, open: number, night: number, reduced: boolean): { dir: Dir; strength: number } {
    dt = dt >= 0 && Number.isFinite(dt) ? Math.min(dt, 0.5) : 0;
    const clamp = (x: number): number => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
    const want = clamp(now.k) * clamp(open) * clamp(night);
    const to = auroraWhere(now.y, reduced ? 0 : now.arc);
    if (this.fresh) {
      this.s = want;
      this.dir = to;
      this.fresh = false;
    } else {
      this.s = clamp(follow(this.s, want, 1 - Math.exp(-dt / LIGHT_EASE), AURORA_LIGHT_RATE * dt));
      // turn toward where they stand, by part of the way, never more than the limit
      const cos = Math.max(-1, Math.min(1, this.dir[0] * to[0] + this.dir[1] * to[1] + this.dir[2] * to[2]));
      const ang = Math.acos(cos);
      const turn = Math.min(ang * (1 - Math.exp(-dt / TURN_EASE)), ((AURORA_LIGHT_TURN * Math.PI) / 180) * dt);
      if (ang > 1e-9 && turn > 0) {
        // (along the part of `to` across from where it points now; were it ever exactly opposite, any way across)
        let across: Dir = [to[0] - cos * this.dir[0], to[1] - cos * this.dir[1], to[2] - cos * this.dir[2]];
        if (Math.hypot(...across) < 1e-9) across = [-this.dir[1], this.dir[0], 0];
        across = unit(across);
        const c = Math.cos(turn), sn = Math.sin(turn);
        this.dir = unit([this.dir[0] * c + across[0] * sn, this.dir[1] * c + across[1] * sn, this.dir[2] * c + across[2] * sn]);
      }
    }
    return { dir: [...this.dir], strength: this.s };
  }
}
