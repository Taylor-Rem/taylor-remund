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
import { lightPoolMesh, shadowScreen } from '../kit/house-light.ts';
import { lightPoolMaterial, screenMaterial } from '../materials/house.ts';

/** How the sky's strengths turn into this stage's light units (calibrated against the bench's lamp). */
export const SKY_LIGHT = {
  /** a full sun through the glass */
  sun: 5.2,
  /** a clear full moon through the glass, low in the south-east (WD1c): long pale panes across the floors of the lounge
   *  and the hall. The sun's is 5.2; this is the brightest the moon's light indoors can be (`MOON` for how it falls off
   *  under cloud; `MOON_SCREENS` in index.ts for where it is kept out) */
  moon: 3.5,
  /** the whole sky's light, at strength 1 */
  ambient: 1.25,
  /** the cold light of a lightning flash, added to the sky's */
  flash: 4,
} as const;

/**
 * The moon's light indoors against the sky's moon (WD1c): `full` is a clear full moon's strength in the sky (its most),
 * and the light goes as the `power` of the sky's moon against it, so a clear moon gives all of `SKY_LIGHT.moon` and a
 * moon behind cloud, mist or rain all but none (cloudy is a third of clear in the sky: a twenty-seventh indoors). No
 * hard-edged panes on the floor from a moon nobody can see.
 */
export const MOON = { full: 0.35, power: 3 } as const;

/** How bright the lamps are at this darkness: off in daylight, coming on through dusk, full by night. */
export function lampLevel(dark: number): number {
  const t = Math.min(1, Math.max(0, (dark - 0.18) / (0.72 - 0.18)));
  return t * t * (3 - 2 * t);
}

/** How much of a sun's or a moon's light comes in by the glass as it stands this high (none under the horizon). */
const high = (d: V3): number => (d[1] > 0.01 ? Math.min(1, d[1] * 8) : 0);

const smoothstep = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/**
 * The house turned down for the night (WD1c): the share of their light the lamps keep at an hour. All of it through
 * the evening; after midnight it eases to `low` by one, and stays there until the house wakes at dawn, `back` to
 * `full`: on a clear morning the daylight is taking the lamps out then (`lampLevel`), so the waking is not seen; on a
 * dark one (cloud, rain, snow, fog, a storm) they burn at full all morning. The fire is not turned down, nor the
 * bench's own light.
 */
export const TURN_DOWN = { from: 0, to: 1, low: 0.5, back: 5.5, full: 6.5 } as const;
export function nightShare(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  const T = TURN_DOWN;
  if (h < T.to) return 1 - (1 - T.low) * smoothstep((h - T.from) / (T.to - T.from));
  if (h < T.back) return T.low;
  return T.low + (1 - T.low) * smoothstep((h - T.back) / (T.full - T.back));
}

/**
 * A value that follows its target by the wall's time as well as by the hour: the target smoothed twice (`seconds`
 * each) and the value never moving by more than `rate` a second, so the development clock at its fastest, or the hour
 * dragged across the night, makes one slow change and never a step. Neither stage can overshoot: each moves only
 * toward what it follows. The first frame takes the target at once (a page opening at two opens as at two), and a
 * frame with no time that can be counted (none, negative, not a number) changes nothing. Kept in place, frame to frame.
 */
export interface Ease {
  seconds: number;
  rate: number;
}
export interface Eased {
  /** the target, smoothed once */
  a: number;
  /** the value now */
  v: number;
}
export function ease(state: Eased | null, target: number, dt: number, e: Ease): Eased {
  if (!state) return { a: target, v: target };
  if (!(dt > 0) || !Number.isFinite(dt) || !Number.isFinite(target)) return state;
  const k = 1 - Math.exp(-dt / e.seconds);
  state.a += (target - state.a) * k;
  const most = e.rate * dt;
  state.v += Math.max(-most, Math.min(most, (state.a - state.v) * k));
  // (within a millionth it is there: a light gone is 0, not a tail that keeps its shadow being drawn)
  if (Math.abs(state.a - target) < 1e-6) state.a = target;
  if (state.a === target && Math.abs(state.v - target) < 1e-6) state.v = target;
  return state;
}

/** The lamps' turning down: from all of their light to half takes at least six seconds of wall time. */
export const TURN_EASE: Ease = { seconds: 1.5, rate: 0.08 };
export type Turned = Eased;
export function turnDown(prev: Turned | null, target: number, dt: number): Turned {
  return ease(prev, target, dt, TURN_EASE);
}

/** The sun's and the moon's light through the glass: when either goes behind a ridge or a wall (the sky's strength
 *  steps there), its light indoors takes at least two seconds of wall time to go, or to come, whatever the clock. */
export const LIGHT_EASE: Ease = { seconds: 0.3, rate: 0.5 };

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
  /** (WD1c) by night its light is the night sky's own hue with no white in it, held at its `night` share from the day's
   *  fall on (never dipping under it first), and the moon adds to it. Without it, as the windows always were: the sky's
   *  hue three tenths toward white, and `max(day, night × (1 − day))` */
  cool?: boolean;
  /** the moon through this glass (a `cool` window, WD1c): `normal` the glass's outward normal, `gain` the light it adds
   *  when a clear full moon stands square to the glass (by night only; less as it stands aslant, as `MOON` under cloud),
   *  toward the moon's colour */
  moon?: { normal: V3; gain: number };
  /** a pool of its night light painted on the floor before the glass (WD1c: the night's blue is lost on warm wood under
   *  a real light alone), by night only: its middle and radius */
  pool?: { at: V3; radius: number };
}

/**
 * Where the moon's light through one glass would fall hard on a wall and read as a fault (WD1c: the skylight's slab on
 * the loft's west gable, a bright hard parallelogram): the glass is screened from the moon's shadowed light and this
 * faint soft trace is painted there instead, as the pools are, where its light would land. `from` the glass's middle,
 * `normal` its outward normal, `wall` the x of the wall (one facing east), `floor` and `top(z)` the wall's lowest and
 * highest y, `size` the trace's half height and half width.
 */
export interface MoonTrace {
  from: V3;
  normal: V3;
  wall: number;
  floor: number;
  top: (z: number) => number;
  size: [number, number];
}

/** How many real point lights the house keeps (`views`): the count never changes, they move between sources. */
export const SLOTS = 4;
/** A lamp's shade reads as on long before its light is at full: the shades' glow is its light's share times this. */
const SHADE_GAIN = 2.5;
/** How much of their glow the shades give up for each share of light the night takes from the lamps. */
const SHADE_TURN = 0.5;
/** How bright a painted pool is against its lamp's light, at full. */
const POOL_GAIN = 0.42;
/** How bright a window's painted pool is at night (more with the moon, as its light is more). */
const WINDOW_POOL = 0.07;
/** How bright the moon's trace is (`MoonTrace`) with a clear full moon square to its glass: a third or so of the hard
 *  light it stands for. */
const MOON_TRACE = 0.5;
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
  /** where the light through the glass comes from this frame */
  private readonly dir: [number, number, number] = [0, 1, 0];
  /** the windows' night pools' colour (its brightest channel 1) */
  private readonly nightPool = new Color();
  private readonly shadowDir = new Vector3(0, 0, 0);
  private shadowAge = Infinity;
  /** the windows' painted pools (by night), apart from the lamps' */
  readonly windowPools = new Object3D();
  private blend: { a: ViewId; b: ViewId; k: number } = { a: 'room', b: 'room', k: 0 };
  /** what keeps the moon's shadowed light out where it should not fall (cast only while the moon gives it) */
  private readonly screens: Mesh[] = [];
  /** the moon's faint soft trace where its light through a glass would fall hard on one wall (`MoonTrace`) */
  private readonly trace: { spec: MoonTrace; mesh: Mesh; material: MeshBasicMaterial } | null;
  /** the sun's and the moon's light through the glass, eased by the wall's time (`LIGHT_EASE`) */
  private sunEased: Eased | null = null;
  private moonEased: Eased | null = null;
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
    /** boxes the moon's shadowed light does not pass (each min and max corner), and its trace instead */
    moonScreens?: ReadonlyArray<{ min: V3; max: V3 }>;
    moonTrace?: MoonTrace;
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
    const screenMat = screenMaterial();
    for (const b of o.moonScreens ?? []) {
      const mesh = shadowScreen(screenMat, b.min, b.max);
      mesh.visible = false;
      this.screens.push(mesh);
      this.root.add(mesh);
    }
    if (o.moonTrace) {
      const material = lightPoolMaterial();
      const mesh = lightPoolMesh(material, 1, 131);
      mesh.name = 'house-moon-trace';
      mesh.visible = false;
      this.root.add(mesh);
      this.trace = { spec: o.moonTrace, mesh, material };
    } else this.trace = null;
    this.nightPool.fromArray(houseLinear('night-pool'));
    this.nightPool.multiplyScalar(1 / Math.max(this.nightPool.r, this.nightPool.g, this.nightPool.b));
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
    // (each as much as it stands high enough to come in by, eased by the wall's time, so a sun or a moon going behind a
    // ridge fades indoors at any clock; the moon's as its share of a clear full one, cubed, so through cloud it is all
    // but gone)
    const step = Math.min(0.1, dt);
    this.sunEased = ease(this.sunEased, Math.max(0, Math.min(2, sky.sun.strength)) * high(sky.sun.dir), step, LIGHT_EASE);
    this.moonEased = ease(this.moonEased, Math.min(1, Math.max(0, sky.moon.strength / MOON.full)) ** MOON.power * high(sky.moon.dir), step, LIGHT_EASE);
    const sunK = this.sunEased.v * SKY_LIGHT.sun;
    const moonK = this.moonEased.v * SKY_LIGHT.moon;
    const by = sunK >= moonK ? sky.sun : sky.moon;
    const k = Math.max(sunK, moonK);
    // (a sun or a moon under the horizon lights nothing: its light would come up through the floor. At rest its light
    // there is none already; while it is still fading, at a fast clock, it comes from just over the horizon instead)
    const d = this.dir;
    d[0] = by.dir[0];
    d[1] = k > 0 ? Math.max(by.dir[1], 0.01) : by.dir[1];
    d[2] = by.dir[2];
    this.sun.position.set(this.centre.x + d[0] * this.reach * 2, this.centre.y + d[1] * this.reach * 2, this.centre.z + d[2] * this.reach * 2);
    setRgb(this.sun.color, by.colour);
    this.sun.intensity = k * w;
    // (the screens cast while the moon gives the light, never the sun's: by day the house is as it was; they change
    // only when the light passes between the two, when its direction turns and its shadow is drawn again anyway)
    const moonLit = by === sky.moon && this.sun.intensity > 0;
    for (const m of this.screens) m.visible = moonLit;
    if (this.trace) this.placeTrace(moonLit ? d : null, by.colour, moonK * w);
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
      const night = spec.night ?? 0;
      if (!spec.cool) {
        // (as the windows always were: the sky's hue three tenths toward white)
        src.colour.fromArray(c).multiplyScalar(0.7 / m).addScalar(0.3);
        src.power = spec.intensity * Math.max(day, night * (1 - day)) * w;
        continue;
      }
      // (its hue: the brightest channel to 1, then three tenths of the way to white; by night none, so the night sky's
      // light reads as blue against the lamps' amber, not as grey. Its light falls with the day to its night share and
      // stays there, never under it first; the share is under the day's at the default dusk in every weather, so the
      // dusk keeps the daylight it had)
      const nightness = 1 - smoothstep((day - NIGHT[0]) / (NIGHT[1] - NIGHT[0]));
      const white = 0.3 * (1 - nightness);
      src.colour.fromArray(c).multiplyScalar((1 - white) / m).addScalar(white);
      const p = spec.intensity * Math.max(day, night);
      // the moon, when it stands before this glass (eased, as the shadowed light's): more light, and of its paler blue
      const md = sky.moon.dir, n = spec.moon?.normal;
      const mp = spec.moon && n ? spec.moon.gain * Math.max(0, md[0] * n[0] + md[1] * n[1] + md[2] * n[2]) * this.moonEased.v * (1 - day) : 0;
      if (mp > 0) {
        const mc = sky.moon.colour;
        const mm = Math.max(1e-4, mc[0], mc[1], mc[2]);
        this.tmp.fromArray(mc).multiplyScalar((1 - white) / mm).addScalar(white);
        src.colour.lerp(this.tmp, mp / (p + mp));
      }
      src.power = (p + mp) * w;
      // its painted pool: its night light alone (none at dusk, none by day), more as the moon adds to it; the night's
      // blue toward cyan (the sky's own hue, added to amber boards, reads violet)
      if (src.pool) {
        const k = (nightness + mp / Math.max(1e-6, night * spec.intensity)) * WINDOW_POOL * w;
        src.pool.material.color.copy(this.nightPool).multiplyScalar(k);
        src.pool.mesh.visible = k > 0.002;
      }
    }
    this.real.clear();
    // the shades: as lit as the strongest lamp of those this view lights (a lamp left on by day included); turned down
    // for the night the lamps' glow dims by less than their light does (a lamp turned low still glows), and a lamp left
    // on by day keeps its day's glow whatever the hour (the turning down is the night's, not the day's)
    const shadesFrom = (weights: ReadonlyMap<string, number>): number => {
      let left = 0;
      for (let i = 0; i < this.sources.length - 1; i++) {
        const wi = weights.get(this.sources[i]!.id);
        if (wi) left = Math.max(left, this.specDay[i]! * wi);
      }
      return Math.max(Math.min(1, level * SHADE_GAIN) * (1 - SHADE_TURN * (1 - night)), Math.min(1, left * SHADE_GAIN));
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


  /** The moon's trace this frame: where its light through the glass lands on the wall, as much as the glass faces it. */
  private placeTrace(d: V3 | null, colour: Rgb, moonK: number): void {
    const { spec, mesh, material } = this.trace!;
    const facing = d ? Math.max(0, d[0] * spec.normal[0] + d[1] * spec.normal[1] + d[2] * spec.normal[2]) : 0;
    const k = (moonK / SKY_LIGHT.moon) * facing * MOON_TRACE;
    // (the light goes away from the moon: from the glass's middle back along its direction to the wall's plane)
    const t = d && d[0] > 0.05 ? (spec.from[0] - spec.wall) / d[0] : -1;
    const y = d ? spec.from[1] - t * d[1] : 0, z = d ? spec.from[2] - t * d[2] : 0;
    if (!d || t <= 0 || k < 0.002 || y < spec.floor + spec.size[0] * 0.5 || y > spec.top(z) - spec.size[0] * 0.5) {
      mesh.visible = false;
      return;
    }
    mesh.position.set(spec.wall + 0.06, y, z);
    mesh.rotation.set(0, 0, -Math.PI / 2);
    mesh.scale.set(spec.size[0], 1, spec.size[1]);
    const m = Math.max(1e-4, colour[0], colour[1], colour[2]);
    material.color.fromArray(colour).multiplyScalar(k / m);
    mesh.visible = true;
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
