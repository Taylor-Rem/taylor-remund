// The sky's side of the contract (contract.ts `createOutside`): everything beyond the glass under any hour and weather.
//
// How it is made. The land is painted once, round the house's one eye, into a panorama of parameters rather than
// colours: each stroke lays down its pigment, how much sky it faces, which way it faces, how far away it is and how
// high it stands (land/bake.ts in a worker, then the marks drawn on the GPU into three layers). Every frame one shader
// (glsl.ts) turns those parameters into this hour's and this weather's colour on a dome round the camera, so the slider
// moves nothing heavier than a few numbers, the sun's edge climbs the walls continuously, snow can lie and rain can
// darken. The depth in the panorama lets the land shift with the camera as a real place would. Things near enough to
// need it (the cable, its cabin, the town's lights) are drawn at their true directions.
//
// A known limit of the method, not a bug: the panorama is what one eye sees, from inside the house. Walked a few
// metres from that eye the land shifts truly (the parallax walk in glsl.ts `landAt`); flown much farther (free roam,
// beyond about ten metres, high over the roof or out past the gable) it has no picture of what that eye could not see,
// and the near land smears and stretches into the gaps. A second eye, or the land drawn as geometry near the house,
// would be the way past it.

import { Group, LinearFilter, type Matrix3, ClampToEdgeWrapping, DataTexture, NoColorSpace, OrthographicCamera, RGBAFormat, RepeatWrapping, Scene, UnsignedByteType, Vector3, WebGLRenderTarget, type Camera, type Material, type PerspectiveCamera, type ShaderMaterial, type Texture, type Vector4 } from 'three';
import { DEFAULT_PRESENTATION, UNIT_M, type Outside, type OutsideOptions, type PaneSpec, type Presentation, type Rgb, type SkyState } from '../contract.ts';
import { cabinMesh, cableLine, coverQuad, domeMesh, lightPoints, marksMesh } from '../kit/sky.ts';
import { cabinMaterial, cableMaterial, copyMaterial, inertMaterial, lightsMaterial, marksMaterial, outsideMaterial, outsideUniforms, softMaterial, type Uniforms } from '../materials/sky.ts';
import { glassMaterial } from '../materials/sky-glass.ts';
import type { LandBake } from './land/bake.ts';
import { hazeOf } from './glsl.ts';
import { DEPTH_LOG, DEPTH_MIN, MARK_FLOATS, Z0, Z1 } from './land/paint.ts';
import { houseDir, houseToMap, mapToHouse } from './space.ts';
import { SkyModel, linHex, type Look } from './state.ts';
import { FALL_FLOATS, FALL_SEGS, SPRAYS, SPRAY_FLOATS } from './land/fall.ts';
import { LAND } from '../palette/sky.ts';
import { heavensMatrix } from './heavens.ts';

/** The panorama's resolution, pixels a degree; and the first, coarse picture's, made in about a second. */
export const PPD = 10;
export const COARSE_PPD = 3;
/** How long a worker that says nothing is given before the land is let go (ms). */
const WAIT = { coarse: 30000, full: 120000 };
/** Seconds the land takes to fade in, and the full picture to take the coarse one's place. */
const FADE = { land: 0.6, fine: 1.2 };

export interface OutsideStats {
  /** the full picture's bake in its worker, and its painting on the GPU (ms) */
  bakeMs: number;
  paintMs: number;
  marks: number;
  gpuBytes: number;
  /** from `createOutside` to the coarse picture up, and to the full one up (ms); the coarse bake's own share */
  firstMs: number | null;
  firstBake: { map: number; survey: number; layIn: number; marks: number } | null;
  fullMs: number | null;
  /** the full bake's own share by stage (ms) */
  fullBake?: { map: number; survey: number; layIn: number; marks: number };
}

export interface OutsideDev extends Outside {
  /** how the land's picture was made, once it is (development pages show it) */
  readonly stats: OutsideStats | null;
  /** the state's look for this frame (development pages read it) */
  readonly look: Look | null;
  /** 0..1, how far the land's picture has faded in */
  readonly shown: number;
  /** 0..1, how far the full picture has taken the coarse one's place */
  readonly fine: number;
  /** go to a presentation at once, with no easing (development pages' stills) */
  jump(p: Presentation): void;
}

/** One bake in a worker, coarse or full. It settles whatever happens: the bake, or an error (the worker failed to
 *  load, threw, or said nothing for `wait` ms), and the worker is ended either way. */
function bakeOffThread(eye: { x: number; y: number; z: number }, ppd: number, coarse: boolean, wait: number): { promise: Promise<LandBake>; stop: () => void } {
  if (typeof Worker === 'undefined') {
    // no workers (a test, a script): baked in this thread, unless stopped before it starts
    let stopped = false;
    const promise = import('./land/bake.ts').then((m) => {
      if (stopped) throw new Error('land bake: stopped');
      return m.bakeLand(eye, ppd, undefined, coarse);
    });
    return { promise, stop: () => (stopped = true) };
  }
  let w: Worker | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => {
    clearTimeout(timer);
    w?.terminate();
    w = null;
  };
  const promise = new Promise<LandBake>((res, rej) => {
    const fail = (e: Error): void => {
      stop();
      rej(e);
    };
    try {
      w = new Worker(new URL('./land/bake.worker.ts', import.meta.url), { type: 'module' });
    } catch (e) {
      fail(e instanceof Error ? e : new Error(String(e)));
      return;
    }
    w.onmessage = (e: MessageEvent<LandBake>): void => {
      stop();
      res(e.data);
    };
    w.onerror = (e): void => {
      e.preventDefault();
      fail(new Error(`land bake worker: ${e.message || 'failed'}`));
    };
    w.onmessageerror = (): void => fail(new Error('land bake worker: unreadable message'));
    timer = setTimeout(() => fail(new Error(`land bake worker: no answer in ${wait} ms`)), wait);
    w.postMessage({ eye, ppd, coarse });
  });
  return { promise, stop };
}

const setV = (u: Uniforms, k: string, c: Rgb): void => {
  (u[k]!.value as Vector3).set(c[0], c[1], c[2]);
};

export function createOutside(o: OutsideOptions): OutsideDev {
  const born = performance.now();
  const u = outsideUniforms();
  u.uReduced!.value = o.reducedMotion ? 1 : 0;
  u.uUnit!.value = UNIT_M;
  (u.uEye!.value as Vector3).set(...o.eye);
  u.uDepthLog!.value = DEPTH_LOG;
  u.uDepthMin!.value = DEPTH_MIN;
  u.uZ!.value.set(Z0, Z1);
  (u.uFoam!.value as Vector3).set(...linHex(LAND.foam));

  const object = new Group();
  object.name = 'sky:outside';
  const domeMat = outsideMaterial(u);
  const dome = domeMesh(domeMat);
  // drawn after the house's opaque things, so nothing hidden behind a wall is painted
  dome.renderOrder = 10;
  object.add(dome);

  const model = new SkyModel(DEFAULT_PRESENTATION, { reducedMotion: o.reducedMotion, eyeZ: houseToMap(o.eye).z });
  let opened = false;
  let time = 0;
  let look: Look | null = null;
  let last: SkyState | null = null;
  let stats: OutsideStats = { bakeMs: 0, paintMs: 0, marks: 0, gpuBytes: 0, firstMs: null, firstBake: null, fullMs: null };
  const owned: Array<{ dispose(): void }> = [domeMat, dome.geometry];
  const glasses = new Map<string, ShaderMaterial>();
  const inert = inertMaterial();
  owned.push(inert);

  // what is drawn at its true place: the town's lights, the cable, its cabin (from whichever picture is up)
  const lightsMat = lightsMaterial();
  const cableMat = cableMaterial();
  const cabinMats = { body: cabinMaterial('cabin'), roof: cabinMaterial('cabinRoof'), window: cabinMaterial('cabinWindow') };
  owned.push(lightsMat, cableMat, cabinMats.body, cabinMats.roof, cabinMats.window);
  const cabin = cabinMesh(cabinMats.body, cabinMats.roof, cabinMats.window);
  cabin.visible = false;
  object.add(cabin);
  const things = new Group();
  object.add(things);
  let cablePts: Float32Array | null = null;

  // ---- the land: a coarse picture first (about a second), then the full one fading in over it. The coarse bake is
  // kept (a few megabytes) so a lost graphics context gets its land back at once; the full one is baked again.
  const eyeMap = houseToMap(o.eye);
  let disposed = false;
  let gen = 0;
  let jobs: Array<{ stop(): void }> = [];
  let coarseBake: LandBake | null = null;
  let stage: 'none' | 'coarse' | 'full' = 'none';
  let shownT: WebGLRenderTarget[] = [];
  let fromT: WebGLRenderTarget[] = [];
  let landK = 0;
  let mixK = 1;

  let settle!: () => void;
  const ready = new Promise<void>((r) => (settle = r));

  let fullStarted = false;
  function bake(coarse: boolean): void {
    const g = gen;
    if (!coarse) fullStarted = true;
    const job = bakeOffThread(eyeMap, coarse ? COARSE_PPD : PPD, coarse, coarse ? WAIT.coarse : WAIT.full);
    jobs.push(job);
    job.promise.then(
      (b) => {
        jobs = jobs.filter((j) => j !== job);
        if (disposed || g !== gen) return;
        if (coarse) {
          coarseBake = b;
          if (stage === 'none') show(b, false);
          if (!fullStarted) bake(false);
        } else show(b, true);
      },
      (e: unknown) => {
        jobs = jobs.filter((j) => j !== job);
        if (disposed || g !== gen) return;
        console.warn(`sky: the land's ${coarse ? 'first' : 'full'} picture could not be made`, e);
        if (coarse && !fullStarted) bake(false);
        if (jobs.length === 0 && stage === 'none') {
          console.warn('sky: showing the sky alone, without the land');
          settle();
        }
      },
    );
  }

  /** A bake painted on the GPU and put up: the first picture at once, the full one over the coarse. */
  function show(b: LandBake, full: boolean): void {
    const t0 = performance.now();
    const fresh = paintLand(o.renderer, b, !full);
    const paintMs = performance.now() - t0;
    if (full && stage === 'coarse' && shownT.length) {
      for (const t of fromT) t.dispose();
      fromT = shownT;
      setLayers('uM', fromT);
      (u.uPanoM!.value as Vector4).copy(u.uPano!.value as Vector4);
      mixK = 0;
    } else {
      for (const t of shownT) t.dispose();
      mixK = 1;
    }
    shownT = fresh;
    setLayers('uL', shownT);
    (u.uPano!.value as Vector4).set(b.pano.w, b.pano.h, b.pano.e0, b.pano.e1);
    u.uMix!.value = mixK;
    u.uLake!.value = b.lakeLevel;
    u.uEyeUp!.value = eyeMap.z - b.lakeLevel;
    placeThings(b);
    const at = performance.now() - born;
    if (full) stats = { ...stats, bakeMs: b.ms.map + b.ms.survey + b.ms.layIn + b.ms.marks, paintMs, marks: b.counts.marks, gpuBytes: b.pano.w * b.pano.h * 4 * 3, fullMs: at, fullBake: b.ms };
    if (stats.firstMs === null) stats = { ...stats, firstMs: at, firstBake: full ? null : b.ms };
    stage = full ? 'full' : 'coarse';
    // (for the development pages' scripts: which picture is up, and how the land's picture was made)
    dome.userData.stage = stage;
    dome.userData.stats = stats;
    settle();
  }

  function setLayers(k: 'uL' | 'uM', t: WebGLRenderTarget[]): void {
    for (let i = 0; i < 3; i++) u[`${k}${i}`]!.value = t[i]?.texture ?? null;
  }

  /** The skyline the sun sets behind, the town's lights and the cable, from a bake. */
  function placeThings(b: LandBake): void {
    const sk = b.skyline, n = sk.length;
    model.skyline = (az: number): number => {
      const x = ((((az % 360) + 360) % 360) / 360) * n - 0.5;
      const i = Math.floor(x), f = x - i;
      return sk[((i % n) + n) % n]! * (1 - f) + sk[(((i + 1) % n) + n) % n]! * f;
    };
    clearThings();
    // the fall's spray, drawn live by the outside's shader
    const sp = u.uSpray!.value as Vector4[], spm = u.uSprayM!.value as Vector4[];
    for (let i = 0; i < SPRAYS; i++) {
      const o = i * SPRAY_FLOATS, rad = b.spray[o + 3] ?? 0;
      const h = mapToHouse({ x: b.spray[o]!, y: b.spray[o + 1]!, z: b.spray[o + 2]! });
      sp[i]!.set(h[0], h[1], h[2], rad / UNIT_M);
      spm[i]!.set(b.spray[o + 2]!, 0, 0, 0);
    }
    // the falling water, drawn live too: its pieces, and the box of directions they lie in from the eye
    const fa = u.uFallA!.value as Vector4[], fb = u.uFallB!.value as Vector4[];
    let azMin = Infinity, azMax = -Infinity, elMin = Infinity, elMax = -Infinity, az0: number | null = null;
    for (let i = 0; i < FALL_SEGS; i++) {
      const o = i * FALL_FLOATS, f = b.fall;
      fa[i]!.set(f[o]!, f[o + 1]!, f[o + 2]!, f[o + 3]!);
      fb[i]!.set(f[o + 4]!, f[o + 5]!, f[o + 6]!, f[o + 7]!);
      if (!(f[o + 3]! > 0)) continue;
      for (const k of [0, 4]) {
        const x = f[o + k]!, y = f[o + k + 1]!, z = f[o + k + 2]!, hw = f[o + k + 3]! * 3;
        const dh = Math.hypot(x, y) || 1;
        let az = (Math.atan2(x, y) * 180) / Math.PI;
        az0 ??= az;
        az = az0 + ((((az - az0 + 540) % 360) + 360) % 360) - 180;
        const m = (Math.atan2(hw, dh) * 180) / Math.PI;
        const el = (Math.atan2(z, dh) * 180) / Math.PI;
        azMin = Math.min(azMin, az - m);
        azMax = Math.max(azMax, az + m);
        elMin = Math.min(elMin, el - m);
        elMax = Math.max(elMax, el + m);
      }
    }
    (u.uFallBox!.value as Vector4).set(az0 === null ? 0 : (((azMin + azMax) / 2) % 360 + 360) % 360, az0 === null ? 0 : (azMax - azMin) / 2, elMin, elMax);
    const L = b.lights, nl = L.length / 5;
    const pos = new Float32Array(nl * 3), on = new Float32Array(nl), size = new Float32Array(nl);
    for (let i = 0; i < nl; i++) {
      const h = mapToHouse({ x: L[i * 5]!, y: L[i * 5 + 1]!, z: L[i * 5 + 2]! });
      pos.set(h, i * 3);
      on[i] = L[i * 5 + 3]!;
      size[i] = L[i * 5 + 4]!;
    }
    things.add(lightPoints(pos, on, size, lightsMat));
    // the cable, in the runs the land does not hide
    cablePts = new Float32Array(b.cable.length);
    for (let i = 0; i < b.cableSeen.length; i++) cablePts.set(mapToHouse({ x: b.cable[i * 3]!, y: b.cable[i * 3 + 1]!, z: b.cable[i * 3 + 2]! }), i * 3);
    let start = -1;
    for (let i = 0; i <= b.cableSeen.length; i++) {
      const seen = i < b.cableSeen.length && b.cableSeen[i] === 1;
      if (seen && start < 0) start = i;
      if (!seen && start >= 0) {
        if (i - start >= 2) things.add(cableLine(cablePts.slice(start * 3, i * 3), cableMat));
        start = -1;
      }
    }
  }

  /** `free` false after a lost context: what was on the card went with it, and freeing it again only complains. */
  function clearThings(free = true): void {
    for (const c of [...things.children]) {
      if (free) (c as unknown as { geometry: { dispose(): void } }).geometry.dispose();
      things.remove(c);
    }
  }

  // the coarse bake first and alone, so a busy machine gives it all it has; the full one as soon as it is up
  function startBakes(): void {
    gen++;
    for (const j of jobs) j.stop();
    jobs = [];
    fullStarted = false;
    if (!coarseBake) bake(true);
    else bake(false);
  }

  // a lost graphics context takes the painted layers with it; when it comes back, the kept coarse picture is painted
  // again at once and the full one baked again (the old targets died with the context: they are let go, not freed)
  const canvas = o.renderer.domElement as HTMLCanvasElement | undefined;
  const onLost = (): void => {
    gen++;
    for (const j of jobs) j.stop();
    jobs = [];
  };
  const onRestored = (): void => {
    if (disposed) return;
    shownT = [];
    fromT = [];
    for (const k of ['uL0', 'uL1', 'uL2', 'uM0', 'uM1', 'uM2']) u[k]!.value = null;
    mixK = 1;
    u.uMix!.value = 1;
    stage = 'none';
    clearThings(false);
    if (coarseBake) show(coarseBake, false);
    startBakes();
  };
  canvas?.addEventListener?.('webglcontextlost', onLost);
  canvas?.addEventListener?.('webglcontextrestored', onRestored);
  startBakes();

  const camW = new Vector3();
  const fogC = new Vector3();
  const hazeC = new Vector3();
  const tint = new Vector3();

  function update(dt: number, camera: Camera): SkyState {
    if (disposed) return last ?? model.step(0).state;
    if (!opened) {
      model.settle();
      opened = true;
    }
    // (for development stills: the dome's userData can hold the outside's clock still, `hold: true`, and move it on by
    // `advance` seconds at the next frame, so a strike's rise and fall can be photographed frame by frame)
    const dev = dome.userData as { hold?: boolean; advance?: number };
    if (dev.hold) {
      dt = dev.advance ?? 0;
      dev.advance = 0;
    }
    // (a step that is not a number, or runs backward, is no step: one NaN would otherwise stay in every number after)
    if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0;
    // under reduced motion the outside's clock runs slow (rain, snow, the cabin); the shaders do not slow it again
    time += o.reducedMotion ? dt * 0.3 : dt;
    const { state, look: lk } = model.step(dt);
    look = lk;
    last = state;
    if (stage !== 'none' && landK < 1) landK = Math.min(1, landK + dt / FADE.land);
    if (mixK < 1) {
      mixK = Math.min(1, mixK + dt / FADE.fine);
      u.uMix!.value = mixK;
      if (mixK >= 1) {
        for (const t of fromT) t.dispose();
        fromT = [];
        setLayers('uM', []);
      }
    }
    writeLook(u, lk, time, landK);
    // the town's lights, the cable and its cabin come with the land, not before it
    // (the lights brighten as the land fades in; the cable and the cabin wait until it is mostly there)
    things.visible = landK > 0.25;
    cabin.visible = landK > 0.6 && cablePts !== null;
    // (how far one sees, as the sky moves it evenly while the weather changes: Look.fogDist)
    const fogD = lk.fogDist;
    u.uFogDist!.value = fogD;
    const pc = camera as PerspectiveCamera;
    const far = typeof pc.far === 'number' ? pc.far : 1000;
    const R = Math.min(far * 0.9, 4000);
    // the camera may hang from a rig: its place in the world
    camera.getWorldPosition(camW);
    dome.position.copy(camW);
    dome.scale.setScalar(R);
    // what stands at its true place stays well inside the dome
    const span = { near: Math.min(120, R * UNIT_M * 0.3), max: R * UNIT_M * 0.7 };
    for (const m of [lightsMat, cableMat]) {
      m.uniforms.uUnitM!.value = UNIT_M;
      m.uniforms.uSpan!.value.set(span.near, span.max);
      m.uniforms.uFogD!.value = fogD;
    }
    lightsMat.uniforms.uDark!.value = lk.dark * landK * landK;
    lightsMat.uniforms.uPix!.value = o.renderer.getPixelRatio();
    // the colour fog closes in with, as on the land
    hazeC.set(...lk.haze);
    fogC.set(...lk.fogCol).lerp(hazeC, 1 - Math.max(lk.fogSeen, 0.5));
    setV(cableMat.uniforms as Uniforms, 'uHaze', lk.haze);
    (cableMat.uniforms.uFogC!.value as Vector3).copy(fogC);
    setV(cableMat.uniforms as Uniforms, 'uAmb', lk.amb.map((c) => c * lk.ambK) as unknown as Rgb);
    if (cablePts) placeCabin(time, camW, span, lk, fogD);
    return state;
  }

  function placeCabin(t: number, camPos: Vector3, span: { near: number; max: number }, lk: Look, fogD: number): void {
    const pts = cablePts!;
    const n = pts.length / 3;
    // one cabin, down and back up again in about seven minutes, waiting a little at each end
    const period = 440;
    const ph = (t % period) / period;
    const s = ph < 0.5 ? Math.min(1, Math.max(0, (ph - 0.03) / 0.44)) : Math.min(1, Math.max(0, (0.97 - ph) / 0.44));
    const x = s * (n - 1), i = Math.min(n - 2, Math.floor(x)), f = x - i;
    const px = pts[i * 3]! * (1 - f) + pts[i * 3 + 3]! * f;
    const py = pts[i * 3 + 1]! * (1 - f) + pts[i * 3 + 4]! * f;
    const pz = pts[i * 3 + 2]! * (1 - f) + pts[i * 3 + 5]! * f;
    const rx = px - camPos.x, ry = py - camPos.y, rz = pz - camPos.z;
    const L = Math.hypot(rx, ry, rz) || 1;
    const d = L * UNIT_M;
    const { near, max } = span;
    const fd = d < near ? d : near + (max - near) * (1 - Math.exp(-(d - near) / (max - near)));
    const k = fd / d;
    cabin.position.set(camPos.x + rx * k, camPos.y + ry * k, camPos.z + rz * k);
    // a little larger than life far off, so it reads as a cabin and not a speck
    cabin.scale.setScalar((k / UNIT_M) * (1 + 1.4 * Math.min(1, d / 1200)));
    cabin.rotation.y = Math.atan2(pts[(i + 1) * 3]! - pts[i * 3]!, pts[(i + 1) * 3 + 2]! - pts[i * 3 + 2]!);
    // the air as on the land: haze by distance, then the fog, as one mix toward one colour
    const hz = hazeOf(d), fa = 1 - Math.exp(-d / fogD);
    const A = 1 - (1 - hz) * (1 - fa);
    tint.copy(hazeC).multiplyScalar(hz * (1 - fa)).addScaledVector(fogC, fa).divideScalar(Math.max(A, 1e-4));
    for (const m of [cabinMats.body, cabinMats.roof, cabinMats.window]) {
      const U = m.uniforms as Uniforms;
      (U.uSunH!.value as Vector3).set(...houseDir(lk.sunAz, lk.sunEl));
      setV(U, 'uSunCol', lk.sun.map((c) => c * lk.sunK * 2.2) as unknown as Rgb);
      setV(U, 'uAmb', lk.amb.map((c) => c * lk.ambK * 1.6) as unknown as Rgb);
      (U.uHaze!.value as Vector3).copy(tint);
      U.uHz!.value = A;
    }
    cabinMats.window.uniforms.uGlow!.value = Math.max(0, (lk.dark - 0.4) / 0.6) * 1.2;
  }

  return {
    object,
    ready,
    get stats() {
      return stage === 'none' ? null : stats;
    },
    get look() {
      return look;
    },
    get shown() {
      return landK;
    },
    get fine() {
      return stage === 'full' ? mixK : 0;
    },
    set(p: Presentation): void {
      if (!disposed) model.set(p);
    },
    jump(p: Presentation): void {
      if (disposed) return;
      model.set(p);
      model.settle();
    },
    update,
    glass(pane: PaneSpec): Material {
      if (disposed) return glasses.get(pane.id) ?? inert;
      let m = glasses.get(pane.id);
      if (!m) {
        m = glassMaterial(pane, u, glasses.size * 1.37 + 0.5, UNIT_M);
        glasses.set(pane.id, m);
      }
      return m;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      gen++;
      for (const j of jobs) j.stop();
      jobs = [];
      coarseBake = null;
      canvas?.removeEventListener?.('webglcontextlost', onLost);
      canvas?.removeEventListener?.('webglcontextrestored', onRestored);
      clearThings();
      for (const x of owned) x.dispose();
      for (const g of glasses.values()) g.dispose();
      for (const t of [...shownT, ...fromT]) t.dispose();
      shownT = [];
      fromT = [];
      for (const c of cabin.children) (c as unknown as { geometry: { dispose(): void } }).geometry.dispose();
      object.removeFromParent();
      settle();
    },
  };
}

/** The state's look into the shared uniforms. */
function writeLook(u: Uniforms, k: Look, time: number, land: number): void {
  u.uTime!.value = time;
  u.uLand!.value = land;
  (u.uSunMap!.value as Vector3).set(...k.sunMap);
  (u.uMoonMap!.value as Vector3).set(...k.moonMap);
  u.uBodies!.value.set(k.sunAz, k.sunEl, k.moonAz, k.moonEl);
  u.uSunK!.value = k.sunK;
  u.uMoonK!.value = k.moonK;
  u.uAmbK!.value = k.ambK;
  u.uLitLine!.value = k.litLine;
  u.uLitEdge!.value = k.litEdge;
  u.uTwilight!.value = k.twilight;
  u.uStops!.value.set(k.stops[0], k.stops[1]);
  u.uStars!.value = k.stars;
  u.uMist!.value = k.mist;
  u.uOvercast!.value = k.overcast;
  // (the fog as it is seen: the mix's at rest, moved evenly while the weather changes)
  u.uWeather!.value.set(k.weather.cloud, k.weather.rain, k.weather.snow, k.fogSeen);
  u.uWeather2!.value.set(k.weather.wind, k.weather.storm);
  (u.uGust!.value as Vector3).set(k.gust.n, k.gust.age, k.gust.k);
  u.uWet!.value = k.wet;
  u.uSnowCover!.value = k.snowCover;
  u.uDark!.value = k.dark;
  u.uDeep!.value = k.deep;
  u.uNight!.value = k.night;
  u.uFlash!.value = k.flash;
  const b = k.bolt;
  (u.uBolt!.value as Vector4).set(b.az, b.elTop, b.elBottom, b.channel);
  (u.uBolt2!.value as Vector4).set(b.seed, b.kind, b.power, b.distance);
  (u.uBolt3!.value as Vector4).set(b.glow, b.reach, 0, 0);
  // the heavens: turned by the hour; how much of them shows; a shooting star; the northern lights
  (u.uHeav!.value as Matrix3).set(...heavensMatrix(k.hour));
  (u.uHeavK!.value as Vector4).set(...k.heavK);
  const mt = k.meteor;
  (u.uMetP!.value as Vector3).set(...mt.from);
  (u.uMetT!.value as Vector3).set(...mt.along);
  (u.uMet!.value as Vector4).set(mt.head, mt.trail, mt.light, 0);
  (u.uAur!.value as Vector4).set(k.aurora.k, k.aurora.t, k.aurora.y, k.aurora.arc);
  u.uFogLie!.value = k.fogLie;
  const b2 = k.bolt2;
  (u.uBoltB!.value as Vector4).set(b2.az, b2.elTop, b2.elBottom, b2.channel);
  (u.uBoltB2!.value as Vector4).set(b2.seed, b2.kind, b2.power, b2.distance);
  (u.uBoltB3!.value as Vector4).set(b2.glow, b2.reach, 0, 0);
  const pairs: Array<[string, Rgb]> = [
    ['uZenith', k.zenith], ['uHigh', k.high], ['uMid', k.mid], ['uLow', k.low], ['uGlow', k.glow], ['uGlowCore', k.glowCore],
    ['uBelt', k.belt], ['uEarthShadow', k.earthShadow], ['uCloudCol', k.cloud], ['uCloudLit', k.cloudLit], ['uCloudDark', k.cloudDark],
    ['uSunCol', k.sun], ['uAmbCol', k.amb], ['uHaze', k.haze], ['uShadowCool', k.shadowCool], ['uNearWarm', k.nearWarm],
    ['uWallCool', k.wallCool], ['uWaterDark', k.waterDark], ['uFogCol', k.fogCol], ['uOverCloud', k.overCloud],
    ['uOverCloudDark', k.overCloudDark], ['uRainCol', k.rainCol], ['uSnowCol', k.snowCol], ['uFlashCol', k.flashCol],
    ['uSunDisc', k.sunDisc], ['uMoonCol', k.moonCol], ['uMoonDark', k.moonDark], ['uStarCol', k.starCol],
    ['uStarWarm', k.starWarm], ['uStarCold', k.starCold], ['uBandCore', k.bandCore], ['uBandRose', k.bandRose], ['uBandArm', k.bandArm],
    ['uAurGreen', k.auroraGreen], ['uAurViolet', k.auroraViolet], ['uAurRed', k.auroraRed], ['uMeteorCol', k.meteorCol],
  ];
  for (const [n, c] of pairs) setV(u, n, c);
}

/** The marks laid into the three parameter layers on the GPU; `soft` blurs them after (the coarse picture, so it
 *  reads as an underpainting and the full one seems to come into focus over it). */
function paintLand(renderer: OutsideOptions['renderer'], b: LandBake, soft = false): WebGLRenderTarget[] {
  const { w, h } = b.pano;
  const cam = new OrthographicCamera(0, w, 0, -h, -1, 1);
  const scene = new Scene();
  const copy = copyMaterial();
  const quad = coverQuad(w, h, copy);
  const marksMat = marksMaterial();
  const marks = marksMesh(b.marks, MARK_FLOATS, marksMat);
  scene.add(quad, marks);
  const prevTarget = renderer.getRenderTarget();
  const prevAuto = renderer.autoClear;
  renderer.autoClear = false;
  const out: WebGLRenderTarget[] = [];
  const bases: Texture[] = [];
  const opts = { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false, wrapS: RepeatWrapping, wrapT: ClampToEdgeWrapping, colorSpace: NoColorSpace } as const;
  const softMat = soft ? softMaterial() : null;
  const tmp = soft ? new WebGLRenderTarget(w, h, opts) : null;
  // two passes each way of a five-tap blur: across, then down, twice
  const blur = (rt: WebGLRenderTarget, depth: boolean): void => {
    if (!softMat || !tmp) return;
    quad.material = softMat;
    quad.visible = true;
    marks.visible = false;
    softMat.uniforms.uDepth!.value = depth ? 1 : 0;
    for (let k = 0; k < 2; k++) {
      for (const [from, to, sx, sy] of [[rt, tmp, 1 / w, 0], [tmp, rt, 0, 1 / h]] as const) {
        softMat.uniforms.uTex!.value = from.texture;
        (softMat.uniforms.uStep!.value as { set(x: number, y: number): void }).set(sx, sy);
        renderer.setRenderTarget(to);
        renderer.render(scene, cam);
      }
    }
    quad.material = copy;
  };
  for (const [layer, data] of [b.L0, b.L1, b.L2].entries()) {
    const rt = new WebGLRenderTarget(w, h, opts);
    const base = new DataTexture(data, w, h, RGBAFormat, UnsignedByteType);
    base.colorSpace = NoColorSpace;
    base.needsUpdate = true;
    bases.push(base);
    renderer.setRenderTarget(rt);
    copy.uniforms.uTex!.value = base;
    quad.visible = true;
    marks.visible = false;
    renderer.render(scene, cam);
    quad.visible = false;
    marks.visible = true;
    marksMat.uniforms.uLayer!.value = layer;
    renderer.render(scene, cam);
    if (soft) blur(rt, layer === 1);
    out.push(rt);
  }
  tmp?.dispose();
  softMat?.dispose();
  renderer.setRenderTarget(prevTarget);
  renderer.autoClear = prevAuto;
  for (const t of bases) t.dispose();
  copy.dispose();
  marksMat.dispose();
  quad.geometry.dispose();
  marks.geometry.dispose();
  return out;
}
