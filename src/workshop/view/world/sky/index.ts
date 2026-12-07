// The sky's side of the contract (contract.ts `createOutside`): everything beyond the glass under any hour and weather.
//
// How it is made. The land is painted once, round the house's one eye, into a panorama of parameters rather than
// colours: each stroke lays down its pigment, how much sky it faces, which way it faces, how far away it is and how
// high it stands (land/bake.ts in a worker, then the marks drawn on the GPU into three layers). Every frame one shader
// (glsl.ts) turns those parameters into this hour's and this weather's colour on a dome round the camera, so the slider
// moves nothing heavier than a few numbers, the sun's edge climbs the walls continuously, snow can lie and rain can
// darken. The depth in the panorama lets the land shift with the camera as a real place would. Things near enough to
// need it (the cable, its cabin, the town's lights) are drawn at their true directions.

import { Group, LinearFilter, ClampToEdgeWrapping, DataTexture, NoColorSpace, OrthographicCamera, RGBAFormat, RepeatWrapping, Scene, UnsignedByteType, WebGLRenderTarget, type Camera, type Material, type PerspectiveCamera, type ShaderMaterial, type Texture, type Vector3 } from 'three';
import { DEFAULT_PRESENTATION, UNIT_M, type Outside, type OutsideOptions, type PaneSpec, type Presentation, type Rgb, type SkyState } from '../contract.ts';
import { cabinMesh, cableLine, coverQuad, domeMesh, lightPoints, marksMesh } from '../kit/sky.ts';
import { cabinMaterial, cableMaterial, copyMaterial, lightsMaterial, marksMaterial, outsideMaterial, outsideUniforms, type Uniforms } from '../materials/sky.ts';
import { glassMaterial } from '../materials/sky-glass.ts';
import type { LandBake } from './land/bake.ts';
import { DEPTH_LOG, DEPTH_MIN, MARK_FLOATS, Z0, Z1 } from './land/paint.ts';
import { houseDir, houseToMap, mapToHouse } from './space.ts';
import { SkyModel, type Look } from './state.ts';

/** The panorama's resolution, pixels a degree. */
export const PPD = 10;

export interface OutsideStats {
  bakeMs: number;
  paintMs: number;
  marks: number;
  gpuBytes: number;
}

export interface OutsideDev extends Outside {
  /** how the land's picture was made, once it is (development pages show it) */
  readonly stats: OutsideStats | null;
  /** the state's look for this frame (development pages read it) */
  readonly look: Look | null;
  /** 0..1, how far the land's picture has faded in */
  readonly shown: number;
  /** go to a presentation at once, with no easing (development pages' stills) */
  jump(p: Presentation): void;
}

function bakeOffThread(eye: { x: number; y: number; z: number }, ppd: number): { promise: Promise<LandBake>; stop: () => void } {
  if (typeof Worker === 'undefined') {
    return { promise: import('./land/bake.ts').then((m) => m.bakeLand(eye, ppd)), stop: () => {} };
  }
  const w = new Worker(new URL('./land/bake.worker.ts', import.meta.url), { type: 'module' });
  const promise = new Promise<LandBake>((res, rej) => {
    w.onmessage = (e: MessageEvent<LandBake>): void => {
      res(e.data);
      w.terminate();
    };
    w.onerror = (e): void => rej(new Error(e.message));
  });
  w.postMessage({ eye, ppd });
  return { promise, stop: () => w.terminate() };
}

const setV = (u: Uniforms, k: string, c: Rgb): void => {
  (u[k]!.value as Vector3).set(c[0], c[1], c[2]);
};

export function createOutside(o: OutsideOptions): OutsideDev {
  const u = outsideUniforms();
  u.uReduced!.value = o.reducedMotion ? 1 : 0;
  u.uUnit!.value = UNIT_M;
  (u.uEye!.value as Vector3).set(...o.eye);
  u.uDepthLog!.value = DEPTH_LOG;
  u.uDepthMin!.value = DEPTH_MIN;
  u.uZ!.value.set(Z0, Z1);

  const object = new Group();
  object.name = 'sky:outside';
  const domeMat = outsideMaterial(u);
  const dome = domeMesh(domeMat);
  // drawn after the house's opaque things, so nothing hidden behind a wall is painted
  dome.renderOrder = 10;
  object.add(dome);

  const model = new SkyModel(DEFAULT_PRESENTATION, { reducedMotion: o.reducedMotion });
  let opened = false;
  let time = 0;
  let look: Look | null = null;
  let stats: OutsideStats | null = null;
  const owned: Array<{ dispose(): void }> = [domeMat, dome.geometry];
  const glasses = new Map<string, ShaderMaterial>();
  let targets: WebGLRenderTarget[] = [];

  // what is drawn at its true place
  const lightsMat = lightsMaterial();
  const cableMat = cableMaterial();
  const cabinMats = { body: cabinMaterial('cabin'), roof: cabinMaterial('cabinRoof'), window: cabinMaterial('cabinWindow') };
  owned.push(lightsMat, cableMat, cabinMats.body, cabinMats.roof, cabinMats.window);
  const cabin = cabinMesh(cabinMats.body, cabinMats.roof, cabinMats.window);
  cabin.visible = false;
  object.add(cabin);
  let cablePts: Float32Array | null = null;

  const eyeMap = houseToMap(o.eye);
  const baking = bakeOffThread(eyeMap, PPD);

  let disposed = false;
  const ready = baking.promise.then((b) => {
    if (disposed) return;
    const t0 = performance.now();
    targets = paintLand(o.renderer, b);
    const paintMs = performance.now() - t0;
    u.uL0!.value = targets[0]!.texture;
    u.uL1!.value = targets[1]!.texture;
    u.uL2!.value = targets[2]!.texture;
    u.uPano!.value.set(b.pano.w, b.pano.h, b.pano.e0, b.pano.e1);
    u.uLake!.value = b.lakeLevel;
    // the sun is behind our own wall where the bake says
    const sk = b.skyline, n = sk.length;
    model.skyline = (az: number): number => {
      const x = ((((az % 360) + 360) % 360) / 360) * n - 0.5;
      const i = Math.floor(x), f = x - i;
      return sk[((i % n) + n) % n]! * (1 - f) + sk[(((i + 1) % n) + n) % n]! * f;
    };
    // the town's lights
    const L = b.lights, nl = L.length / 5;
    const pos = new Float32Array(nl * 3), on = new Float32Array(nl), size = new Float32Array(nl);
    for (let i = 0; i < nl; i++) {
      const h = mapToHouse({ x: L[i * 5]!, y: L[i * 5 + 1]!, z: L[i * 5 + 2]! });
      pos.set(h, i * 3);
      on[i] = L[i * 5 + 3]!;
      size[i] = L[i * 5 + 4]!;
    }
    const lights = lightPoints(pos, on, size, lightsMat);
    object.add(lights);
    owned.push(lights.geometry);
    // the cable, in the runs the land does not hide
    cablePts = new Float32Array(b.cable.length);
    for (let i = 0; i < b.cableSeen.length; i++) cablePts.set(mapToHouse({ x: b.cable[i * 3]!, y: b.cable[i * 3 + 1]!, z: b.cable[i * 3 + 2]! }), i * 3);
    let start = -1;
    for (let i = 0; i <= b.cableSeen.length; i++) {
      const seen = i < b.cableSeen.length && b.cableSeen[i] === 1;
      if (seen && start < 0) start = i;
      if (!seen && start >= 0) {
        if (i - start >= 2) {
          const line = cableLine(cablePts.slice(start * 3, i * 3), cableMat);
          object.add(line);
          owned.push(line.geometry);
        }
        start = -1;
      }
    }
    cabin.visible = true;
    const W = b.pano.w, H = b.pano.h;
    stats = { bakeMs: b.ms.map + b.ms.survey + b.ms.layIn + b.ms.marks, paintMs, marks: b.counts.marks, gpuBytes: W * H * 4 * 3 };
  });

  // the land fades in when its picture is up
  let landK = 0;
  let landUp = false;
  void ready.then(() => {
    landUp = true;
  });

  function update(dt: number, camera: Camera): SkyState {
    if (!opened) {
      model.settle();
      opened = true;
    }
    time += o.reducedMotion ? dt * 0.3 : dt;
    const { state, look: lk } = model.step(dt);
    look = lk;
    if (landUp && landK < 1) landK = Math.min(1, landK + dt / 0.6);
    writeLook(u, lk, time, landK);
    const pc = camera as PerspectiveCamera;
    const far = typeof pc.far === 'number' ? pc.far : 1000;
    const R = Math.min(far * 0.9, 4000);
    dome.position.copy(pc.position);
    dome.scale.setScalar(R);
    // what stands at its true place stays well inside the dome
    const span = { near: Math.min(120, R * UNIT_M * 0.3), max: R * UNIT_M * 0.7 };
    const fogD = fogDistance(lk);
    for (const m of [lightsMat, cableMat]) {
      m.uniforms.uUnitM!.value = UNIT_M;
      m.uniforms.uSpan!.value.set(span.near, span.max);
      m.uniforms.uFogD!.value = fogD;
    }
    lightsMat.uniforms.uDark!.value = lk.dark;
    lightsMat.uniforms.uPix!.value = o.renderer.getPixelRatio();
    setV(cableMat.uniforms as Uniforms, 'uHaze', lk.haze);
    setV(cableMat.uniforms as Uniforms, 'uAmb', lk.amb.map((c) => c * lk.ambK) as unknown as Rgb);
    if (cablePts) placeCabin(time, pc.position, span, lk, fogD);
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
    const hz = Math.min(0.85, 1 - Math.exp(-d / 9000) + (1 - Math.exp(-d / fogD)));
    for (const m of [cabinMats.body, cabinMats.roof, cabinMats.window]) {
      const U = m.uniforms as Uniforms;
      (U.uSunH!.value as Vector3).set(...houseDir(lk.sunAz, lk.sunEl));
      setV(U, 'uSunCol', lk.sun.map((c) => c * lk.sunK * 2.2) as unknown as Rgb);
      setV(U, 'uAmb', lk.amb.map((c) => c * lk.ambK * 1.6) as unknown as Rgb);
      setV(U, 'uHaze', lk.haze);
      U.uHz!.value = hz;
    }
    cabinMats.window.uniforms.uGlow!.value = Math.max(0, (lk.dark - 0.4) / 0.6) * 1.2;
  }

  return {
    object,
    ready,
    get stats() {
      return stats;
    },
    get look() {
      return look;
    },
    get shown() {
      return landK;
    },
    set(p: Presentation): void {
      model.set(p);
    },
    jump(p: Presentation): void {
      model.set(p);
      model.settle();
    },
    update,
    glass(pane: PaneSpec): Material {
      let m = glasses.get(pane.id);
      if (!m) {
        m = glassMaterial(pane, u, glasses.size * 1.37 + 0.5, UNIT_M);
        glasses.set(pane.id, m);
      }
      return m;
    },
    dispose(): void {
      disposed = true;
      baking.stop();
      for (const x of owned) x.dispose();
      for (const g of glasses.values()) g.dispose();
      for (const t of targets) t.dispose();
      for (const c of cabin.children) (c as unknown as { geometry: { dispose(): void } }).geometry.dispose();
      object.removeFromParent();
    },
  };
}

function fogDistance(lk: Look): number {
  const w = lk.weather;
  let f = 24000 + (160 - 24000) * Math.pow(w.fog, 0.6);
  f = Math.min(f, 1e6 + (2600 - 1e6) * w.rain, 1e6 + (1300 - 1e6) * w.snow);
  return f;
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
  u.uWeather!.value.set(k.weather.cloud, k.weather.rain, k.weather.snow, k.weather.fog);
  u.uWeather2!.value.set(k.weather.wind, k.weather.storm);
  u.uWet!.value = k.wet;
  u.uSnowCover!.value = k.snowCover;
  u.uDark!.value = k.dark;
  u.uFlash!.value = k.flash;
  u.uBoltAz!.value = k.boltAz;
  const pairs: Array<[string, Rgb]> = [
    ['uZenith', k.zenith], ['uHigh', k.high], ['uMid', k.mid], ['uLow', k.low], ['uGlow', k.glow], ['uGlowCore', k.glowCore],
    ['uBelt', k.belt], ['uEarthShadow', k.earthShadow], ['uCloudCol', k.cloud], ['uCloudLit', k.cloudLit], ['uCloudDark', k.cloudDark],
    ['uSunCol', k.sun], ['uAmbCol', k.amb], ['uHaze', k.haze], ['uShadowCool', k.shadowCool], ['uNearWarm', k.nearWarm],
    ['uWallCool', k.wallCool], ['uWaterDark', k.waterDark], ['uFogCol', k.fogCol], ['uOverCloud', k.overCloud],
    ['uOverCloudDark', k.overCloudDark], ['uRainCol', k.rainCol], ['uSnowCol', k.snowCol], ['uFlashCol', k.flashCol],
    ['uSunDisc', k.sunDisc], ['uMoonCol', k.moonCol], ['uMoonDark', k.moonDark], ['uStarCol', k.starCol],
  ];
  for (const [n, c] of pairs) setV(u, n, c);
}

/** The marks laid into the three parameter layers on the GPU. */
function paintLand(renderer: OutsideOptions['renderer'], b: LandBake): WebGLRenderTarget[] {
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
  for (const [layer, data] of [b.L0, b.L1, b.L2].entries()) {
    const rt = new WebGLRenderTarget(w, h, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false, wrapS: RepeatWrapping, wrapT: ClampToEdgeWrapping, colorSpace: NoColorSpace });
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
    out.push(rt);
  }
  renderer.setRenderTarget(prevTarget);
  renderer.autoClear = prevAuto;
  for (const t of bases) t.dispose();
  copy.dispose();
  marksMat.dispose();
  quad.geometry.dispose();
  marks.geometry.dispose();
  return out;
}
