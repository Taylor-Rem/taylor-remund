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
/** Seconds their strength takes to follow (a switch of mode, the weather closing, the hour moving). */
const EASE = 3;

const TAU = Math.PI * 2;

export class Aurora {
  private t = 0;
  private k = 0;
  private arc = 0;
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
    const ease = 1 - Math.exp(-dt / EASE);
    this.k = this.fresh ? want : this.k + (want - this.k) * ease;
    const k = this.k;
    const g = Math.max(0, Math.min(1, (k - 0.45) / 0.4));
    const arcWant = g * g * (3 - 2 * g) * this.arcActivity(t);
    this.arc = this.fresh ? arcWant : this.arc + (arcWant - this.arc) * ease;
    this.fresh = false;
    return { k, t, y: AURORA_REACH.faint + (AURORA_REACH.strong - AURORA_REACH.faint) * Math.pow(k, 1.3), arc: this.arc };
  }
}
