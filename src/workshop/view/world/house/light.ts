/**
 * The rooms' own light (WD1), from the sky's state: daylight through the glass from the sun's side (one shadowed
 * directional light, so the walls and the frame cast the windows' shapes across the floor; by night the low moon's,
 * WD1c), the whole sky's light through the glass (the stage's hemisphere, recoloured), lamps coming on as it darkens
 * and turned down after midnight, and the fire, always burning. The light count never changes after the first frame
 * (every shader would recompile): lamps go to zero, they are never removed.
 *
 * The pure part (levels, flicker) is here with the lights so a test can hold it without a renderer.
 */
import { Color, DirectionalLight, Object3D, PointLight, Vector3, type Mesh, type MeshBasicMaterial } from 'three';
import type { Rgb, SkyState, V3, ViewId } from '../contract.ts';
import { houseLinear, type HouseColour } from '../palette/house.ts';
import { SHADOW_LAYER } from '../../kit/realize.ts';
import { lightPoolMesh } from '../kit/house-light.ts';
import { lightPoolMaterial } from '../materials/house.ts';

/** How the sky's strengths turn into this stage's light units (calibrated against the bench's lamp). */
export const SKY_LIGHT = {
  /** a full sun through the glass */
  sun: 5.2,
  /** a full moon (the sky's moon is at most about 0.35): low in the east, long pale panes across the floors (WD1c) */
  moon: 15,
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

const smoothstep = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/**
 * The house turned down for the night (WD1c): the share of their light the lamps keep at an hour. All of it through
 * the evening; after midnight it eases to `low` by one, and stays there until the morning, by which time daylight has
 * taken them out (`lampLevel`); all of it again from `back` to `full`, so a dark day's lamps (a storm at noon) burn as
 * they always did. The fire is not turned down, nor the bench's own light.
 */
export const TURN_DOWN = { from: 0, to: 1, low: 0.5, back: 9, full: 10 } as const;
export function nightShare(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  const T = TURN_DOWN;
  if (h < T.to) return 1 - (1 - T.low) * smoothstep((h - T.from) / (T.to - T.from));
  if (h < T.back) return T.low;
  return T.low + (1 - T.low) * smoothstep((h - T.back) / (T.full - T.back));
}

/**
 * The lamps follow the turning down by the wall's time as well as by the hour: its target smoothed twice (`seconds`
 * each) and the share never moving by more than `rate` a second, so the development clock at its fastest, or the
 * hour dragged from evening to deep night, makes one slow change and never a step. Neither stage can overshoot: each
 * moves only toward what it follows.
 */
export const TURN_EASE = { seconds: 1.5, rate: 0.08 } as const;
export interface Turned {
  /** the target, smoothed once */
  a: number;
  /** the share the lamps keep now */
  v: number;
}
export function turnDown(prev: Turned | null, target: number, dt: number): Turned {
  if (!prev) return { a: target, v: target };
  const e = 1 - Math.exp(-Math.max(0, dt) / TURN_EASE.seconds);
  const a = prev.a + (target - prev.a) * e;
  const most = TURN_EASE.rate * Math.max(0, dt);
  const v = prev.v + Math.max(-most, Math.min(most, (a - prev.v) * e));
  return { a, v };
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
  /** the pool of light it paints on the floor under it (kit/house-light.ts): its middle and its radius */
  pool?: { at: V3; radius: number };
}

/**
 * A window the sky's own light comes in by: a real light a little inside it (when a view lists it), the colour of the
 * sky, as strong as the day is. `night` is the share it has once the day has gone (`NIGHT`: the cool of the night sky
 * through the glass, a painter's blue against the lamps' amber, no white in it); 0, none.
 */
export interface SkySpec {
  id: string;
  at: V3;
  /** in full daylight */
  intensity: number;
  distance: number;
  night?: number;
  /** the moon through this glass (WD1c): `normal` the glass's outward normal, `gain` its light when the moon stands
   *  square to the glass at full strength (by night only; less as the moon stands aslant to it), toward the moon's colour */
  moon?: { normal: V3; gain: number };
  /** a pool of its night light painted on the floor before the glass (WD1c: the night's blue is lost on warm wood under
   *  a real light alone), by night only: its middle and radius */
  pool?: { at: V3; radius: number };
}

/** How many real point lights the house keeps (`views`): the count never changes, they move between sources. */
export const SLOTS = 4;
/** A lamp's shade reads as on long before its light is at full: the shades' glow is its light's share times this. */
const SHADE_GAIN = 2.5;
/** How much of their glow the shades give up for each share of light the night takes from the lamps. */
const SHADE_TURN = 0.5;
/** How bright a painted pool is against its lamp's light, at full. */
const POOL_GAIN = 0.42;
/** How bright a window's painted pool is for each share of its full daylight it gives by night. */
const WINDOW_POOL = 0.12;
/** The sun's shadow is drawn again when its direction has turned this far (radians), or at least this often (s). */
const SHADOW_STEP = (0.4 * Math.PI) / 180;
const SHADOW_EVERY = 2;
/** The day's share (from `ambient.strength`: 0 night, 1 day) under which a window's light is the night's (its night
 *  share, no white in its hue), and over which it is the day's alone: the default dusk's is 0.29 in a storm, 0.57
 *  clear, so at the default hour every window is as it was before the night's own light (WD1c). */
const NIGHT = [0.03, 0.25] as const;


/** The share a source keeps at travel progress k: sources only in the view left fade out, then those only in the next fade in. */
export function slotWeight(inA: boolean, inB: boolean, k: number): number {
  if (inA && inB) return 1;
  const s = (x: number): number => {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  };
  if (inA) return 1 - s(k * 2);
  if (inB) return s(k * 2 - 1);
  return 0;
}

const col = (c: HouseColour): Color => new Color(...houseLinear(c));
const setRgb = (c: Color, v: Rgb, k = 1): Color => c.fromArray(v).multiplyScalar(k);

interface Source {
  id: string;
  at: Vector3;
  colour: Color;
  distance: number;
  /** this frame's strength */
  power: number;
  pool: { mesh: Mesh; material: MeshBasicMaterial } | null;
}

/**
 * The lights the house adds to the scene: the sun (or moon) through the glass, the lamps, the fire. `apply(sky, t, w)`
 * sets them for this frame; `w` is how much of the house's own lighting is wanted (1 in the house's views, 0 in the
 * bench's own, between while travelling).
 *
 * With `views` (the default on the page) the lamps and the fire are sources, not lights: a fixed set of `SLOTS` point
 * lights is given each frame to the sources the current view lists (house/furnish.ts VIEW_LIGHTS), cross-faded while
 * travelling, and every lamp without a real light reads as lit by its glowing shade and its painted pool. Without it,
 * one point light per lamp and one for the fire. With `shadow: 'static'` the sun's shadow map is drawn only when the
 * sun has moved (and now and then, for whatever moved under it).
 */
export class HouseLights {
  readonly root = new Object3D();
  readonly sun: DirectionalLight;
  /** the real point lights: one per lamp then the fire, or the SLOTS */
  readonly points: PointLight[] = [];
  readonly sources: Source[] = [];
  private readonly fireSrc: Source;
  private readonly fireAt: Vector3;
  private readonly fireBase: number;
  private readonly centre: Vector3;
  private readonly reach: number;
  private readonly reducedMotion: boolean;
  private readonly views: Readonly<Record<ViewId, readonly string[]>> | null;
  private readonly staticShadow: boolean;
  private readonly flashColour = col('standin-flash');
  private readonly tmp = new Color();
  private readonly shadowDir = new Vector3(0, 0, 0);
  private shadowAge = Infinity;
  /** the windows' painted pools (by night), apart from the lamps' */
  readonly windowPools = new Object3D();
  private blend: { a: ViewId; b: ViewId; k: number } = { a: 'room', b: 'room', k: 0 };
  /** the share of each source's light a real light gives this frame (0..1) */
  readonly real = new Map<string, number>();
  private readonly byId: Map<string, Source>;
  /** each lamp's full strength and the share it keeps by day, in the order of the lamps */
  private readonly specPower: number[];
  private readonly specDay: number[];
  /** the windows the sky's light comes in by (sources a view may give a slot, never lamps) */
  private readonly skies: Array<{ src: Source; spec: SkySpec }>;
  /** 0..1 this frame: how lit the lamps' shades, globes and flames are (the strongest share of a lamp in view) */
  shades = 0;

  constructor(o: {
    centre: V3;
    reach: number;
    lamps: readonly LampSpec[];
    fire: { at: V3; intensity: number; distance: number };
    skies?: readonly SkySpec[];
    reducedMotion: boolean;
    views?: Readonly<Record<ViewId, readonly string[]>> | null;
    shadow?: 'static' | 'live';
  }) {
    this.root.name = 'house-lights';
    this.centre = new Vector3(...o.centre);
    this.reach = o.reach;
    this.reducedMotion = o.reducedMotion;
    this.views = o.views ?? null;
    this.staticShadow = o.shadow !== 'live';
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
    s.autoUpdate = !this.staticShadow;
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
      let pool: Source['pool'] = null;
      if (this.views && spec.pool) {
        const material = lightPoolMaterial();
        const mesh = lightPoolMesh(material, spec.pool.radius, this.sources.length + 1);
        mesh.position.set(...spec.pool.at);
        mesh.updateMatrix();
        mesh.matrixAutoUpdate = false;
        this.root.add(mesh);
        pool = { mesh, material };
      }
      this.sources.push({ id: spec.id, at: new Vector3(...spec.at), colour: spec.light ? new Color().fromArray(spec.light) : col(spec.colour), distance: spec.distance, power: 0, pool });
    }
    this.fireAt = new Vector3(...o.fire.at);
    this.fireSrc = { id: 'fire', at: new Vector3(...o.fire.at), colour: col('fire-light'), distance: o.fire.distance, power: 0, pool: null };
    this.sources.push(this.fireSrc);
    this.skies = (o.skies ?? []).map((spec, i) => {
      let pool: Source['pool'] = null;
      if (spec.pool) {
        const material = lightPoolMaterial();
        const mesh = lightPoolMesh(material, spec.pool.radius, 101 + i);
        mesh.name = `house-window-pool:${spec.id}`;
        mesh.position.set(...spec.pool.at);
        mesh.updateMatrix();
        mesh.matrixAutoUpdate = false;
        mesh.visible = false;
        this.windowPools.add(mesh);
        pool = { mesh, material };
      }
      return { spec, src: { id: spec.id, at: new Vector3(...spec.at), colour: new Color(), distance: spec.distance, power: 0, pool } };
    });
    if (this.windowPools.children.length) this.root.add(this.windowPools);
    this.byId = new Map([...this.sources, ...this.skies.map((s) => s.src)].map((s) => [s.id, s]));
    this.specPower = o.lamps.map((l) => l.intensity);
    this.specDay = o.lamps.map((l) => l.day ?? 0);
    this.fireBase = o.fire.intensity;
    const n = this.views ? SLOTS : this.sources.length;
    for (let i = 0; i < n; i++) {
      // (a slot starts on some source; which one does not matter, the frame sets it)
      const src = this.sources[Math.min(i, this.sources.length - 1)]!;
      const light = new PointLight(src.colour, 0, src.distance, 2);
      light.name = this.views ? `house-light-slot:${i}` : `house-light:${src.id}`;
      light.position.copy(src.at);
      this.root.add(light);
      this.points.push(light);
    }
  }

  /** Which views' lights are wanted: travelling from `a` to `b` at progress k (0..1); at rest a = b. */
  setViews(a: ViewId, b: ViewId, k: number): void {
    this.blend = { a, b, k };
  }

  /**
   * Light this frame from the sky. `t` is time in seconds (for the fire), `w` the house's share (see the class),
   * `lit` the lamps' level if the caller eases it (default: straight from the sky's darkness), `night` the share of
   * their light the lamps keep for the hour (`nightShare`, eased: 1 through the evening; the fire keeps all of its).
   */
  apply(sky: SkyState, t: number, w: number, lit?: number, dt = 1 / 60, night = 1): void {
    // the sun or the moon, whichever gives more light, through the glass (one shadowed light, so the walls and the bars
    // throw the windows' shapes: the sun's by day, by night the low moon's long pale panes across the floors)
    const sunK = Math.max(0, Math.min(2, sky.sun.strength)) * SKY_LIGHT.sun;
    const moonK = Math.max(0, Math.min(2, sky.moon.strength)) * SKY_LIGHT.moon;
    const by = sunK >= moonK ? sky.sun : sky.moon;
    const k = Math.max(sunK, moonK);
    const d = by.dir;
    this.sun.position.set(this.centre.x + d[0] * this.reach * 2, this.centre.y + d[1] * this.reach * 2, this.centre.z + d[2] * this.reach * 2);
    setRgb(this.sun.color, by.colour);
    // a sun under the horizon lights nothing (its light would come up through the floor)
    this.sun.intensity = d[1] > 0.01 ? k * w * Math.min(1, d[1] * 8) : 0;
    if (this.staticShadow) {
      // its shadow is drawn again only when it has turned, or now and then for what moved under it; never while dark
      this.shadowAge += dt;
      const len = Math.hypot(d[0], d[1], d[2]) || 1;
      const cos = (d[0] * this.shadowDir.x + d[1] * this.shadowDir.y + d[2] * this.shadowDir.z) / len;
      if (this.sun.intensity > 0 && (cos < Math.cos(SHADOW_STEP) || this.shadowAge > SHADOW_EVERY)) {
        this.sun.shadow.needsUpdate = true;
        this.shadowDir.set(d[0] / len, d[1] / len, d[2] / len);
        this.shadowAge = 0;
      }
    }
    // the sources' strengths: the lamps on as it darkens; the fire whatever the hour, more as the day goes
    const level = lit ?? lampLevel(sky.dark);
    // (turned down for the night: the lamps keep `night` of their light; one left on by day keeps its day share)
    const lamps = level * night;
    for (let i = 0; i < this.sources.length - 1; i++) this.sources[i]!.power = this.specPower[i]! * Math.max(lamps, this.specDay[i]!) * w;
    this.fireSrc.power = this.fireBase * fireFlicker(t, this.reducedMotion) * (0.45 + 0.55 * level) * Math.max(0.15, w);
    // the fire's light wanders a little as the flames lean (so the light on the stone moves); still under reduced motion
    if (!this.reducedMotion) this.fireSrc.at.set(this.fireAt.x + 0.16 * Math.sin(t * 1.7) + 0.06 * Math.sin(t * 4.3), this.fireAt.y + 0.1 * Math.sin(t * 2.3 + 1), this.fireAt.z);
    // the windows: the sky's colour (its hue, a little toward white), as strong as the day, or their night share
    const day = Math.min(1, Math.max(0, (sky.ambient.strength - 0.06) / 0.94));
    for (const { src, spec } of this.skies) {
      const c = sky.ambient.sky;
      const m = Math.max(1e-4, c[0], c[1], c[2]);
      // (its hue: the brightest channel to 1, then three tenths of the way to white; by night none, so the night sky's
      // light reads as blue against the lamps' amber, not as grey. Its night share comes only once the day has gone, so
      // dusk in every weather keeps the daylight it had)
      const nightness = 1 - smoothstep((day - NIGHT[0]) / (NIGHT[1] - NIGHT[0]));
      const white = 0.3 * (1 - nightness);
      src.colour.fromArray(c).multiplyScalar((1 - white) / m).addScalar(white);
      const p = spec.intensity * Math.max(day, (spec.night ?? 0) * nightness);
      // the moon, when it stands before this glass: more light, and of its paler blue
      const md = sky.moon.dir, n = spec.moon?.normal;
      const mp = spec.moon && n ? spec.moon.gain * Math.max(0, md[0] * n[0] + md[1] * n[1] + md[2] * n[2]) * Math.max(0, Math.min(1, sky.moon.strength)) * (1 - day) : 0;
      if (mp > 0) {
        const mc = sky.moon.colour;
        const mm = Math.max(1e-4, mc[0], mc[1], mc[2]);
        this.tmp.fromArray(mc).multiplyScalar((1 - white) / mm).addScalar(white);
        src.colour.lerp(this.tmp, mp / (p + mp));
      }
      src.power = (p + mp) * w;
      // its painted pool: its night light alone (none at dusk, none by day)
      if (src.pool) {
        const k = ((spec.night ?? 0) * nightness + mp / spec.intensity) * WINDOW_POOL * w;
        src.pool.material.color.copy(src.colour).multiplyScalar(k);
        src.pool.mesh.visible = k > 0.002;
      }
    }
    this.real.clear();
    // the shades: as lit as the strongest lamp of those this view lights (a lamp left on by day included); turned down
    // for the night they dim by less than their light does (a lamp turned low still glows)
    const shadesFrom = (weights: ReadonlyMap<string, number>): number => {
      let s = level;
      for (let i = 0; i < this.sources.length - 1; i++) {
        const wi = weights.get(this.sources[i]!.id);
        if (wi) s = Math.max(s, this.specDay[i]! * wi);
      }
      return Math.min(1, s * SHADE_GAIN) * (1 - SHADE_TURN * (1 - night));
    };
    if (!this.views) {
      for (let i = 0; i < this.points.length; i++) {
        this.points[i]!.intensity = this.sources[i]!.power;
        this.real.set(this.sources[i]!.id, 1);
      }
      this.shades = shadesFrom(this.real);
      return;
    }
    // the slots: the sources both views want at full, then those leaving or arriving, cross-faded
    const A = this.views[this.blend.a], B = this.views[this.blend.b];
    const want: Array<[string, number]> = [];
    for (const id of A) if (B.includes(id)) want.push([id, 1]);
    const k2 = this.blend.k;
    const moving = k2 < 0.5 ? A.filter((id) => !B.includes(id)).map((id) => [id, slotWeight(true, false, k2)] as [string, number]) : B.filter((id) => !A.includes(id)).map((id) => [id, slotWeight(false, true, k2)] as [string, number]);
    want.push(...moving);
    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i]!;
      const wnt = want[i];
      const src = wnt ? this.byId.get(wnt[0]) : undefined;
      if (!wnt || !src) {
        p.intensity = 0;
        continue;
      }
      p.position.copy(src.at);
      p.color.copy(src.colour);
      p.distance = src.distance;
      p.intensity = src.power * wnt[1];
      this.real.set(src.id, wnt[1]);
    }
    this.shades = shadesFrom(this.real);
    // the painted pools: a lamp's own light where it has no real one
    for (let i = 0; i < this.sources.length - 1; i++) {
      const s = this.sources[i]!;
      if (!s.pool) continue;
      const k = (s.power / Math.max(1e-6, this.specPower[i]!)) * (1 - (this.real.get(s.id) ?? 0)) * POOL_GAIN;
      s.pool.material.color.copy(s.colour).multiplyScalar(k);
      s.pool.mesh.visible = k > 0.002;
    }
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
