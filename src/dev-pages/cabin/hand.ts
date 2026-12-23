// @ts-nocheck
// The visitor: a pointer that becomes a hand in the room, and the place they are watching from.
import * as T from 'three';
import { STATIC, PROP, MACHINE } from './phys.ts';
import { F, FB, LOFT } from './cabin.ts';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (r, dt) => 1 - Math.exp(-r * dt);
const sm = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };
/**
 * Where one can sit in the cabin, in order along the way through it. A place is a chair that swivels: `home` is the way
 * it faces when one sits down (a compass bearing, 0 north, 90 east), and `round` is what one sees on the way round. Each
 * bearing there is a composed picture with its own spot to look from, so the chair shifts a little as it turns and there
 * is something to see in every direction. `v`: whose lamps light it. The town and the gondola are due south.
 */
export const PLACES = [
  { id: 'loft', name: 'Loft', v: 'vibe', home: 222, phone: { back: 0.6, fov: 1.5 }, round: [
    { b: 222, pos: [-14.6, 15.9, 27.2], pitch: -3, fov: 52 }, { b: 188, pos: [-17.8, 16.4, 29.6], pitch: 0, fov: 46 }, { b: 140, pos: [-14.9, 16.2, 27.6], pitch: -4, fov: 52 },
    { b: 88, pos: [-14.2, 16.4, 21.0], pitch: -1, fov: 54 }, { b: 30, pos: [-14.3, 16.2, 25.0], pitch: -10, fov: 52 }, { b: 300, pos: [-14.6, 15.7, 26.4], pitch: -6, fov: 52 }] },
  { id: 'bench', name: 'Bench', v: 'room', home: 0, hold: 10.6, phone: { back: 4.9, fov: 1.41 }, round: [
    { b: 0, pos: [0.5, 2.5, 13.6], pitch: -13, fov: 44 }, { b: 60, pos: [0.0, 2.2, 14.6], pitch: -4, fov: 50 }, { b: 108, pos: [-1.5, 2.4, 14.0], pitch: 0, fov: 54 }, { b: 180, pos: [2.0, 2.6, 11.0], pitch: 6, fov: 56 }, { b: 270, pos: [2.0, 2.4, 14.0], pitch: 6, fov: 56 }] },
  { id: 'hall', name: 'Hall', v: 'room', home: 0, phone: { back: 0, fov: 1.52 }, round: [
    { b: 0, pos: [14.6, 4.9, 28.4], pitch: -17, fov: 46 }, { b: 55, pos: [14.6, 4.2, 27.0], pitch: -5, fov: 50 }, { b: 90, pos: [15.0, 3.2, 20.5], pitch: 0, fov: 52 }, { b: 180, pos: [17.6, 3.0, 24.0], pitch: 3, fov: 52 }, { b: 250, pos: [18.0, 3.6, 25.0], pitch: 4, fov: 54 }, { b: 316, pos: [16.6, 4.6, 27.6], pitch: -8, fov: 50 }] },
  { id: 'fire', name: 'Fire', v: 'relax', home: 45, phone: { back: 1.6, fov: 1.33 }, round: [
    { b: 45, pos: [34.0, -1.0, 25.5], pitch: -5, fov: 50 }, { b: 95, pos: [37.0, -1.0, 22.5], pitch: 0, fov: 50 }, { b: 140, pos: [38.4, -0.9, 19.6], pitch: 1, fov: 50 }, { b: 188, pos: [38.6, -0.4, 19.4], pitch: 1, fov: 46 }, { b: 250, pos: [41.4, -0.6, 21.4], pitch: 5, fov: 52 }, { b: 330, pos: [39.6, -1.0, 26.6], pitch: -1, fov: 50 }, { b: 10, pos: [37.4, -1.1, 26.0], pitch: -4, fov: 48 }] },
];
const RAD = Math.PI / 180, wrapD = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
for (const p of PLACES) p.round.sort((a, b) => a.b - b.b);
/** What a place shows at a bearing: where one looks from, how far up or down, and how wide. */
export function sample(place, b, tall = false) {
  const r = place.round, n = r.length; b = ((b % 360) + 360) % 360; let i = r.findIndex((q) => q.b > b); if (i < 0) i = 0; const y = r[i], x = r[(i + n - 1) % n], span = (((y.b - x.b) % 360) + 360) % 360 || 360, t = ((((b - x.b) % 360) + 360) % 360) / span, k = t * t * (3 - 2 * t), l = (u, v) => u + (v - u) * k;
  const o = { pos: [0, 1, 2].map((j) => l(x.pos[j], y.pos[j])), pitch: l(x.pitch, y.pitch), fov: l(x.fov, y.fov) };
  if (tall) { o.fov = Math.min(80, o.fov * place.phone.fov); const e = place.phone.back * Math.max(0, Math.cos(wrapD(b - place.home) * RAD)); o.pos[0] -= Math.sin(place.home * RAD) * e; o.pos[2] += Math.cos(place.home * RAD) * e; }
  return o;
}
export const zoneOf = (p) => (p.y > LOFT - 1.5 && p.x < -11 ? 0 : p.x > 29.2 ? 3 : p.x > 9.5 || p.z > 13 ? 2 : 1);

export function visitor(c, ph, canvas) {
  const { cam, stage } = c, rig = stage.camera;
  const me = { u: 1, want: 1, from: 1, trip: 1, zoom: 1, turn: { x: 0, y: 0 }, spin: { x: 0, y: 0 }, lean: { x: 0, y: 0 }, ndc: new T.Vector2(0, 0), px: [0, 0], down: false, speed: 0, shake: 0, focus: null, zoomTo: 1, lens: 1, looked: -99, clock: 0, walk: null };
  const hand = { p: V(), v: V(), depth: 12, set: false };
  me.hand = hand;
  me.eye = () => cam.position;
  const A = V(), B = V(), C = V(), D = V(), dir = V(), ray = new T.Raycaster();
  const N = PLACES.length, circle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  me.go = (i) => { i = typeof i === 'string' ? PLACES.findIndex((p) => p.id === i) : i; if (!PLACES[i]) return; if (me.walk) { me.leave = { p: cam.position.clone(), yaw: me.walk.yaw, pitch: me.walk.pitch, fov: cam.fov }; me.walk = null; me.u = me.want = i; me.from = i; me.trip = 0; me.len = 1.1; me.turn.x = me.turn.y = 0; me.turn0 = null; return; } if (i === me.want) return me.home(); me.from = me.u; me.want = i; me.trip = 0; me.len = 0.7 + Math.abs(me.from - i) * 0.5; me.aim = null; me.spin.x = me.spin.y = 0; me.turn.x = circle(me.turn.x); me.turn0 = { ...me.turn }; me.zoomTo = Math.min(me.zoomTo, 1); };
  me.at = () => PLACES[me.want].id;
  me.travelling = () => me.trip < 1;
  // ---- the head: it turns all the way round, a little way on after one lets go, and stays where it was left
  /** Turn it by a drag (radians; the world follows the hand). */
  me.look = (dx, dy, dt = 0.016) => { if (me.trip < 1) return; me.aim = null; me.looked = me.clock; me.hasLooked = true; const o = me.walk; if (o) { o.yaw -= dx; o.pitch = clamp(o.pitch + dy, -1.1, 1.1); } else { me.turn.x += dx; me.turn.y = clamp(me.turn.y + dy, -0.72, 0.8); } const k = 1 / Math.max(0.008, dt); me.spin.x += (dx * k - me.spin.x) * 0.4; me.spin.y += (dy * k - me.spin.y) * 0.4; };
  me.home = () => { me.turn.x = circle(me.turn.x); me.aim = { x: 0, y: 0 }; me.zoomTo = 1; };
  /** Turn it to a place in the room. */
  me.face = (p) => { if (me.trip < 1 || me.walk) return; const b = Math.atan2(p.x - cam.position.x, -(p.z - cam.position.z)), h = PLACES[me.want].home * RAD; me.turn.x = circle(me.turn.x); const s = sample(PLACES[me.want], b / RAD, innerHeight > innerWidth), up = Math.atan2(p.y - 0.6 - cam.position.y, Math.hypot(p.x - cam.position.x, p.z - cam.position.z)) - s.pitch * RAD, half = (s.fov * RAD) / 2; me.aim = { x: me.turn.x + circle(h - b - me.turn.x), y: Math.abs(up) > half * 0.72 ? clamp(up + Math.sign(-up) * half * 0.45, -0.72, 0.8) : 0 }; me.looked = me.clock; };
  /** Is a point well inside the picture? */
  me.framed = (p) => { const s = me.project(p), W = canvas.clientWidth, H = canvas.clientHeight; return s.z < 1 && s.x > W * 0.08 && s.x < W * 0.92 && s.y > H * 0.06 && s.y < H * 0.88; };
  /** Is the visitor looking about for themself? Then nothing else may turn their head. */
  me.mine = () => !!me.walk || me.clock - me.looked < 10 || Math.abs(circle(me.turn.x)) > 0.3;
  me.turned = () => circle(me.turn.x);
  /** Where one looks from and which way, whatever is going on in front of it. */
  me.sight = () => ({ eye: cam.position.clone(), look: V(Math.sin(me.yaw ?? 0), 0, -Math.cos(me.yaw ?? 0)) });
  rig.update = (dt) => {
    me.clock += dt; const tall = innerWidth < innerHeight * 0.9;
    if (!me.looking) { const o = me.walk; if (o) { o.yaw -= me.spin.x * dt; o.pitch = clamp(o.pitch + me.spin.y * dt, -1.1, 1.1); } else if (me.trip >= 1) { me.turn.x += me.spin.x * dt; me.turn.y = clamp(me.turn.y + me.spin.y * dt, -0.72, 0.8); } const k = Math.exp(-4.2 * dt); me.spin.x *= k; me.spin.y *= k; }
    if (me.keys) { const { x, y } = me.keys; if ((x || y) && !(me.walk && !me.keys.head)) { me.look(-x * dt * 1.15, y * dt * 0.7, 1); me.spin.x = me.spin.y = 0; } }
    if (me.aim) { me.turn.x += (me.aim.x - me.turn.x) * damp(3.4, dt); me.turn.y += (me.aim.y - me.turn.y) * damp(3.4, dt); if (Math.abs(me.aim.x - me.turn.x) + Math.abs(me.aim.y - me.turn.y) < 0.004) me.aim = null; }
    if (me.trip < 1) { me.trip = Math.min(1, me.trip + dt / me.len); me.u = me.from + (me.want - me.from) * sm(me.trip); if (me.turn0) { me.turn.x = me.turn0.x * (1 - sm(me.trip)); me.turn.y = me.turn0.y * (1 - sm(me.trip)); if (me.trip >= 1) me.turn0 = null; } }
    const i = clamp(Math.floor(me.u), 0, N - 2), k = sm(me.u - i), pa = PLACES[i], pb = PLACES[i + 1], t = me.turn.x / RAD, a = sample(pa, pa.home - t, tall), b = sample(pb, pb.home - t, tall);
    A.fromArray(a.pos).lerp(B.fromArray(b.pos), k);
    let yaw = (pa.home + wrapD(pb.home - pa.home) * k) * RAD - me.turn.x, pitch = (a.pitch + (b.pitch - a.pitch) * k) * RAD + me.turn.y, fov = a.fov + (b.fov - a.fov) * k;
    // once there is a machine to see, one sits a little further back
    const facing = Math.max(0, Math.cos(me.turn.x)); me.back = (me.back ?? 0) + ((me.wide ? 1 : 0) - (me.back ?? 0)) * damp(1.2, dt); { const n = Math.max(0, 1 - Math.abs(me.u - 1)) * facing; A.z += 4.2 * me.back * n; A.y += 1.0 * me.back * n; A.x += 1.6 * me.back * n; }
    // between the hall and the fire one goes through the opening, not the wall
    if (i === 2) A.z -= Math.sin(Math.PI * k) * 4;
    if (i === 1) A.y += Math.sin(Math.PI * k) * 3.6;
    if (i === 0) A.x += Math.sin(Math.PI * k) * 3;
    if (me.walk) { me.step?.(dt); const w = me.walk; A.copy(w.p); yaw = w.yaw; pitch = w.pitch; fov = tall ? 72 : 56; }
    else if (me.leave) { const q = sm(me.trip), l = me.leave; A.lerpVectors(l.p, V().copy(A), q); yaw = l.yaw + circle(yaw - l.yaw) * q; pitch = l.pitch + (pitch - l.pitch) * q; fov = l.fov + (fov - l.fov) * q; if (me.trip >= 1) me.leave = null; }
    me.yaw = yaw;
    // the eye follows a flight at once, and lets go of it gently
    me.focusK = clamp((me.focusK ?? 0) + (me.focus ? dt * 3.2 : -dt * 0.7), 0, 1);
    if (me.focus) (me.focusAt ??= V()).lerp(me.focus, me.focusK < 0.05 ? 1 : damp(11, dt));
    let dist = 14;
    if (me.focusK > 0 && me.focusAt) { D.copy(me.focusAt).sub(A); dist = D.length(); const w = (me.focusW ?? 0.88) * sm(me.focusK); yaw += circle(Math.atan2(D.x, -D.z) - yaw) * w; pitch += (Math.atan2(D.y, Math.hypot(D.x, D.z)) - pitch) * w; if (dist < 5) A.addScaledVector(D.normalize(), -(5 - dist) * me.focusK); }
    // a long throw ends far away: one leans in to see how he took it
    { const far = me.focus && (me.focusW ?? 0.88) > 0.8 ? D.copy(me.focus).sub(A).length() : 0; me.near = (me.near ?? 1) + ((far > 15 ? Math.max(0.56, 15 / far) : 1) - (me.near ?? 1)) * damp(far > 15 ? 2.2 : 1.6, dt); fov *= me.near; }
    me.zoom += (me.zoomTo - me.zoom) * damp(5, dt);
    me.lean.x += ((me.down ? 0 : me.ndc.x) - me.lean.x) * damp(3, dt); me.lean.y += ((me.down ? 0 : me.ndc.y) - me.lean.y) * damp(3, dt);
    me.shake = Math.max(0, me.shake - dt * 2.4); const s = me.shake * me.shake * 0.012, now = performance.now() / 1000;
    yaw += me.lean.x * 0.035 - s * Math.sin(now * 61); pitch = clamp(pitch + me.lean.y * 0.022 + s * Math.sin(now * 47), -1.35, 1.35);
    dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    // leaning in: through the lens beyond a few steps, so that a window comes nearer without one's walking through it
    const steps = me.walk ? 0 : Math.min(3.4, 9 * (1 - 1 / me.zoom)); cam.position.copy(A).addScaledVector(dir, steps); fov = (2 * Math.atan(Math.tan((fov * RAD) / 2) / Math.max(0.85, me.zoom ** (me.walk ? 1 : 0.72)))) / RAD;
    cam.up.set(0, 1, 0); cam.lookAt(D.copy(cam.position).add(dir));
    cam.fov = fov; cam.near = 0.2; cam.far = 3000; cam.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    // what is sharp: whatever is under the middle of the view (outdoors, everything far is)
    if ((me.sharpT = (me.sharpT ?? 1) + dt) > 0.12) { me.sharpT = 0; const h = ph.cast([cam.position.x, cam.position.y, cam.position.z], [dir.x, dir.y, dir.z], 60); me.sharp = me.focusK > 0.3 ? dist : h ? clamp(h.t, 8, 40) : 40; }
    me.dist = me.focusDist ?? (me.dist ?? 14) + ((me.sharp ?? 14) - (me.dist ?? 14)) * damp(3, dt);
  };
  rig.focusDistance = () => me.dist ?? 14;
  /** Which two places light the room now, and how far between. */
  me.views = () => { const i = clamp(Math.floor(me.u), 0, PLACES.length - 2); return [PLACES[i].v, PLACES[i + 1].v, me.u - i]; };
  me.project = (p, o = V()) => { o.copy(p).project(cam); return { x: ((o.x + 1) / 2) * canvas.clientWidth, y: ((1 - o.y) / 2) * canvas.clientHeight, z: o.z }; };
  me.pxPerUnit = (p) => canvas.clientHeight / (2 * Math.tan((cam.fov * Math.PI) / 360) * Math.max(0.5, cam.position.distanceTo(p)));

  /** The hand's place in the room: along the pointer's ray, a little before whatever lies under it. */
  me.reachTo = (dt, first) => {
    ray.setFromCamera(me.ndc, cam);
    const o = ray.ray.origin, d = ray.ray.direction;
    const hit = ph.cast([o.x, o.y, o.z], [d.x, d.y, d.z], 60, STATIC | MACHINE);
    if (first !== undefined) { hand.depth = first; hand.set = false; }
    // in the open he is held up where he can be looked at; over a table, a seat or the floor he goes to it
    const easy = PLACES[me.want].hold ?? 8.6;
    let want = easy, rate = 3.2;
    if (hit && hit.normal.y > 0.5) { const over = hit.t - 1.9 / Math.max(0.3, -d.y); want = Math.max(4.5, over); rate = 4.2; want = Math.min(want, easy + 5.5); }
    else if (hit) want = Math.min(easy, hit.t - 1.4);
    if (hit) want = Math.min(want, hit.t - 1.1);
    // things worth meeting draw the hand to their own distance: a lamp, the keys, a seat
    for (const m of me.magnets?.() ?? []) { const s = me.project(m.p), w = me.pxPerUnit(m.p) * m.r; if (s.z < 1 && Math.abs(s.x - me.px[0]) < w && s.y - me.px[1] < w * (m.below ?? 1) && me.px[1] - s.y < w * (m.above ?? 1)) { want = o.distanceTo(m.p) - (m.near ?? 0.1); rate = 6; break; } }
    if (first === undefined) hand.depth += (clamp(want, 4, 40) - hand.depth) * damp(rate, dt);
    const to = A.copy(o).addScaledVector(d, hand.depth);
    // never into the floor
    const g = ph.ground(to.x, to.y + 3, to.z); if (to.y < g + 1.15) to.y = g + 1.15;
    if (!hand.set) { hand.p.copy(to); hand.v.set(0, 0, 0); hand.set = true; return; }
    const was = B.copy(hand.p);
    const k = damp(26, dt); hand.p.lerp(to, k);
    const step = C.copy(hand.p).sub(was), max = 46 * dt; if (step.length() > max) hand.p.copy(was).add(step.setLength(max));
    hand.v.lerp(D.copy(hand.p).sub(was).multiplyScalar(1 / Math.max(dt, 0.004)), 0.5);
    me.speed = hand.v.length();
  };
  return me;
}
