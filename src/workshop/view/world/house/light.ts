/**
 * The rooms' own light (WD1), from the sky's state: daylight through the glass from the sun's side (one shadowed
 * directional light, so the walls and the frame cast the windows' shapes across the floor), the whole sky's light
 * through the glass (the stage's hemisphere, recoloured), lamps coming on as it darkens, and the fire, always
 * burning. The light count never changes after the first frame (every shader would recompile): lamps go to zero,
 * they are never removed.
 *
 * The pure part (levels, flicker) is here with the lights so a test can hold it without a renderer.
 */
import { Color, DirectionalLight, Object3D, PointLight, Vector3 } from 'three';
import type { Rgb, SkyState, V3 } from '../contract.ts';
import { houseLinear, type HouseColour } from '../palette/house.ts';
import { SHADOW_LAYER } from '../../kit/realize.ts';

/** How the sky's strengths turn into this stage's light units (calibrated against the bench's lamp). */
export const SKY_LIGHT = {
  /** a full sun through the glass */
  sun: 5.2,
  /** a full moon */
  moon: 0.9,
  /** the whole sky's light, at strength 1 */
  ambient: 1.25,
  /** the cold light of a lightning flash, added to the sky's */
  flash: 4,
} as const;

/** How bright the lamps are at this darkness: off in daylight, coming on through dusk, full by night. */
export function lampLevel(dark: number): number {
  const t = Math.min(1, Math.max(0, (dark - 0.18) / (0.72 - 0.18)));
  return t * t * (3 - 2 * t);
}

/**
 * The fire's breath at time t (seconds): about 1, never below 0.7 nor above 1.25; a slow swell under a quicker
 * flutter, never a strobe. Deterministic, from incommensurate sines. Under reduced motion the fire is steady (1).
 */
export function fireFlicker(t: number, reducedMotion = false): number {
  if (reducedMotion) return 1;
  const v = 0.11 * Math.sin(t * 1.3) + 0.07 * Math.sin(t * 3.7 + 1.1) + 0.05 * Math.sin(t * 7.9 + 2.3) + 0.03 * Math.sin(t * 13.1 + 0.4);
  return Math.min(1.25, Math.max(0.7, 1 + v));
}

/** A lamp the house hangs: where, how strong at full, how far it reaches, and its colour. */
export interface LampSpec {
  id: string;
  at: V3;
  intensity: number;
  distance: number;
  colour: HouseColour;
  /** the thing's own colour for its light (contract `glow.colour`), if it gives one */
  light?: Rgb;
  /** 0..1, the share it keeps by day (a lamp someone has left on) */
  day?: number;
}

const col = (c: HouseColour): Color => new Color(...houseLinear(c));
const setRgb = (c: Color, v: Rgb, k = 1): Color => c.fromArray(v).multiplyScalar(k);

/**
 * The lights the house adds to the scene: the sun (or moon) through the glass, the lamps, the fire. `apply(sky, t, w)`
 * sets them for this frame; `w` is how much of the house's own lighting is wanted (1 in the house's views, 0 in the
 * bench's own, between while travelling).
 */
export class HouseLights {
  readonly root = new Object3D();
  readonly sun: DirectionalLight;
  readonly lamps: Array<{ spec: LampSpec; light: PointLight }> = [];
  readonly fire: PointLight;
  private readonly fireBase: number;
  private readonly centre: Vector3;
  private readonly reach: number;
  private readonly reducedMotion: boolean;
  private readonly flashColour = col('standin-flash');
  private readonly tmp = new Color();

  constructor(o: { centre: V3; reach: number; lamps: readonly LampSpec[]; fire: { at: V3; intensity: number; distance: number }; reducedMotion: boolean }) {
    this.root.name = 'house-lights';
    this.centre = new Vector3(...o.centre);
    this.reach = o.reach;
    this.reducedMotion = o.reducedMotion;
    // the sun: one shadowed directional light whose camera covers the whole building
    this.sun = new DirectionalLight(col('lamp-warm'), 0);
    this.sun.name = 'house-sun';
    this.sun.castShadow = true;
    const s = this.sun.shadow;
    s.mapSize.set(2048, 2048);
    s.radius = 3;
    s.blurSamples = 8;
    s.bias = -0.0005;
    s.normalBias = 0.05;
    const cam = s.camera;
    cam.left = -o.reach;
    cam.right = o.reach;
    cam.top = o.reach;
    cam.bottom = -o.reach;
    cam.near = 1;
    cam.far = o.reach * 4;
    cam.layers.enable(SHADOW_LAYER);
    this.sun.target.position.copy(this.centre);
    this.root.add(this.sun, this.sun.target);
    for (const spec of o.lamps) {
      const light = new PointLight(spec.light ? new Color().fromArray(spec.light) : col(spec.colour), 0, spec.distance, 2);
      light.name = `house-lamp:${spec.id}`;
      light.position.set(...spec.at);
      this.root.add(light);
      this.lamps.push({ spec, light });
    }
    this.fire = new PointLight(col('fire-light'), o.fire.intensity, o.fire.distance, 2);
    this.fire.name = 'house-fire';
    this.fire.position.set(...o.fire.at);
    this.fireBase = o.fire.intensity;
    this.root.add(this.fire);
  }

  /**
   * Light this frame from the sky. `t` is time in seconds (for the fire), `w` the house's share (see the class),
   * `lit` the lamps' level if the caller eases it (default: straight from the sky's darkness).
   */
  apply(sky: SkyState, t: number, w: number, lit?: number): void {
    // the sun or the moon, whichever gives more light, through the glass
    const sunK = Math.max(0, Math.min(2, sky.sun.strength)) * SKY_LIGHT.sun;
    const moonK = Math.max(0, Math.min(2, sky.moon.strength)) * SKY_LIGHT.moon;
    const by = sunK >= moonK ? sky.sun : sky.moon;
    const k = Math.max(sunK, moonK);
    const d = by.dir;
    this.sun.position.set(this.centre.x + d[0] * this.reach * 2, this.centre.y + d[1] * this.reach * 2, this.centre.z + d[2] * this.reach * 2);
    setRgb(this.sun.color, by.colour);
    // a sun under the horizon lights nothing (its light would come up through the floor)
    this.sun.intensity = d[1] > 0.01 ? k * w * Math.min(1, d[1] * 8) : 0;
    // the lamps: on as it darkens
    const level = lit ?? lampLevel(sky.dark);
    for (const { spec, light } of this.lamps) light.intensity = spec.intensity * Math.max(level, spec.day ?? 0) * w;
    // the fire burns whatever the hour; it matters more as the day goes
    this.fire.intensity = this.fireBase * fireFlicker(t, this.reducedMotion) * (0.45 + 0.55 * level) * Math.max(0.15, w);
  }

  /** The sky's light for the hemisphere: its colours and its strength (with a lightning flash's cold added). */
  ambient(sky: SkyState, sky0: Color, ground0: Color): { sky: Color; ground: Color; intensity: number } {
    const flash = this.reducedMotion ? 0 : sky.flash;
    setRgb(sky0, sky.ambient.sky);
    setRgb(ground0, sky.ambient.ground);
    if (flash > 0) sky0.lerp(this.tmp.copy(this.flashColour), Math.min(1, flash));
    return { sky: sky0, ground: ground0, intensity: Math.max(0, sky.ambient.strength) * SKY_LIGHT.ambient + flash * SKY_LIGHT.flash };
  }

  /** How bright the lamps are now (0..1), for the glowing parts of the lamps. */
  level(sky: SkyState): number {
    return lampLevel(sky.dark);
  }
}
