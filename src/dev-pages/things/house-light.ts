/**
 * /dev/things/?light=morning|lamp|fire: the catalogue under the house's own light, so each thing is judged as a room
 * will show it. Throwaway lights, in the page only. The numbers are the house's, copied (never imported: the house
 * is another builder's tree) from builder-11's `house/light.ts`, `house/furnish.ts` (GLOW), `house/stand-in.ts`
 * (the sky by the hour), `house/index.ts` (the fire), `palette/house.ts` and `dev-pages/world/look.ts` (the room's
 * look), on branch worktree-agent-aa438e1de749c8f63 at d7ca7202 (2026-12-07).
 *
 * - morning: half past eight, clear. The sun low and warm through one side, a patch of it across the floor (the
 *   stage's key, narrowed to the patch, with no fall-off, so it is a sun's strength); the sky's cool light, part
 *   from above and part from the other side (the glass).
 * - lamp: night. The room dark blue (the house's night sky light), lit only by the things' own glows at the
 *   house's strengths.
 * - fire: night, one low warm source at floor height to one side, flickering (steady under reduced motion), and
 *   nothing else.
 */
import { Color, PointLight, Vector3, type Box3 } from 'three';
import { RIG } from '../../workshop/view/stage/light.ts';
import { LOOK } from '../../workshop/view/stage/index.ts';
import type { Showcase } from '../../workshop/view/catalogue/mount.ts';
import type { ThingId } from '../../workshop/view/world/contract.ts';

export const LIGHT_MODES = ['stage', 'morning', 'lamp', 'fire'] as const;
export type LightMode = (typeof LIGHT_MODES)[number];

/** The house's light, as builder-11 has it (see the header). */
export const HOUSE = {
  /** SKY_LIGHT: a full sun through the glass, the whole sky's light at strength 1 */
  sun: 5.2,
  ambient: 1.25,
  /** furnish.ts GLOW; a glowing thing it does not list gets { 30, 16 } */
  glow: {
    floorLamp: { intensity: 110, distance: 24 },
    tableLamp: { intensity: 34, distance: 16 },
    pendantGlobe: { intensity: 320, distance: 34 },
    lantern: { intensity: 30, distance: 16 },
  } as Partial<Record<ThingId, { intensity: number; distance: number }>>,
  glowElse: { intensity: 30, distance: 16 },
  /** index.ts: the fire at 140, reach 30; at night (lamps full) it burns at 0.45 + 0.55 = 1 of that */
  fire: { intensity: 140, distance: 30 },
  colours: {
    sun: '#ffe2b0', // standin-sun
    skyDay: '#a9c2dc', // standin-sky-light
    groundDay: '#6d5a44', // standin-ground-light
    night: '#33466e', // standin-night-light
    fire: '#ff9a4a', // fire-light
  },
  /** look.ts, the hall ('room') */
  look: { exposure: 1.55, lift: 0.14, saturation: 0.9, vignette: 0.32, env: 0.3, blur: 1.2, range: 0.12 },
} as const;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** stand-in.ts's sky at an hour, clear: the sun's direction, colour and strength, the sky's light. */
function skyAt(hour: number) {
  const DEG = Math.PI / 180;
  const el = 52 * Math.sin(((hour - 6.2) / 13.4) * Math.PI);
  const th = ((hour - 6) / 12) * Math.PI;
  const dir = new Vector3(Math.cos(th) * Math.cos(el * DEG), Math.sin(el * DEG), Math.sin(th) * Math.cos(el * DEG));
  const cloud = 0.1;
  const clear = 1 - cloud * 0.85;
  const dark = Math.min(1, 1 - smooth(-6, 40, el));
  const low = 1 - smooth(8, 35, el);
  const sun = new Color(HOUSE.colours.sun);
  sun.g *= 1 - 0.25 * low;
  sun.b *= 1 - 0.55 * low;
  const strength = smooth(17, 27, el) * clear;
  const sky = new Color(HOUSE.colours.skyDay).lerp(new Color(HOUSE.colours.night), smooth(0.3, 0.95, dark));
  const ground = new Color(HOUSE.colours.groundDay).lerp(new Color(HOUSE.colours.night), smooth(0.2, 0.9, dark));
  const amb = Math.max(0.06, (1 - dark) * (1 - cloud * 0.35)) * HOUSE.ambient;
  return { dir, sun, sunK: strength * HOUSE.sun * Math.min(1, dir.y * 8), sky, ground, amb };
}

/** light.ts fireFlicker: about 1, a slow swell under a quicker flutter; steady under reduced motion. */
function flicker(t: number, reduced: boolean): number {
  if (reduced) return 1;
  const v = 0.11 * Math.sin(t * 1.3) + 0.07 * Math.sin(t * 3.7 + 1.1) + 0.05 * Math.sin(t * 7.9 + 2.3) + 0.03 * Math.sin(t * 13.1 + 0.4);
  return Math.min(1.25, Math.max(0.7, 1 + v));
}

export function houseLight(
  mode: Exclude<LightMode, 'stage'>,
  o: {
    show: Showcase;
    all: Box3;
    centre: Vector3;
    glows: ReadonlyArray<{ light: PointLight; strength: number }>;
    mats: { setLit(v: number): void };
    onFrame(f: (dt: number) => void): void;
  },
): void {
  const st = o.show.stage, rig = st.lights;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const env0 = RIG.env.intensity;
  const size = o.all.getSize(new Vector3());
  // the room's look, and none of the bench's own post (its room fall-off, its teal shadows)
  LOOK.exposure = HOUSE.look.exposure;
  LOOK.grade.lift = HOUSE.look.lift;
  LOOK.grade.saturation = HOUSE.look.saturation;
  LOOK.vignette.amount = HOUSE.look.vignette;
  LOOK.focus.max = HOUSE.look.blur;
  LOOK.focus.range = HOUSE.look.range;
  st.passes.fog = false;
  st.passes.shadowTint = false;
  RIG.bounce.intensity = 0;
  RIG.wash.intensity = 0;

  const night = skyAt(0);
  const lampsOn = mode === 'lamp';
  o.mats.setLit(lampsOn ? 1 : 0);
  for (const g of o.glows) g.light.intensity = lampsOn ? g.strength : 0;

  if (mode === 'morning') {
    const sky = skyAt(8.5);
    // the sun's patch: the key, narrowed and pushed far off along the sun's direction, with no fall-off
    const at = new Vector3(o.all.min.x + size.x * 0.3, 0, o.centre.z + size.z * 0.08);
    const far = 90;
    const pos = at.clone().addScaledVector(sky.dir, far);
    RIG.key.decay = 0;
    RIG.key.intensity = sky.sunK;
    RIG.key.angle = Math.atan((Math.max(size.x, size.z) * 0.2) / far);
    RIG.key.penumbra = 0.25;
    rig.refresh();
    rig.setLamp({ level: 1 });
    rig.key.distance = 0;
    rig.setBulb([pos.x, pos.y, pos.z], [at.x, at.y, at.z]);
    rig.fitShadow(o.all.clone().expandByScalar(1));
    // the sky through the glass on the other side: low, cool, no shadow
    const side = o.centre.clone().add(new Vector3(-1, 0.55, 0.25).multiplyScalar(60));
    o.onFrame(() => {
      rig.key.color.copy(sky.sun);
      rig.key.intensity = sky.sunK;
      rig.hemi.color.copy(sky.sky);
      rig.hemi.groundColor.copy(sky.ground);
      rig.hemi.intensity = sky.amb * 0.6;
      rig.front.color.copy(sky.sky);
      rig.front.intensity = sky.amb * 0.6;
      rig.front.position.copy(side);
      rig.front.target.position.copy(o.centre);
      rig.front.target.updateMatrixWorld();
      rig.rim.intensity = 0;
      rig.bounce.intensity = 0;
      st.scene.environmentIntensity = env0 * HOUSE.look.env;
    });
    return;
  }

  // night: the key off, the room's sky the house's night
  rig.setLamp({ level: 0 });
  let fire: PointLight | null = null;
  if (mode === 'fire') {
    fire = new PointLight(new Color(HOUSE.colours.fire), HOUSE.fire.intensity, HOUSE.fire.distance, 2);
    fire.name = 'catalogue-fire';
    // low, at the catalogue's left, a little in front of its middle: a hearth's fire seen across a room
    fire.position.set(o.all.min.x - 1.5, 1.0, o.centre.z + size.z * 0.1);
    o.show.world.add(fire);
  }
  let t = 0;
  o.onFrame((dt) => {
    t += dt;
    rig.key.intensity = 0;
    rig.hemi.color.copy(night.sky);
    rig.hemi.groundColor.copy(night.ground);
    rig.hemi.intensity = night.amb;
    rig.front.intensity = 0;
    rig.rim.intensity = 0;
    rig.bounce.intensity = 0;
    st.scene.environmentIntensity = env0 * HOUSE.look.env;
    if (fire) fire.intensity = HOUSE.fire.intensity * flicker(t, reduced);
  });
}
