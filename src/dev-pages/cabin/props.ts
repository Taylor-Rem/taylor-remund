// @ts-nocheck
// Everything a raccoon can knock over: the cabin's own loose things, and what lies about his bench.
import * as T from 'three';
import { box, cyl, ball, ring, helix, join, group, brass, gold, copper, iron, teal, ink, wine, oak, dark, maple, enamel, nickel, glow, paint, tin, label } from '../works/metal.ts';
import { PROP, LAMP } from './phys.ts';
import { F, FB, LOFT } from './cabin.ts';

export function props(c, ph) {
  const { scene } = c, list = [];
  const Q = new T.Quaternion(), P = new T.Vector3();
  const soft = (() => { const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.45, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(k); })();
  const shadowMat = new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const shadowGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shadow = (r) => { const m = new T.Mesh(shadowGeo, shadowMat); m.scale.set(r * 2.5, 1, r * 2.5); m.renderOrder = 1; scene.add(m); return m; };
  function add(o) {
    // o: { id, kind, at, yaw, mesh, shapes, r, shiny, sound, home }
    const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), o.yaw ?? 0);
    const p = { shiny: 0, sound: 'wood', r: 0.4, ...o, home: { p: new T.Vector3(...o.at), q: q.clone() }, touched: 0, born: performance.now() };
    p.body = ph.body({ at: o.at, q, shapes: o.shapes, lin: o.lin ?? 0.2, ang: o.ang ?? 0.9, group: PROP, own: { kind: 'prop', prop: p }, ccd: o.ccd });
    p.shadow = shadow(p.r);
    scene.add(o.mesh);
    list.push(p);
    p.body.sleep?.();
    return p;
  }
  const wrap = (obj, dy) => { const g = new T.Group(); obj.position.set(0, dy, 0); g.add(obj); return g; };

  // ---- the house's own
  const SPEC = {
    mug: { sound: 'clay', mass: 0.25, shiny: 0.3 }, cushion: { sound: 'soft', mass: 0.3, bouncy: 0.5, round: 0.2 }, books: { sound: 'book', mass: 0.9 }, pickleball: { sound: 'tok', mass: 0.3, bouncy: 0.5 },
    boxingGloves: { sound: 'soft', mass: 0.4, bouncy: 0.55, round: 0.2 }, stool: { sound: 'wood', mass: 0.8 }, gameController: { sound: 'tok', mass: 0.2, shiny: 0.4 }, laptop: { sound: 'tok', mass: 0.4 }, blanket: { sound: 'soft', mass: 0.5, still: true },
  };
  const lamps = [];
  let n = 0;
  for (const { placement: pl, thing, piece } of c.loose) {
    const mesh = c.draw(piece, { castShadow: true }), [w, h, d] = thing.size, yaw = (pl.yaw * Math.PI) / 180;
    if (pl.id === 'pendantGlobe') { lamps.push(lamp(pl, mesh, h, w)); continue; }
    const s = SPEC[pl.id];
    if (s.still) { mesh.position.set(...pl.at); mesh.rotation.y = yaw; scene.add(mesh); (c.blankets ??= []).push(mesh); continue; }
    const half = [w / 2 * 0.94, h / 2 * 0.96, d / 2 * 0.94];
    const shapes = pl.id === 'stool' ? [{ cyl: [0.12, w / 2 * 0.95], at: [0, h / 2 - 0.12, 0], mass: 0.5 }, { cyl: [h / 2 - 0.12, w / 2 * 0.62], at: [0, -0.1, 0], mass: 0.3 }] : [{ box: half, mass: s.mass, round: s.round ?? 0.03, bouncy: s.bouncy ?? 0.15 }];
    add({ id: pl.id + n++, kind: pl.id, at: [pl.at[0], pl.at[1] + h / 2 + 0.01, pl.at[2]], yaw, mesh: wrap(mesh, -h / 2), shapes, r: Math.max(w, d) / 2, shiny: s.shiny ?? 0, sound: s.sound, area: pl.area });
  }

  /** A globe on its flex: a ball that hangs from a point, its light and its glow going with it. */
  function lamp(pl, mesh, h, w) {
    const top = new T.Vector3(pl.at[0], pl.at[1] + h, pl.at[2]), r = w / 2 * 0.92, L = h - r;
    const pivot = new T.Group();
    pivot.position.copy(top);
    mesh.position.set(0, -h, 0);
    mesh.rotation.y = (pl.yaw * Math.PI) / 180;
    pivot.add(mesh);
    scene.add(pivot);
    const o = { id: pl.key, top, L, r, pivot, src: c.lamps.get(pl.key), lamp: true };
    o.srcRest = o.src?.at.clone();
    o.body = ph.body({ at: [top.x, top.y - L, top.z], shapes: [{ ball: r, mass: 1.1, bouncy: 0.3, loud: 14 }], lin: 0.22, ang: 1.5, group: LAMP, own: { kind: 'lamp', lamp: o } });
    const anchor = ph.world.createRigidBody(ph.R.RigidBodyDesc.fixed().setTranslation(top.x, top.y, top.z));
    ph.world.createImpulseJoint(ph.R.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: L, z: 0 }), anchor, o.body, true);
    return o;
  }

  // ---- what lies about: the ledger's coins, his salvage, blocks, logs, the council's spare heads
  const mk = (fn) => { const g = new T.Group(); fn(g); join(g); g.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); return g; };
  const coin = (j) => mk((g) => { cyl(g, j % 2 ? gold : brass, 0, 0, 0, 0.27, 0.12); cyl(g, j % 2 ? brass : gold, 0, 0.055, 0, 0.17, 0.03); });
  const coins = (x, y, z, k, tag) => { for (let j = 0; j < k; j++) add({ id: tag + j, kind: 'coin', at: [x + ((j * 7) % 3 - 1) * 0.012, y + 0.065 + j * 0.128, z], mesh: coin(j), shapes: [{ cyl: [0.06, 0.27], mass: 0.12, bouncy: 0.25, loud: 2 }], r: 0.27, shiny: 1, sound: 'coin' }); };
  const crate = (id, x, z, y = F) => add({ id, kind: 'crate', at: [x, y + 0.56, z], yaw: 0.2, mesh: mk((g) => { for (const s of [-1, 1]) { box(g, maple, 0, 0, s * 0.5, 1.2, 1.04, 0.09); box(g, maple, s * 0.56, 0, 0, 0.09, 1.04, 0.92); for (const t of [-1, 1]) box(g, oak, s * 0.54, 0, t * 0.5, 0.13, 1.1, 0.13); } box(g, oak, 0, 0.5, 0, 1.24, 0.09, 1.1); box(g, dark, 0, -0.48, 0, 1.1, 0.08, 1); }), shapes: [{ box: [0.6, 0.55, 0.54], mass: 1.5, friction: 0.8 }], r: 0.75, sound: 'wood' });
  crate('crate-a', 5.4, 2.4); crate('crate-b', 6.8, 1.6);
  const top = F + 1.11;
  coins(5.15, top, 2.2, 6, 'ca'); coins(5.75, top, 2.25, 5, 'cb'); coins(5.45, top, 2.75, 7, 'cc');
  const bits = [['nut', brass], ['nut', copper], ['nut', nickel], ['bolt', gold], ['bolt', iron], ['gear', brass], ['gear', copper], ['key', gold], ['nut', gold], ['bolt', copper]];
  bits.forEach(([k, m], i) => {
    const mesh = mk((g) => {
      if (k === 'nut') { cyl(g, m, 0, 0, 0, 0.17, 0.12); cyl(g, ink, 0, 0.005, 0, 0.08, 0.125); }
      if (k === 'bolt') { cyl(g, m, 0, 0.13, 0, 0.13, 0.09); cyl(g, m, 0, -0.05, 0, 0.065, 0.32); }
      if (k === 'gear') { cyl(g, m, 0, 0, 0, 0.2, 0.08); for (let j = 0; j < 9; j++) { const a = (j / 9) * 6.283; box(g, m, Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22, 0.08, 0.08, 0.08); } cyl(g, ink, 0, 0, 0, 0.06, 0.09); }
      if (k === 'key') { ring(g, m, 0, 0.12, 0, 0.11, 0.032); box(g, m, 0, -0.1, 0, 0.05, 0.3, 0.05); box(g, m, 0.07, -0.2, 0, 0.1, 0.05, 0.05); }
    });
    add({ id: 'bit' + i, kind: k, at: [6.38 + (i % 4) * 0.27, top + 0.15 + Math.floor(i / 4) * 0.02, 1.25 + Math.floor(i / 4) * 0.34], mesh, shapes: [k === 'bolt' || k === 'key' ? { box: [0.08, 0.2, 0.08], mass: 0.08, loud: 2 } : { cyl: [0.05, 0.2], mass: 0.08, loud: 2 }], r: 0.2, shiny: 1, sound: 'coin' });
  });
  // three books and a mug's worth of clutter by the sofa, firewood that will not stay stacked, blocks by the rug
  const book = (id, col, x, y, z, yaw, s = 1) => add({ id, kind: 'book', at: [x, y + 0.13, z], yaw, mesh: mk((g) => { box(g, paint(col, 0, 0.7), 0, 0.1, 0, 0.98 * s, 0.05, 0.72); box(g, paint(col, 0, 0.7), 0, -0.1, 0, 0.98 * s, 0.05, 0.72); box(g, paint(col, 0, 0.7), -0.47 * s, 0, 0, 0.05, 0.24, 0.72); box(g, paint('#e9dcc0', 0, 1), 0.02, 0, 0, 0.9 * s, 0.17, 0.66); box(g, brass, 0.1, 0.128, 0, 0.4 * s, 0.006, 0.06); }), shapes: [{ box: [0.49 * s, 0.125, 0.36], mass: 0.35 }], r: 0.55, sound: 'book' });
  [['#7a2a1e', 0.1], ['#1f4f45', -0.15], ['#b87a2c', 0.3], ['#26405c', 0]].forEach(([col, yaw], i) => book('hb' + i, col, 15.6, F + i * 0.26, 16.2, yaw));
  for (const z of [21.6 - 0.86, 21.6 + 0.86]) ph.solid([0.7, 0.16, 0.06], [46.0, FB + 0.16, z], 0, { name: 'chock' });
  for (let i = 0; i < 6; i++) {
    const row = i < 3 ? 0 : i < 5 ? 1 : 2, k = i < 3 ? i - 1 : i < 5 ? i - 3.5 : 0;
    const g = mk((o) => { cyl(o, dark, 0, 0, 0, 0.25, 1.5); cyl(o, maple, 0, 0.752, 0, 0.21, 0.02); cyl(o, maple, 0, -0.752, 0, 0.21, 0.02); });
    const holder = new T.Group(); g.rotation.z = Math.PI / 2; holder.add(g);
    add({ id: 'log' + i, kind: 'log', at: [46.0, FB + 0.255 + row * 0.435, 21.6 + k * 0.505], yaw: 0, mesh: holder, shapes: [{ cyl: [0.75, 0.25], q: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }, mass: 0.7, friction: 0.9 }], r: 0.6, sound: 'wood' });
  }
  const heads = [enamel, copper, iron];
  heads.forEach((m, k) => add({ id: 'head' + k, kind: 'head', at: [4.5 + k * 1.15, F + 0.42, 4.4 + (k % 2) * 0.5], yaw: 0.3 - k * 0.4, mesh: mk((v) => { box(v, m, 0, 0, 0, 0.9, 0.66, 0.69, 0.13); for (const s of [-1, 1]) { cyl(v, brass, s * 0.21, 0.05, 0.351, 0.154, 0.089).rotation.x = Math.PI / 2; ball(v, glow, s * 0.21, 0.054, 0.394, 0.074); box(v, ink, s * 0.21, 0.21, 0.413, 0.287, 0.074, 0.069).rotation.z = 0.34 * (k - 1) * s; } box(v, brass, 0, -0.19, 0.35, 0.338, 0.052, 0.035); cyl(v, brass, 0, 0.42, 0, 0.034, 0.21); ball(v, gold, 0, 0.53, 0, 0.09); }), shapes: [{ box: [0.45, 0.34, 0.36], mass: 0.6, round: 0.08 }], r: 0.55, shiny: 0.6, sound: 'tin' }));
  // his spring
  const spring = (() => { const g = new T.Group(); const h = helix(g, 0.19, 0.62, 6); h.traverse?.((m) => { if (m.isMesh) m.material = copper; }); const e = mk((o) => { ring(o, gold, 0, -0.3, 0, 0.19, 0.04); ring(o, gold, 0, 0.3, 0, 0.19, 0.04); }); g.add(e); return add({ id: 'spring', kind: 'spring', at: [0.6, 1.15, -0.55], mesh: g, shapes: [{ cap: [0.14, 0.21], mass: 0.3, bouncy: 0.72, loud: 2 }], r: 0.32, shiny: 0.9, sound: 'spring', ccd: true, ang: 0.4 }); })();

  const place = (dtShadow) => {
    for (const p of list) {
      const b = p.body;
      if (p.carried) { p.shadow.visible = false; continue; }
      const t = b.translation(), r = b.rotation();
      p.mesh.position.set(t.x, t.y, t.z); p.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      if (!b.isSleeping() || p.shadowY === undefined) {
        p.shadowY = ph.ground(t.x, t.y + 0.05, t.z);
        const hgt = t.y - p.shadowY;
        p.shadow.visible = hgt < 5;
        p.shadow.position.set(t.x, p.shadowY + 0.02, t.z);
        const k = p.r * 2.6 * (1 + hgt * 0.18);
        p.shadow.scale.set(k, 1, k);
      }
    }
    for (const l of lamps) {
      const t = l.body.translation();
      P.set(t.x - l.top.x, t.y - l.top.y, t.z - l.top.z).normalize();
      l.pivot.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), P);
      l.swing = Math.acos(Math.min(1, -P.y));
      if (l.src) l.src.at.copy(l.srcRest).sub(l.top).applyQuaternion(l.pivot.quaternion).add(l.top);
    }
  };
  return { list, lamps, spring, place, add, mk, shadow, byId: (id) => list.find((p) => p.id === id) };
}
