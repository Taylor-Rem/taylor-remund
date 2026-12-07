/**
 * /dev/world/ (WD1): the stage's look in each view. The bench's own view keeps the bench's look (its light rig, its
 * grade, its focus); the house's views have their own exposure, focus and vignette, the rig's studio lights (the
 * front fill and the rim, aimed at the bench) off, and the hemisphere lit by the sky through the glass. Between views
 * the numbers blend with the travel.
 */
import { Color } from 'three';
import type { ViewId } from '../../workshop/view/world/contract.ts';
import { LOOK } from '../../workshop/view/stage/index.ts';
import type { Stage } from '../../workshop/view/stage/index.ts';

export interface ViewLook {
  exposure: number;
  /** focus blur cap (px at 900 tall) and the sharp range (fraction of the focus distance) */
  blur: number;
  range: number;
  vignette: number;
  /** grade: the lift of the shadows, the saturation */
  lift: number;
  saturation: number;
  /** the environment's share (its light is the bench's studio, not this house) */
  env: number;
  /** the hemisphere (the sky's light through the glass), times the house's own reckoning */
  hemi: number;
}

export const LOOKS: Readonly<Record<Exclude<ViewId, 'bench'>, ViewLook>> = {
  room: { exposure: 1.55, blur: 1.2, range: 0.12, vignette: 0.32, lift: 0.14, saturation: 0.9, env: 0.3, hemi: 1 },
  vibe: { exposure: 1.6, blur: 0.8, range: 0.1, vignette: 0.42, lift: 0.1, saturation: 0.95, env: 0.25, hemi: 1 },
  relax: { exposure: 1.45, blur: 1.0, range: 0.12, vignette: 0.26, lift: 0.12, saturation: 0.9, env: 0.3, hemi: 1 },
  loft: { exposure: 1.5, blur: 0.6, range: 0.1, vignette: 0.36, lift: 0.1, saturation: 0.95, env: 0.25, hemi: 1 },
};

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The look's numbers as the bench has them, read once at boot, and a way to set a blend of two views. */
export function createLook(stage: Stage) {
  const base = {
    exposure: LOOK.exposure,
    focus: { ...LOOK.focus },
    vignette: { ...LOOK.vignette },
    grade: { ...LOOK.grade },
    env: stage.scene.environmentIntensity,
  };
  const benchLook: ViewLook = { exposure: base.exposure, blur: base.focus.max, range: base.focus.range, vignette: base.vignette.amount, lift: base.grade.lift, saturation: base.grade.saturation, env: 1, hemi: 1 };
  const lookOf = (v: ViewId): ViewLook => (v === 'bench' ? benchLook : LOOKS[v]);
  // what the rig wrote last (so a dip or a colour change of the bench's lamp is taken as the new base)
  const rig = stage.lights;
  const mine = { hemi: -1, front: -1, rim: -1 };
  const baseL = { hemi: rig.hemi.intensity, front: rig.front.intensity, rim: rig.rim.intensity, sky: rig.hemi.color.clone(), ground: rig.hemi.groundColor.clone() };
  const tmpSky = new Color(), tmpGround = new Color();
  return {
    /**
     * Set the look between view `a` and view `b` at `k` (0: a), with the house's share `w` of the light, and the
     * sky's hemisphere (colours and intensity) to blend toward.
     */
    apply(a: ViewId, b: ViewId, k: number, w: number, sky: { sky: Color; ground: Color; intensity: number }): void {
      const A = lookOf(a), B = lookOf(b);
      const L: ViewLook = {
        exposure: lerp(A.exposure, B.exposure, k),
        blur: lerp(A.blur, B.blur, k),
        range: lerp(A.range, B.range, k),
        vignette: lerp(A.vignette, B.vignette, k),
        lift: lerp(A.lift, B.lift, k),
        saturation: lerp(A.saturation, B.saturation, k),
        env: lerp(A.env, B.env, k),
        hemi: lerp(A.hemi, B.hemi, k),
      };
      LOOK.exposure = L.exposure;
      LOOK.focus.max = L.blur;
      LOOK.focus.range = L.range;
      LOOK.vignette.amount = L.vignette;
      LOOK.grade.lift = L.lift;
      LOOK.grade.saturation = L.saturation;
      stage.scene.environmentIntensity = base.env * L.env;
      // the rig's lights: taken as the rig left them unless it is still what this wrote last frame
      if (Math.abs(rig.hemi.intensity - mine.hemi) > 1e-6) {
        baseL.hemi = rig.hemi.intensity;
        baseL.sky.copy(rig.hemi.color);
        baseL.ground.copy(rig.hemi.groundColor);
      }
      if (Math.abs(rig.front.intensity - mine.front) > 1e-6) baseL.front = rig.front.intensity;
      if (Math.abs(rig.rim.intensity - mine.rim) > 1e-6) baseL.rim = rig.rim.intensity;
      rig.hemi.intensity = mine.hemi = lerp(baseL.hemi, sky.intensity * L.hemi, w);
      rig.hemi.color.copy(tmpSky.copy(baseL.sky).lerp(sky.sky, w));
      rig.hemi.groundColor.copy(tmpGround.copy(baseL.ground).lerp(sky.ground, w));
      rig.front.intensity = mine.front = baseL.front * (1 - w);
      rig.rim.intensity = mine.rim = baseL.rim * (1 - w);
    },
    /** Put the bench's look back exactly. */
    restore(): void {
      LOOK.exposure = base.exposure;
      Object.assign(LOOK.focus, base.focus);
      Object.assign(LOOK.vignette, base.vignette);
      Object.assign(LOOK.grade, base.grade);
      stage.scene.environmentIntensity = base.env;
    },
  };
}
