// @ts-nocheck
// The Works in the old bench's bay, at the house's scale. Astra's machine, drawn as one baked piece while it rests and
// live only while the wheel turns (about 700 draws become a few dozen).
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { carousel } from '../works/wheel.ts';
import { library, crane } from '../works/archive.ts';
import { projects } from '../works/projects.ts';
import { booth } from '../works/booth.ts';
import { station } from '../elbow/station.ts';
import { Flyer } from '../flyer/life.ts';
import { idle } from './puppet.ts';
import { ease } from '../works/motion.ts';
export const K = 0.55, AT = new T.Vector3(-1.8 * K, -3.5, -5 + 7.45 * K);
/** A point of The Works in house space. */
export const W = (x, y, z) => new T.Vector3(x * K + AT.x, y * K + AT.y, z * K + AT.z);
export function works(c, model) {
  const g = new T.Group(); g.scale.setScalar(K); g.position.copy(AT);
  const s = new Flyer(); s.at = [...s.seat];
  const r = s.works, wheel = carousel(g), store = library(g, 0), hoist = crane(g, 0), trays = projects(g, model);
  let op = idle();
  const office = new T.Group(); g.add(office);
  const control = booth(office, { ...model, body: new T.Group(), pose: (p) => { op = p; } });
  const rig = station(g, s, false);
  const draw = (dt) => { const f = r.frame(); rig(f); wheel({ ...f, clear: Math.max(s.out, f.clear) }, r); store(f); hoist(f); trays(f, r); control({ ...f, clear: Math.max(s.out, f.clear) }, r, dt); };
  for (let i = 0; i < 10; i++) { r.advance(0.03); draw(0.03); }
  // the studies' paints were mixed for a brighter stage: bring them down to the cabin's evening
  const toned = new Map();
  const tone = (m) => { if (toned.has(m)) return toned.get(m); const k = m.clone(); k.onBeforeCompile = m.onBeforeCompile; k.customProgramCacheKey = m.customProgramCacheKey; if (k.isMeshStandardMaterial) { k.color.multiplyScalar(0.62); k.metalness = Math.min(k.metalness, 0.3); k.roughness = Math.max(k.roughness, 0.5); k.envMapIntensity = 0.5; } else if (k.isMeshBasicMaterial && k.color) k.color.multiplyScalar(0.8); toned.set(m, k); return k; };
  g.traverse((o) => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(tone) : tone(o.material); } });
  c.scene.add(g);
  const baked = new T.Group(); c.scene.add(baked);
  const trayOf = []; g.traverse((o) => { const m = /^project(\d)$/.exec(o.userData.action ?? ''); if (m) trayOf[m[1]] = o; });
  let live = false; // (hands on: the tray on the working bed is not baked, so that its toy can run)
  function bake() {
    for (const m of [...baked.children]) { m.geometry.dispose(); baked.remove(m); }
    g.visible = true; for (const o of g.children) o.visible = o.userData.shown ??= o.visible; g.updateWorldMatrix(true, true); const top = live ? trayOf[r.current] : null;
    const by = new Map(), extra = [];
    const walk = (o) => {
      if (!o.visible || o === top) return;
      if (o.isMesh && !Array.isArray(o.material) && !o.isSkinnedMesh) {
        const tr = o.material.transparent;
        if (tr) extra.push(o);
        else { let q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k); q.applyMatrix4(o.matrixWorld); const key = o.material.uuid + Object.keys(q.attributes).sort().join(); if (!by.has(key)) by.set(key, [o.material, []]); by.get(key)[1].push(q); }
      } else if (o.isSprite) extra.push(o);
      for (const k of o.children) walk(k);
    };
    walk(g);
    for (const [m, list] of by.values()) { const q = mergeGeometries(list); if (!q) continue; const me = new T.Mesh(q, m); me.castShadow = me.receiveShadow = true; baked.add(me); list.forEach((x) => x.dispose()); }
    for (const o of extra) { const k = o.clone(false); o.matrixWorld.decompose(k.position, k.quaternion, k.scale); baked.add(k); }
    if (top) for (const o of g.children) o.visible = o === top; else g.visible = false;
  }
  bake();
  let running = false;
  const show = () => { if (running) return; running = true; for (const o of g.children) o.visible = o.userData.shown; g.visible = true; baked.visible = false; me.say?.('turning'); };
  const rest = () => { running = false; r.elapsed = 0; r.leg = null; r.requested = -1; D.kind = null; D.motor = null; D.grab = null; draw(0); bake(); baked.visible = true; me.say?.('seated', r.current); };
  /**
   * Turned by hand or by its motor. Astra's machine is a function of one number, how far into a move it is, so a hand can
   * hold that number: the wheel is a real wheel (phi, in half turns, with weight), the hoist follows its rail.
   */
  const D = { kind: null, phi: 0, v: 0, grab: null, motor: null, pins: 0, seat: false, rate: 1, who: null };
  const inv = (u) => 0.5 - Math.sin(Math.asin(1 - 2 * Math.min(1, Math.max(0, u))) / 3);
  function rolling(dt) {
    r.clock += dt; for (const id of r.decks) r.ticks[id] += dt;
    if (D.seat) { D.pins = Math.max(0, D.pins - dt / 0.45); const far = D.seat === 'far'; r.elapsed = far ? 7.05 + 1.95 * (1 - D.pins) : 2.8 * D.pins; if (D.grab !== null && D.pins > 0.4) { D.seat = false; } else { if (!D.clunk && D.pins < 0.6) { D.clunk = true; me.say?.('clunk'); } if (D.pins <= 0) { if (far) r.turns++; r.lastSwitch = r.clock; rest(); } return; } }
    if (D.pins < 1) { D.pins = Math.min(1, D.pins + dt / 0.24); r.elapsed = 2.8 * D.pins; if (D.pins < 1) return; me.say?.('unpinned'); }
    for (let i = 0, h = dt / 3; i < 3; i++) {
      if (D.grab !== null) D.v += ((D.grab - D.phi) * 110 - D.v * 17) * h;
      else if (D.motor !== null) D.v += (Math.max(-0.42, Math.min(0.42, (D.motor - D.phi) * 2.6)) * D.rate - D.v) * 5 * h;
      else { const off = D.phi - Math.round(D.phi); D.v += (-3.6 * Math.sin(2 * Math.PI * D.phi) - (0.8 + 7 * Math.exp(-off * off * 60)) * D.v) * h; } // (the pins' seats catch it)
      D.v = Math.max(-2.4, Math.min(2.4, D.v)); D.phi += D.v * h;
    }
    const near = Math.round(D.phi), t = Math.floor(D.phi * 14); if (t !== D.tick) { D.tick = t; me.say?.('tick', Math.abs(D.v)); }
    if (D.grab === null && (D.motor === null || Math.abs(D.motor - D.phi) < 0.03) && Math.abs(D.phi - near) < 0.03 && Math.abs(D.v) < 0.16) { D.seat = near > Math.floor(D.phi) ? 'far' : 'here'; D.clunk = false; r.turns = D.seat === 'far' ? near - 1 : near; D.phi = near; D.v = 0; r.elapsed = D.seat === 'far' ? 7.05 : 2.8; return; }
    r.turns = Math.floor(D.phi); r.elapsed = 2.8 + 4.25 * inv(D.phi - r.turns);
  }
  function hoisting(dt) {
    const c = r.elapsed; let to = c;
    if (D.grab !== null) to = c + Math.max(-7, Math.min(7, (D.grab - c) * 9)) * dt; else if (D.motor !== null) to = c + 2.3 * D.rate * dt;
    if (Math.floor(to * 5) !== Math.floor(c * 5)) me.say?.('tick', 0.5);
    if (to < c) { r.elapsed = Math.max(0.2, to); r.clock += dt; } else { r.advance(to - c); if (!r.leg) rest(); }
  }
  let ease1 = 0, awake = 0; const goal = [...r.settings];
  const me = {
    s, r, g, baked, office, D, trayOf,
    turning: () => running,
    /** (his own way of turning it, before it could be turned by hand) */
    turn() { return live ? me.want(r.decks[1 - r.active], 'patch') : running ? false : (r.request(r.decks[1 - r.active] ?? 1), r.leg ? (show(), true) : false); },
    get live() { return live; },
    setLive(v) { live = v; if (!running) { r.turns = 100 + r.active; draw(0); bake(); } },
    /** Bring a project to the working bed, by its motor. */
    want(id, who = 'you') { if (r.brake || (running && D.kind !== null && D.kind !== 'wheel' && r.requested !== id)) return false; if (!running && id === r.current) return false;
      if (r.decks.includes(id)) { if (D.kind === 'hoist') return false; me.take(); if (D.kind !== 'wheel') return false; const n = r.decks.indexOf(id), k = Math.round(D.phi); D.motor = [k, k + 1, k + 2].find((q) => q % 2 === n && q > D.phi - 0.3); }
      else if (!running) { r.request(id); D.kind = 'hoist'; D.motor = 19; show(); } else D.motor = 19;
      D.who = who; D.rate = 1; return true; },
    /** The hand takes the wheel: the pins come out. */
    take() { if (r.brake) return false; if (!running) { r.leg = 'wheel'; r.requested = r.decks[1 - r.active]; r.elapsed = 0; D.kind = 'wheel'; D.phi = r.turns; D.v = 0; D.pins = 0; D.seat = false; D.grab = null; D.motor = null; D.who = 'you'; show(); } return D.kind; },
    /** Whoever was at the lever has let go of it. */
    letGo() { D.motor = null; D.grab = null; },
    brake(v) { r.brake = v; if (v) me.letGo(); },
    /** The toy on the working bed: one adjustment, and it runs for a while. */
    play() { if (running) return; const id = r.current; goal[id] = (goal[id] + 1) % 3; awake = 9; },
    get playing() { return awake > 0; },
    update(dt) {
      if (running) { if (!live) { r.advance(dt); draw(dt); if (!r.leg) { running = false; draw(0); bake(); baked.visible = true; } return; } if (D.kind === "wheel") rolling(dt); else hoisting(dt); if (running) draw(dt); return; }
      if (!live) return; const id = r.current; awake = Math.max(0, awake - dt); ease1 += ((awake > 0 ? 1 : 0) - ease1) * Math.min(1, dt * 3); if (ease1 < 0.004) return; r.settings[id] += (goal[id] - r.settings[id]) * Math.min(1, dt * 5); if (Math.abs(goal[id] - r.settings[id]) < 0.01) r.settings[id] = goal[id]; r.ticks[id] += dt * ease1; trays(r.frame(), r);
    },
    status: () => r.status,
  };
  return me;
}
/** Its solids: the desk, the working bed, the salvage tin, the archive, the cushions. */
export function worksSolids(ph) {
  const cols = {};
  const b = (name, a, z, o = {}) => { const p = W(...a), q = W(...z); cols[name] = ph.solid([Math.abs(q.x - p.x) / 2, Math.abs(q.y - p.y) / 2, Math.abs(q.z - p.z) / 2], [(p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2], 0, { name, works: name, ...o }); return [p, q]; };
  const out = { desk: b('desk', [-8.6, 0, -1.6], [-4.5, 7.06, 1.7], { perch: 'desk' }), bed: b('bed', [-3.35, 5.9, -2.3], [3.35, 7.66, 2.3], { perch: 'bed' }), low: b('low', [-3.35, 0, 0.6], [3.35, 2.2, 5.2]), archive: b('archive', [5.4, 0, -3], [11.2, 9.6, 2.0]), shelf: b('shelf', [-7.4, 9.2, -4.6], [-4.0, 9.39, -2.6], { perch: 'ledge' }) };
  // the tin: a ring of thin walls, open at the top
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, p = W(5.513 + Math.cos(a) * 1.25, 6.4, 3.71 + Math.sin(a) * 1.25); ph.solid([0.05, 0.62, 0.3], [p.x, p.y, p.z], -a, { name: 'tin', works: 'tin' }); }
  b('tin-foot', [4.4, 0, 2.6], [6.6, 5.6, 4.8], { works: 'tin' });
  const p = W(8.47, 0.62, 4.7); ph.solid([1.28, 0.36, 0.8], [p.x, p.y, p.z], 0, { name: 'pillow', soft: true, bouncy: 0.55, perch: 'pillow' });
  Object.defineProperty(out, 'cols', { value: cols }); // (the colliders themselves, for the bed that can leave)
  return out;
}
