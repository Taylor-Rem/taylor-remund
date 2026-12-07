// The sky's development page: the canyon through a plain frame of three openings (a tall wall of panes looking east
// down the canyon, a skylight, the round window looking across to the town), lit from the sky's own state, with the
// hour-and-weather control. The house draws the real rooms; this is only enough to judge the outside through.
//
//   drag to look round · arrow keys (and PageUp/PageDown) move a few metres · wheel or +/- zoom
//   1 east wall · 2 round window · 3 skylight · 4 the east wall from the side · H the readout
//   ?view=east|round|skylight|side  ?cam=x,y,z,az,el,fov  ?hud=0  ?ui=0  ?reduced=1  ?hour=  &weather=
//   window.__ready once the land is up and two frames are drawn; window.__sky for scripts

import { DirectionalLight, HemisphereLight, PCFShadowMap, PerspectiveCamera, PointLight, Scene, SRGBColorSpace, Vector3, WebGLRenderer, type Mesh } from 'three';
import type { Presentation, SkyState, V3 } from '../../workshop/view/world/contract.ts';
import { createOutside } from '../../workshop/view/world/sky/index.ts';
import { paneMesh, skyFrame } from '../../workshop/view/world/kit/sky.ts';
import { frameMaterial } from '../../workshop/view/world/materials/sky.ts';
import { bearingOf, houseDir } from '../../workshop/view/world/sky/space.ts';
import { mountSkyControl, presentationFromUrl } from '../world/sky-control.ts';

interface View {
  pos: V3;
  az: number;
  el: number;
  fov: number;
}

const q = new URLSearchParams(location.search);
const phone = innerWidth < innerHeight;
const VIEWS: Record<string, View> = {
  east: { pos: [15, 1.6, 12], az: 106, el: -5, fov: phone ? 72 : 50 },
  round: { pos: [2, 3.6, 15.5], az: 186, el: -3, fov: phone ? 70 : 52 },
  skylight: { pos: [9.5, 1.5, 12], az: 95, el: 62, fov: phone ? 80 : 64 },
  side: { pos: [6, 1.8, 3], az: 128, el: -2, fov: phone ? 76 : 58 },
};

const canvas = document.getElementById('c') as HTMLCanvasElement;
const hud = document.getElementById('hud') as HTMLDivElement;
const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;

const scene = new Scene();
const camera = new PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 3000);

const frame = skyFrame({ timber: frameMaterial('timber'), wall: frameMaterial('wall'), floor: frameMaterial('floor'), lamp: frameMaterial('lamp') });
frame.object.traverse((o) => {
  const m = o as Mesh;
  if (m.isMesh) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
});
scene.add(frame.object);

const reduced = q.get('reduced') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const outside = createOutside({ renderer, panes: frame.panes, eye: frame.eye, reducedMotion: reduced });
scene.add(outside.object);
for (const p of frame.panes) scene.add(paneMesh(p, outside.glass(p)));

// the frame's light, all from the sky's state: the sun and the moon through the openings, the sky's light, a lamp
const hemi = new HemisphereLight();
const sun = new DirectionalLight();
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 });
const moon = new DirectionalLight();
const lamp = new PointLight(undefined, 0, 60, 1.2);
lamp.position.set(...frame.lamp);
const flash = new DirectionalLight();
scene.add(hemi, sun, sun.target, moon, moon.target, lamp, flash, flash.target);
const centre = new Vector3(9, 2, 12);
sun.target.position.copy(centre);
moon.target.position.copy(centre);
flash.target.position.copy(centre);

function light(s: SkyState): void {
  hemi.color.setRGB(...s.ambient.sky);
  hemi.groundColor.setRGB(...s.ambient.ground);
  hemi.intensity = 0.25 + s.ambient.strength * 3.5;
  sun.color.setRGB(...s.sun.colour);
  sun.intensity = s.sun.strength * 2.6;
  sun.position.copy(centre).addScaledVector(new Vector3(...s.sun.dir), 80);
  moon.color.setRGB(...s.moon.colour);
  moon.intensity = s.moon.strength;
  moon.position.copy(centre).addScaledVector(new Vector3(...s.moon.dir), 80);
  // the lamp comes on as it gets dark
  const on = Math.min(1, Math.max(0, (s.dark - 0.25) / 0.45));
  lamp.intensity = on * 160;
  const lm = (frame.object.children.find((c) => (c as Mesh).isMesh && ((c as Mesh).material as { emissive?: unknown }).emissive !== undefined && (c as Mesh).geometry.type === 'SphereGeometry') as Mesh | undefined)?.material as { emissiveIntensity: number } | undefined;
  if (lm) lm.emissiveIntensity = 0.2 + on * 2.4;
  flash.intensity = s.flash * 3;
  flash.position.copy(centre).addScaledVector(new Vector3(0.4, 1, -0.2), 80);
}

// the camera
let view: View = { ...(VIEWS[q.get('view') ?? 'east'] ?? VIEWS.east!) };
const camQ = q.get('cam')?.split(',').map(Number);
if (camQ && camQ.length >= 5 && camQ.every(Number.isFinite)) view = { pos: [camQ[0]!, camQ[1]!, camQ[2]!], az: camQ[3]!, el: camQ[4]!, fov: camQ[5] ?? view.fov };
let home = { ...view, pos: [...view.pos] as V3 };
function place(): void {
  camera.position.set(...view.pos);
  const d = houseDir(view.az, view.el);
  camera.lookAt(view.pos[0] + d[0], view.pos[1] + d[1], view.pos[2] + d[2]);
  camera.fov = view.fov;
  camera.updateProjectionMatrix();
}
place();
const go = (name: string): void => {
  const v = VIEWS[name];
  if (!v) return;
  view = { ...v, pos: [...v.pos] as V3 };
  home = { ...view, pos: [...view.pos] as V3 };
  place();
};

let drag: { x: number; y: number; az: number; el: number } | null = null;
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, az: view.az, el: view.el };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const k = view.fov / innerHeight;
  view.az = drag.az - (e.clientX - drag.x) * k;
  view.el = Math.max(-80, Math.min(85, drag.el + (e.clientY - drag.y) * k));
  place();
});
canvas.addEventListener('pointerup', () => (drag = null));
canvas.addEventListener('pointercancel', () => (drag = null));
canvas.addEventListener('wheel', (e) => {
  view.fov = Math.max(15, Math.min(95, view.fov * Math.exp(e.deltaY * 0.001)));
  place();
  e.preventDefault();
}, { passive: false });

const clampMove = (): void => {
  // a few metres either way of where the view started, inside the room
  const c = (i: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.max(home.pos[i]! - 12, Math.min(home.pos[i]! + 12, view.pos[i]!))));
  view.pos = [c(0, -5, 23.5), c(1, -2.5, 9.5), c(2, 0.8, 23.2)];
};
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const f = houseDir(view.az, 0), r: V3 = [-f[2], 0, f[0]];
  const step = e.shiftKey ? 3 : 1;
  let moved = true;
  if (e.key === 'ArrowUp') view.pos = [view.pos[0] + f[0] * step, view.pos[1], view.pos[2] + f[2] * step];
  else if (e.key === 'ArrowDown') view.pos = [view.pos[0] - f[0] * step, view.pos[1], view.pos[2] - f[2] * step];
  else if (e.key === 'ArrowRight') view.pos = [view.pos[0] + r[0] * step, view.pos[1], view.pos[2] + r[2] * step];
  else if (e.key === 'ArrowLeft') view.pos = [view.pos[0] - r[0] * step, view.pos[1], view.pos[2] - r[2] * step];
  else if (e.key === 'PageUp') view.pos = [view.pos[0], view.pos[1] + step, view.pos[2]];
  else if (e.key === 'PageDown') view.pos = [view.pos[0], view.pos[1] - step, view.pos[2]];
  else if (e.key === '+' || e.key === '=') view.fov = Math.max(15, view.fov / 1.1);
  else if (e.key === '-') view.fov = Math.min(95, view.fov * 1.1);
  else if (e.key === '1') go('east');
  else if (e.key === '2') go('round');
  else if (e.key === '3') go('skylight');
  else if (e.key === '4') go('side');
  else if (e.key === 'h' || e.key === 'H') hud.hidden = !hud.hidden;
  else moved = false;
  if (moved) {
    clampMove();
    place();
    e.preventDefault();
  }
});

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

const initial: Presentation = presentationFromUrl(location.search);
outside.set(initial);
const control = q.get('ui') === '0' ? null : mountSkyControl(document.body, outside, initial);
hud.hidden = q.get('hud') === '0';

// the loop, with a readout of what a frame costs
let last = performance.now();
let frames = 0;
let landUp = false;
const times: number[] = [];
outside.ready.then(
  () => (landUp = true),
  (e: unknown) => console.warn('sky page: the outside did not come up', e),
);
// what a frame costs the card, where the browser lets a page time it (asked again when a lost context comes back:
// a query from the old one means nothing to the new)
const gl = renderer.getContext() as WebGL2RenderingContext;
type Timer = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number };
let timer = gl.getExtension('EXT_disjoint_timer_query_webgl2') as Timer | null;
let query: WebGLQuery | null = null;
renderer.domElement.addEventListener('webglcontextlost', () => {
  query = null;
  timer = null;
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  query = null;
  timer = gl.getExtension('EXT_disjoint_timer_query_webgl2') as Timer | null;
});
const gpuTimes: number[] = [];
const gpuMs = (): number | null => (gpuTimes.length ? gpuTimes.reduce((a, b) => a + b, 0) / gpuTimes.length : null);
const w = window as unknown as Record<string, unknown>;
w.__sky = {
  scene,
  outside,
  control,
  renderer,
  camera,
  go,
  set: (p: Partial<Presentation>) => (control ? control.set(p) : outside.set({ ...initial, ...p })),
  /** straight to a state with no easing, for stills */
  jump: (p: Partial<Presentation>) => {
    const full = { ...(control?.presentation ?? initial), ...p };
    control?.set(full);
    outside.jump(full);
  },
  /** 0 the picture; 1 depth, 2 coverage, 3 pigment, 4 sky-facing tone, 5 facing, 6 height */
  debug: (k: number) => {
    const m = (outside.object.children[0] as Mesh).material as unknown as { uniforms: Record<string, { value: number }> };
    m.uniforms.uDebug!.value = k;
  },
  gpuMs,
  gpuReset: () => (gpuTimes.length = 0),
  cam: (v: View) => {
    view = { ...v, pos: [...v.pos] as V3 };
    home = { ...view, pos: [...view.pos] as V3 };
    place();
  },
};

function loop(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const s = outside.update(dt, camera);
  light(s);
  const t0 = performance.now();
  let timing = false;
  if (timer && !query) {
    query = gl.createQuery();
    if (query) {
      gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
      timing = true;
    }
  }
  renderer.render(scene, camera);
  if (timing && timer) gl.endQuery(timer.TIME_ELAPSED_EXT);
  else if (timer && query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
    if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) gpuTimes.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
    if (gpuTimes.length > 60) gpuTimes.shift();
    gl.deleteQuery(query);
    query = null;
  }
  times.push(performance.now() - t0, dt * 1000);
  if (times.length > 240) times.splice(0, 2);
  if (landUp && outside.shown >= 1 && outside.fine >= 1 && ++frames === 3) w.__ready = true;
  if (!hud.hidden && frames % 10 === 0) {
    let cpu = 0, ft = 0;
    for (let i = 0; i < times.length; i += 2) {
      cpu += times[i]!;
      ft += times[i + 1]!;
    }
    const n = times.length / 2;
    const st = outside.stats;
    const lk = outside.look;
    const b = bearingOf(houseDir(view.az, view.el));
    hud.textContent =
      `${(ft / n).toFixed(1)} ms a frame · ${(cpu / n).toFixed(2)} ms to submit · ${gpuMs()?.toFixed(2) ?? '?'} ms on the card · ${renderer.info.render.calls} calls\n` +
      (st ? `land: first up at ${st.firstMs?.toFixed(0) ?? '?'} ms, full at ${st.fullMs?.toFixed(0) ?? '…'} ms · bake ${st.bakeMs.toFixed(0)} ms (worker) · paint ${st.paintMs.toFixed(0)} ms · ${st.marks} marks · ${(st.gpuBytes / 1048576).toFixed(0)} MB on the GPU\n` : 'land: baking…\n') +
      (lk ? `sun ${lk.sunAz.toFixed(0)}° ${lk.sunEl.toFixed(1)}° · moon ${lk.moonAz.toFixed(0)}° ${lk.moonEl.toFixed(1)}° · dark ${s.dark.toFixed(2)} · wet ${s.wet.toFixed(2)} · flash ${s.flash.toFixed(2)}\n` : '') +
      `looking ${b.az.toFixed(0)}° ${b.el.toFixed(0)}° from ${view.pos.map((x) => x.toFixed(1)).join(', ')} · fov ${view.fov.toFixed(0)}`;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
