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
  function bake() {
    for (const m of [...baked.children]) { m.geometry.dispose(); baked.remove(m); }
    g.visible = true; g.updateWorldMatrix(true, true);
    const by = new Map(), extra = [];
    const walk = (o) => {
      if (!o.visible) return;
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
    g.visible = false;
  }
  bake();
  let running = false;
  return {
    s, r, g, baked, office,
    turning: () => running,
    turn() { if (running) return false; r.request(r.decks[1 - r.active] ?? 1); running = !!r.leg; if (running) { g.visible = true; baked.visible = false; } return running; },
    update(dt) { if (!running) return; r.advance(dt); draw(dt); if (!r.leg) { running = false; draw(0); bake(); baked.visible = true; } },
    status: () => r.status,
  };
}
/** Its solids: the desk, the working bed, the salvage tin, the archive, the cushions. */
export function worksSolids(ph) {
  const b = (name, a, z, o = {}) => { const p = W(...a), q = W(...z); ph.solid([Math.abs(q.x - p.x) / 2, Math.abs(q.y - p.y) / 2, Math.abs(q.z - p.z) / 2], [(p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2], 0, { name, works: name, ...o }); return [p, q]; };
  const out = { desk: b('desk', [-8.6, 0, -1.6], [-4.5, 7.06, 1.7], { perch: 'desk' }), bed: b('bed', [-3.35, 5.9, -2.3], [3.35, 7.66, 2.3], { perch: 'bed' }), low: b('low', [-3.35, 0, 0.6], [3.35, 2.2, 5.2]), archive: b('archive', [5.4, 0, -3], [11.2, 9.6, 2.0]), shelf: b('shelf', [-7.4, 9.2, -4.6], [-4.0, 9.39, -2.6], { perch: 'ledge' }) };
  // the tin: a ring of thin walls, open at the top
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, p = W(5.513 + Math.cos(a) * 1.25, 6.4, 3.71 + Math.sin(a) * 1.25); ph.solid([0.05, 0.62, 0.3], [p.x, p.y, p.z], -a, { name: 'tin', works: 'tin' }); }
  b('tin-foot', [4.4, 0, 2.6], [6.6, 5.6, 4.8], { works: 'tin' });
  const p = W(8.47, 0.62, 4.7); ph.solid([1.28, 0.36, 0.8], [p.x, p.y, p.z], 0, { name: 'pillow', soft: true, bouncy: 0.55, perch: 'pillow' });
  return out;
}
