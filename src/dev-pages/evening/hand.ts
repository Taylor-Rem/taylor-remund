// @ts-nocheck
// The visitor: a pointer that becomes a hand in the room, and the place they are watching from.
import * as T from 'three';
import { STATIC, PROP, MACHINE } from './phys.ts';
import { F, FB, LOFT } from './cabin.ts';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (r, dt) => 1 - Math.exp(-r * dt);
const sm = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };
/** Where one can sit in the cabin, in order along the way through it. `v`: whose lamps light it. */
export const PLACES = [
  { id: 'loft', pos: [-14.4, 15.7, 27.4], to: [-24.6, 13.3, 32.4], fov: 52, v: 'vibe', phone: { pos: [-13.9, 16.4, 28.4], fov: 80 } },
  { id: 'bench', hold: 10.6, pos: [0.5, 2.5, 13.6], to: [0.3, -0.95, -1], fov: 44, v: 'room', phone: { pos: [0.4, 2.2, 18.5], fov: 62 } },
  { id: 'hall', pos: [14.6, 4.9, 28.4], to: [14.9, -2.0, 6], fov: 46, v: 'room', phone: { fov: 70 } },
  { id: 'fire', pos: [37.7, -1.2, 25.9], to: [41.2, -3.3, 12], fov: 48, v: 'relax', phone: { pos: [38.6, -1.2, 27.5], fov: 64 } },
];
export const zoneOf = (p) => (p.y > LOFT - 1.5 && p.x < -11 ? 0 : p.x > 29.2 ? 3 : p.x > 9.5 || p.z > 13 ? 2 : 1);

export function visitor(c, ph, canvas) {
  const { cam, stage } = c, rig = stage.camera;
  const me = { u: 1, want: 1, from: 1, trip: 1, zoom: 1, turn: { x: 0, y: 0 }, lean: { x: 0, y: 0 }, ndc: new T.Vector2(0, 0), px: [0, 0], down: false, speed: 0, shake: 0, focus: null, zoomTo: 1, lens: 1 };
  const hand = { p: V(), v: V(), depth: 12, set: false };
  me.hand = hand;
  me.eye = () => cam.position;
  const place = (i) => { const a = PLACES[i], tall = innerWidth < innerHeight * 0.9, o = tall ? { ...a, ...a.phone } : a; return o; };
  const A = V(), B = V(), C = V(), D = V(), dir = V(), ray = new T.Raycaster();
  me.go = (i) => { i = typeof i === 'string' ? PLACES.findIndex((p) => p.id === i) : i; if (!PLACES[i] || i === me.want) return; me.from = me.u; me.want = i; me.trip = 0; me.len = 0.7 + Math.abs(me.from - i) * 0.5; me.turn.x = me.turn.y = 0; };
  me.at = () => PLACES[me.want].id;
  me.travelling = () => me.trip < 1;
  rig.update = (dt) => {
    if (me.trip < 1) { me.trip = Math.min(1, me.trip + dt / me.len); me.u = me.from + (me.want - me.from) * sm(me.trip); }
    const i = clamp(Math.floor(me.u), 0, PLACES.length - 2), k = sm(me.u - i), a = place(i), b = place(i + 1);
    A.fromArray(a.pos).lerp(B.fromArray(b.pos), k);
    // once there is a machine to see, one sits a little further back
    me.back = (me.back ?? 0) + ((me.wide ? 1 : 0) - (me.back ?? 0)) * damp(1.2, dt); { const n = Math.max(0, 1 - Math.abs(me.u - 1)); A.z += 4.2 * me.back * n; A.y += 1.0 * me.back * n; A.x += 1.6 * me.back * n; } C.fromArray(a.to).lerp(D.fromArray(b.to), k);
    // between the hall and the fire one goes through the opening, not the wall
    if (i === 2) { A.z -= Math.sin(Math.PI * k) * 4; }
    if (i === 1) { A.y += Math.sin(Math.PI * k) * 3.6; }
    if (i === 0) { A.x += Math.sin(Math.PI * k) * 3; }
    let fov = a.fov + (b.fov - a.fov) * k;
    // the eye follows a flight at once, and lets go of it gently
    me.focusK = clamp((me.focusK ?? 0) + (me.focus ? dt * 3.2 : -dt * 0.7), 0, 1);
    if (me.focus) (me.focusAt ??= V()).lerp(me.focus, me.focusK < 0.05 ? 1 : damp(11, dt));
    if (me.focusK > 0 && me.focusAt) { const far = D.copy(me.focusAt).sub(A).length(); C.lerp(me.focusAt, (me.focusW ?? 0.88) * sm(me.focusK)); if (far < 5) A.addScaledVector(D.normalize(), -(5 - far) * me.focusK); }
    // a long throw ends far away: one leans in to see how he took it
    { const far = me.focus && (me.focusW ?? 0.88) > 0.8 ? D.copy(me.focus).sub(A).length() : 0; me.near = (me.near ?? 1) + ((far > 15 ? Math.max(0.56, 15 / far) : 1) - (me.near ?? 1)) * damp(far > 15 ? 2.2 : 1.6, dt); fov *= me.near; }
    me.zoom += (me.zoomTo - me.zoom) * damp(5, dt);
    dir.copy(C).sub(A); const dist = dir.length(); dir.normalize();
    me.lean.x += ((me.down ? 0 : me.ndc.x) - me.lean.x) * damp(3, dt); me.lean.y += ((me.down ? 0 : me.ndc.y) - me.lean.y) * damp(3, dt);
    me.shake = Math.max(0, me.shake - dt * 2.4); const s = me.shake * me.shake * 0.012, t = performance.now() / 1000;
    dir.applyAxisAngle(V(0, 1, 0), -me.lean.x * 0.035 + me.turn.x + s * Math.sin(t * 61));
    const right = B.crossVectors(dir, V(0, 1, 0)).normalize().clone();
    dir.applyAxisAngle(right, me.lean.y * 0.022 + me.turn.y + s * Math.sin(t * 47));
    cam.position.copy(A).addScaledVector(dir, dist * (1 - 1 / me.zoom) * 0.75);
    cam.up.set(0, 1, 0); cam.lookAt(D.copy(cam.position).add(dir));
    cam.fov = fov; cam.near = 0.2; cam.far = 3000; cam.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    me.dist = me.focusDist ?? dist;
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
