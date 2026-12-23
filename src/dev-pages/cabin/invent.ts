// @ts-nocheck
// The nuisance, and what he does about it. You keep throwing his spring; he fetches it, twice. Then he measures the
// room, works something out, carries it across the floor and bolts it together, and tries it on every throw so far.
import * as T from 'three';
import { Flight, Search, build, axes, solidOf, SIZE, TIN, DT, BIN } from './engine.ts';
import { box, cyl, ring, ball, helix, brass, gold, copper, iron, oak, maple, wine, ink, teal, nickel, tin } from '../works/metal.ts';
import { MACHINE } from './phys.ts';
import { F, FB } from './cabin.ts';
import { ease } from './patch.ts';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
const KEY = 'evening-1';

export function invent(E) {
  const { c, ph, props, patch: P, mind: M, say } = E, snd = () => E.sound, spring = props.spring;
  const solids = c.boxes.filter((b) => !b.min || (b.min[0] < 29 && b.min[1] < 11 && b.name !== 'loft-floor')).filter((b) => b.name !== 'stair' && !(b.c && (b.area === 'relax' || b.area === 'loft' || b.area === 'vibe'))).map(solidOf)
    .concat(Object.entries(E.solids).map(([, [a, b]]) => solidOf({ min: [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.min(a.z, b.z)], max: [Math.max(a.x, b.x), Math.max(a.y, b.y), Math.max(a.z, b.z)] })));
  // the tin's own walls and foot
  solids.push(solidOf({ min: [TIN.x - 0.55, F, TIN.z - 0.55], max: [TIN.x + 0.55, TIN.y - 0.85, TIN.z + 0.55] }));
  const me = { cases: [], parts: [], rev: 0, fetched: 0, flight: null, tries: 0, state: 'idle', caught: 0, open: 0 };
  E.invent = me;
  const legal = (q, all, cases) => q.x > -9.5 && q.x < 16 && q.z > -2 && q.z < 9.6 && q.y > F + 0.25 && q.y < 5.4 && !(q.x > -6.3 && q.x < 5.4 && q.z < 3.4 && q.y < 5) && !(q.y < 4.6 && q.x > 4.4 && q.x < 15.6 && q.z > 10.6 && q.z < 20) && cases.every((t) => Math.hypot(t.x - q.x, t.y - q.y, t.z - q.z) > 1.8) && all.every((o) => o === q || Math.hypot(o.x - q.x, o.y - q.y, o.z - q.z) > 1.8);

  // ---- parts one can see, lean on, and steal
  const shapes = {
    spring: (g) => { box(g, brass, 0, 0, 0, 1.7, 0.13, 1.7, 0.05); box(g, wine, 0, 0.075, 0, 1.3, 0.03, 1.3); for (const [a, b] of [[-0.45, -0.45], [0.45, -0.45], [0, 0.5]]) { const h = helix(g, 0.17, 0.5, 4); h.position.set(a, -0.32, b); } box(g, iron, 0, -0.6, 0, 1.3, 0.09, 1.3, 0.03); },
    plank: (g) => { box(g, oak, 0, 0, 0, 1.4, 0.1, 2.7, 0.03); for (const s of [-1, 1]) { box(g, brass, 0, 0.01, s * 1.25, 1.44, 0.13, 0.12, 0.02); box(g, maple, s * 0.68, 0.09, 0, 0.08, 0.12, 2.5, 0.02); } },
    belt: (g) => { box(g, ink, 0, 0, 0, 1.1, 0.22, 2.6, 0.1); for (const s of [-1, 1]) { cyl(g, brass, 0, 0, s * 1.22, 0.17, 1.3).rotation.z = Math.PI / 2; box(g, teal, s * 0.62, 0, 0, 0.09, 0.3, 2.5, 0.03); } for (let i = 0; i < 7; i++) box(g, copper, 0, 0.115, -1.05 + i * 0.35, 0.9, 0.02, 0.06, 0); },
    fan: (g) => { ring(g, brass, 0, 0, 0, 0.72, 0.07); cyl(g, iron, 0, -0.08, 0, 0.18, 0.26); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283, b = box(g, copper, Math.cos(a) * 0.37, 0, Math.sin(a) * 0.37, 0.56, 0.03, 0.26, 0.01); b.rotation.set(0.5, -a, 0); } },
  };
  const orient = (p) => { const a = axes(p); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(...a.w), V(...a.n), V(...a.u))); };
  const Q180 = new T.Quaternion();
  function stand(p, i = 0) { // the part, on a leg down to whatever is under it
    const o = { p, group: new T.Group(), kick: -9 }; const m = props.mk(shapes[p.k]); m.position.set(p.x, p.y, p.z); m.quaternion.copy(orient(p)); m.traverse((q) => { if (q.isMesh) q.castShadow = true; }); o.mesh = m; o.group.add(m);
    const g = ph.ground(p.x, p.y - 0.2, p.z), h = p.y - 0.12 - g; if (h > 0.2) o.group.add(props.mk((k) => { cyl(k, iron, p.x, g + h / 2, p.z, 0.055, h); for (let j = 0; j < 3; j++) { const a = j * 2.09 + i; box(k, oak, p.x + Math.cos(a) * 0.32, g + 0.05, p.z + Math.sin(a) * 0.32, 0.62, 0.08, 0.11).rotation.y = -a; } cyl(k, brass, p.x, g + 0.1, p.z, 0.12, 0.12); cyl(k, brass, p.x, p.y - 0.16, p.z, 0.1, 0.14); }));
    c.scene.add(o.group);
    const s = SIZE[p.k], r = orient(p); o.col = ph.world.createCollider(ph.R.ColliderDesc.cuboid(s[2], Math.max(0.07, s[1]), s[0]).setTranslation(p.x, p.y, p.z).setRotation({ x: r.x, y: r.y, z: r.z, w: r.w }).setFriction(0.5).setRestitution(p.k === 'spring' ? 1.0 : 0.3).setCollisionGroups(ph.grp(MACHINE, 0xffff)));
    ph.owner.set(o.col.handle, { kind: 'solid', name: 'machine', part: o, works: 'machine', bouncy: p.k === 'spring' });
    return o;
  }
  const remove = (o) => { c.scene.remove(o.group); ph.owner.delete(o.col.handle); ph.world.removeCollider(o.col, true); me.parts = me.parts.filter((q) => q !== o); };
  me.stand = stand;

  // ---- the board: every throw he has had to deal with
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384; const bx = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const board = new T.Group(); board.add(props.mk((g) => { box(g, oak, 0, 0, -0.05, 3.5, 2.7, 0.12, 0.03); for (const s of [-1, 1]) box(g, brass, s * 1.6, 1.2, 0.03, 0.12, 0.12, 0.04); })); const face = new T.Mesh(new T.PlaneGeometry(3.24, 2.43), new T.MeshStandardMaterial({ map: tex, roughness: 1 })); face.position.z = 0.02; board.add(face); board.position.set(-8.3, 1.9, -4.72); board.visible = false; c.scene.add(board);
  me.board = board;
  me.draw = (note) => { bx.fillStyle = '#efdfbd'; bx.fillRect(0, 0, 512, 384); bx.fillStyle = '#33221a'; bx.font = '700 40px Georgia,serif'; bx.fillText('SPRING, CATCHING OF', 26, 54); bx.font = 'italic 27px Georgia,serif'; bx.fillText(note ?? (me.rev ? `revision ${me.rev}` : 'not yet'), 28, 92); bx.strokeStyle = '#33221a55'; bx.lineWidth = 2; bx.beginPath(); bx.moveTo(26, 106); bx.lineTo(486, 106); bx.stroke(); me.cases.slice(-12).forEach((q, i) => { const x = 62 + (i % 6) * 78, y = 168 + Math.floor(i / 6) * 118; bx.fillStyle = q.s === 'ok' ? '#3c7f55' : q.s === 'open' ? '#b98a3a' : '#b2402a'; bx.beginPath(); bx.arc(x, y, 30, 0, 7); bx.fill(); bx.fillStyle = '#fff7e4'; bx.font = '700 32px Georgia,serif'; bx.textAlign = 'center'; bx.fillText(q.s === 'ok' ? '✓' : q.s === 'open' ? '?' : '✗', x, y + 12); bx.fillStyle = '#33221a'; bx.font = '20px Georgia,serif'; bx.fillText(`no. ${me.cases.indexOf(q) + 1}`, x, y + 56); bx.textAlign = 'left'; }); tex.needsUpdate = true; };

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, rev: me.rev, cases: me.cases, parts: me.parts.map((o) => o.p) })); } catch {} };
  me.forget = () => { try { localStorage.removeItem(KEY); } catch {} [...me.parts].forEach(remove); me.cases = []; me.rev = 0; me.fetched = 0; board.visible = false; };
  me.load = () => { try { const d = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (d?.v !== 1 || !Array.isArray(d.parts) || !Array.isArray(d.cases)) return false; const good = (p) => ['x', 'y', 'z', 'yaw', 'pitch', 'p'].every((k) => Number.isFinite(p[k])) && SIZE[p.k]; if (!d.parts.every(good) || !d.cases.every((q) => ['x', 'y', 'z', 'vx', 'vy', 'vz'].every((k) => Number.isFinite(q[k])))) return false; me.cases = d.cases.slice(0, 12); me.rev = d.rev | 0; me.parts = d.parts.slice(0, 9).map(stand); if (me.rev) { board.visible = true; me.draw(); } return me.rev > 0; } catch { return false; } };

  // ---- a throw: the spring leaves the room's physics and flies by the code he designs with
  const world = () => solids, live = () => build(me.parts.map((o) => o.p));
  const sp0 = () => { const b = spring.body, t = b.translation(), v = b.linvel(); return { x: t.x, y: t.y, z: t.z, vx: v.x, vy: v.y, vz: v.z }; };
  function launch(q, who) { const list = live(); spring.body.setBodyType(ph.R.RigidBodyType.KinematicPositionBased, true); me.flight = { f: new Flight(world(), list, q), list, q, who, spin: 0, trail: [] }; }
  me.launch = launch;
  const end = () => { const k = me.flight; me.flight = null; const f = k.f, b = spring.body; b.setBodyType(ph.R.RigidBodyType.Dynamic, true); if (!f.ok) { const g = E.nav.openAt(V(f.x, Math.max(f.y, FB + 0.3), f.z)); if (Math.hypot(g.x - f.x, g.z - f.z) > 1.2 || f.y < g.y) { f.x = g.x; f.z = g.z; f.y = g.y + 0.5; } } b.setTranslation({ x: f.x, y: f.y, z: f.z }, true); /* (his flight knows the walls by a rougher map than the room's: it must end where a paw can reach) */ b.setLinvel({ x: f.ok ? 0 : f.vx * 0.5, y: 0, z: f.ok ? 0 : f.vz * 0.5 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); return k; };
  E.on('threw', ({ prop, speed, v, at }) => {
    if (prop !== spring) return; spring.touched = E.time; if (speed < 3.2) return; const s = Math.min(1, 25 / speed); const z = at.x < 29 && at.y < 10; if (!z) { me.away = true; return; } launch({ ...at, vx: v.x * s, vy: v.y * s, vz: v.z * s }, 'you'); if (P.mode === 'self' && !M.asleep) { me.eyes = V(at.x, at.y, at.z); P.lookAt = me.eyes; snd()?.speak('oh', 0.8, P.pos()); } });
  E.on('hold', (g) => { if (g.prop === spring && me.flight) { const f = me.flight.f; me.flight = null; spring.body.setBodyType(ph.R.RigidBodyType.Dynamic, true); spring.body.setLinvel({ x: f.vx, y: f.vy, z: f.vz }, true); } if (g.prop?.part) return; });
  const step0 = E.after; E.after = (h) => { step0?.(h); const k = me.flight; if (!k) return; const f = k.f; f.step(); k.spin += h * 9; spring.body.setNextKinematicTranslation({ x: f.x, y: f.y, z: f.z }); me.eyes?.set(f.x, f.y, f.z); const r = Math.sin(k.spin / 2), w = Math.cos(k.spin / 2); spring.body.setNextKinematicRotation({ x: r * 0.7, y: 0, z: r * 0.7, w }); if (f.hit) { const o = me.parts.find((q) => q.p === f.hit.p); if (o) { o.kick = E.time; snd()?.play(o.p.k === 'spring' ? 'spring' : o.p.k === 'fan' ? 'whoosh' : 'wood', 0.8, V(f.x, f.y, f.z)); } f.hit = null; } if (f.knock) { if (!f.knock.s.p) snd()?.play('spring', Math.min(0.8, f.knock.v / 14), V(f.x, f.y, f.z)); f.knock = null; } if (f.done) { const e = end(); if (P.lookAt === me.eyes) P.lookAt = null; me.eyes = null; finished(e); } };
  function finished(k) {
    const ok = k.f.ok, at = V(k.f.x, k.f.y, k.f.z); if (ok) { snd()?.play('tin', 0.9, at); snd()?.play('ding', 0.6, at, 0.08); }
    if (k.who === 'patch') { me.result = ok; return; }
    say('sprung', { ok, at });
    if (ok) { me.caught++; if (me.rev) M.ask('smug', {}, P.mode === 'self' && !['invent', 'coffee'].includes(M.cur?.name)); me.want = 'return'; return; }
    me.last = { ...k.q, s: '', end: [at.x, at.y, at.z] };
    if (me.state !== 'idle') { me.more = me.last; return; }
    if (me.rev || me.fetched >= 2) { me.cases.push(me.last); if (me.cases.length > 12) me.cases.shift(); if (me.rev) me.draw('hm.'); me.want = 'invent'; } else me.want = 'fetch';
  }

  // ---- stealing a part
  me.pick = (near) => { let best = null, bd = 1; for (const o of me.parts) { const d = near(V(o.p.x, o.p.y, o.p.z), 0.95); if (d !== false && d < bd) { bd = d; best = o; } } return best; };
  me.steal = (o) => {
    const s = SIZE[o.p.k], q = orient(o.p); o.group.remove(o.mesh); remove(o);
    const m = new T.Group(); o.mesh.position.set(0, 0, 0); o.mesh.quaternion.identity(); m.add(o.mesh);
    const pr = props.add({ id: 'part' + (me.stolen = (me.stolen ?? 0) + 1), kind: 'part', at: [o.p.x, o.p.y + 0.1, o.p.z], mesh: m, shapes: [{ box: [s[2], Math.max(0.09, s[1]), s[0]], mass: 0.7 }], r: 0.7, sound: 'wood' }); pr.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true); pr.touched = E.time; pr.seen = 1e9; pr.gone = E.time;
    snd()?.play('snap', 0.8, V(o.p.x, o.p.y, o.p.z)); snd()?.play('spring', 0.4, V(o.p.x, o.p.y, o.p.z)); check(); me.draw('somebody has been here'); say('stolen', o);
    if (me.state === 'idle') { me.want = me.cases.some((k) => !k.s) ? 'robbed' : 'puzzled'; }
    return pr;
  };
  const check = () => { const m = live(); for (const k of me.cases) if (k.s !== 'open') k.s = new Flight(world(), m, k).run().ok ? 'ok' : ''; };
  me.check = check;

  // ---- thinking, a little each frame, while he does something else with his paws
  const sketch = new T.Group(); c.scene.add(sketch); const pen = new T.LineBasicMaterial({ color: 0xffe9b8, transparent: true, opacity: 0.85, depthTest: false }), chalk = new T.LineDashedMaterial({ color: 0xffd9a0, dashSize: 0.28, gapSize: 0.2, transparent: true, opacity: 0.6 });
  const edge = {}; for (const k in SIZE) edge[k] = new T.EdgesGeometry(new T.BoxGeometry(SIZE[k][2] * 2, Math.max(0.12, SIZE[k][1] * 2), SIZE[k][0] * 2));
  const wipe = () => { for (const o of [...sketch.children]) { if (o.userData.own) o.geometry.dispose(); sketch.remove(o); } };
  const lineOf = (tr, mat = chalk) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(tr, 3)); const l = new T.Line(g, mat); l.computeLineDistances?.(); l.userData.own = true; return l; };
  const begin = () => { const must = me.cases.filter((k) => k.s !== 'open'); me.think = new Search(solids, must, me.parts.map((o) => ({ ...o.p })), (E.time * 1000) | 0, legal); me.shown = 0; };
  E.extra.push((dt) => {
    const S = me.think;
    if (S) {
      S.work(E.manual ? 3 : 7); me.shown -= dt;
      if (me.shown < 0 && me.pencil) { me.shown = S.best.ok ? 0.5 : 0.17; wipe(); const m = S.best.ok ? S.best : Math.random() < 0.6 ? S.last ?? S.best : S.best; for (const p of m.P) { const l = new T.LineSegments(edge[p.k], pen); l.position.set(p.x, p.y, p.z); l.quaternion.copy(orient(p)); sketch.add(l); } const k = S.c[m.fail?.[0] ?? S.c.length - 1], tr = []; new Flight(solids, build(m.P), k).run(tr); sketch.add(lineOf(tr)); snd()?.play('tok', 0.09, P.feet); }
    }
    for (const o of me.parts) { if (o.p.k === 'fan') o.mesh.rotateY(dt * 9); const k = E.time - o.kick, a = axes(o.p); if (k < 0.5) { const d = Math.sin(k * 30) * Math.exp(-k * 9) * (o.p.k === 'spring' ? 0.42 : 0.1); o.mesh.position.set(o.p.x + a.n[0] * d, o.p.y + a.n[1] * d, o.p.z + a.n[2] * d); } }
    // dots along every old throw, when he checks them all
    if (me.proof) { me.proof.t += dt; let left = 0; for (const q of me.proof.list) { const i = Math.floor((me.proof.t - q.d) * 30 * 2.1) * 3; if (i < 0) { left++; continue; } if (i + 2 < q.tr.length) { q.dot.position.set(q.tr[i], q.tr[i + 1], q.tr[i + 2]); q.dot.visible = true; left++; } else if (!q.fin) { q.fin = true; q.k.s = q.ok ? 'ok' : q.k.s; me.draw(); if (q.ok) snd()?.play('ding', 0.35, TINP); q.dot.visible = false; } } if (!left) { for (const q of me.proof.list) sketch.remove(q.dot); wipe(); me.proof = null; } }
    // errands: what the spring's whereabouts ask of him, when he is free to go
    if (me.want && P.mode === 'self' && !me.flight && M.cur?.name !== 'invent' && M.cur?.name !== 'coffee' && M.cur?.name !== 'call' && M.cur?.name !== 'recover' && !E.carry.holding) { const w = me.want; me.want = null; if (w === 'fetch' || w === 'return') M.ask('fetch', { why: w }, true, 'spring'); else M.ask('invent', { why: w }, true, 'spring'); }
  });
  const TINP = V(TIN.x, TIN.y, TIN.z), dotGeo = new T.SphereGeometry(0.16, 10, 8), dotMat = new T.MeshBasicMaterial({ color: 0xffe2a0 });

  // ---- what he does about it
  const { wait, face: turn, run, hop, jet, go, at, sit, eyeYaw, to } = M, A = M.acts;
  const springAt = () => V(...Object.values(spring.body.translation()));
  const HOME = spring.home.p.clone();
  function* bringBack() { P.clutchTo({ prop: spring, point: P.pos(), name: 'spring' }, 1); yield* go('bed'); P.act = at('Concentrating', { lean: 0.45, paws: [[-0.2, 1.1, 0.9], [0.4, 1.0, 1.0]] }); yield* wait(0.45); M.dropAt(spring, HOME); spring.touched = 0; snd()?.play('spring', 0.4, HOME); yield* wait(0.5, at('Satisfied', {})); }
  function* reachIt() { for (let n = 0; n < 3; n++) { const p = springAt(); if (p.y > F + 1.6 || p.x < -13 || P.feet.distanceTo(p) > 17) { yield* jet(p.clone().add(V(0.4, 0.1, 0.5)), { quick: true }); } else yield* run(yield* to(E.nav.openAt(p)), n ? 9 : 6.5); if (P.feet.distanceTo(springAt()) < 3.2) break; } yield* turn(springAt(), 0.15); }
  A.fetch = { *run(m, a) {
    me.fetched++; P.lookAt = springAt(); P.act = at(me.fetched > 1 ? 'Annoyed' : 'Curious', {}); yield* wait(me.fetched > 1 ? 0.8 : 0.5); P.lookAt = null; if (spring.carried) return;
    yield* reachIt(); if (E.carry.holding?.prop === spring) return; P.act = at('Curious', { lean: 0.8, crouch: 0.7, pitch: 0.5, paws: [[-0.3, 0.5, 0.7], [0.3, 0.4, 0.9]] }); yield* wait(0.4);
    P.clutchTo({ prop: spring, point: P.pos(), name: 'spring' }, 1); P.lookAt = c.cam.position; yield* turn(eyeYaw(), 0.25);
    if (a.why === 'fetch') { P.act = me.fetched > 1 ? at('Annoyed', { paws: [[0.26, 1.42, 0.62], [0.35, 1.5, 0.7]] }) : at('Suspicious', { paws: [[-0.4, 1.0, 0.5], [0.4, 1.7, 0.7]] }); snd()?.speak(me.fetched > 1 ? 'grumble' : 'huh', 0.8, P.feet); yield* wait(me.fetched > 1 ? 1.6 : 0.9); }
    P.lookAt = null; yield* bringBack();
  } };
  A.smug = { once: true, *run() { P.act = at('Rest', {}); P.lookAt = TINP; yield* wait(0.6); P.lookAt = c.cam.position; yield* turn(eyeYaw(), 0.2); P.act = at('Satisfied', { paws: [[0.26, 1.42, 0.62], [-0.24, 1.34, 0.7]] }); snd()?.speak('proud', 0.8, P.feet); yield* wait(1.7); P.lookAt = null; } };
  // a tape, pulled between two places
  const tape = new T.Mesh(new T.BoxGeometry(0.09, 0.012, 1), new T.MeshBasicMaterial({ color: 0xe9b53c })); tape.visible = false; c.scene.add(tape);
  const stretch = (a, b) => { tape.visible = true; tape.position.copy(a).lerp(b, 0.5); tape.scale.z = Math.max(0.05, a.distanceTo(b)); tape.lookAt(b); };
  function* measure(k) {
    const a = V(k.x, k.y, k.z), b = k.end ? V(...k.end) : TINP, tr = []; new Flight(solids, live(), k).run(tr); wipe(); sketch.add(lineOf(tr));
    M.tool('tape'); const g = E.nav.openAt(a); yield* run(yield* to(g), 7.5); yield* turn(b, 0.2); P.lookAt = a; P.act = at('Concentrating', { paws: [[-0.5, 1.0, 0.4], [0.35, 2.2, 0.7]] }); const pin = V(a.x, Math.min(a.y, g.y + 2.2), a.z); snd()?.play('tok', 0.6, pin); yield* wait(0.55);
    P.lookAt = null; const e = E.nav.openAt(b.clone().lerp(TINP, 0.35)); const legs = yield* to(e); const pull = (function* () { yield* run(legs, 6.5); })(); snd()?.play('zip', 0.8, P.feet); let n = pull.next(0); while (!n.done) { const dt = yield; n = pull.next(dt); stretch(pin, P.paws[1].p); }
    yield* turn(TINP, 0.2); P.act = at('Curious', { lean: 0.35, pitch: 0.35, paws: [[-0.3, 1.2, 0.8], [0.3, 1.25, 0.85]] }); yield* (function* () { let t = 0; while (t < 0.9) { t += yield; stretch(pin, P.paws[1].p); } })(); snd()?.play('snap', 0.8, P.feet); let t = 0; const far = pin.clone(); while (t < 0.16) { t += yield; stretch(far.clone().lerp(P.paws[1].p, t / 0.16), P.paws[1].p); } tape.visible = false; P.act = at('Confused', {}); yield* wait(0.25); M.tool(null);
  }
  const crates = () => E.nav.openAt(V(6.2, F, 4.4));
  A.invent = { *run(m, a) {
    me.state = 'busy'; me.want = null; me.more = null; wipe(); if (spring.carried && P.taken?.prop === spring) P.taken = null;
    if (a.why === 'robbed' || a.why === 'puzzled') { const q = me.parts.at(-1)?.p; P.lookAt = c.cam.position; yield* turn(eyeYaw(), 0.15); P.act = at('Panic', { paws: [[-0.9, 1.6, 0.4], [0.9, 1.6, 0.4]] }); snd()?.speak('oh', 0.9, P.feet); yield* wait(0.9); P.act = at('Annoyed', { paws: [[0.26, 1.42, 0.62], [-0.24, 1.34, 0.7]] }); snd()?.speak('grumble', 0.8, P.feet); yield* wait(1.2); P.lookAt = null; if (a.why === 'puzzled') { check(); me.draw('it still works. Hm.'); P.act = at('Confused', {}); yield* wait(1.4); me.state = 'idle'; return; } }
    else { P.lookAt = springAt(); P.act = at('Annoyed', { paws: [[0.26, 1.42, 0.62], [-0.24, 1.34, 0.7]] }); yield* wait(0.9); P.lookAt = c.cam.position; yield* turn(eyeYaw(), 0.2); yield* wait(1.0); if (!me.rev) { P.act = at('Curious', { paws: [[-0.4, 1.0, 0.6], [0.35, 1.85, 0.72]] }); snd()?.speak('hm', 0.8, P.feet); yield* wait(1.1); } P.lookAt = null; }
    begin(); me.pencil = false; const k = me.cases.at(-1); if (a.why !== 'robbed' && k) yield* measure(k);
    // he works it out on paper, in the air, where you can see it
    if (!spring.carried && springAt().distanceTo(V(5.4, F, 6.2)) > 5) { yield* reachIt(); if (E.carry.holding?.prop !== spring) P.clutchTo({ prop: spring, point: P.pos(), name: 'spring' }, 1); } // (the thing itself beside him while he draws)
    yield* run(yield* to(E.nav.openAt(V(5.4, F, 6.2))), 6.5); if (P.taken?.prop === spring) { M.dropAt(spring, V(6.9, F + 0.5, 6.2)); snd()?.play('spring', 0.3, P.feet); } yield* turn(V(8, 2, 14), 0.2); M.tool('clip', 0); me.pencil = true; let t = 0; const least = me.rev ? 2.6 : 4.2;
    P.act = (g) => ({ face: g % 3.1 < 2 ? 'Concentrating' : 'Curious', pose: { pitch: g % 3.1 < 2 ? 0.45 : -0.25, turn: 0.25 * Math.sin(g * 0.9), paws: [[-0.28, 1.35, 0.75], [0.05 + 0.08 * Math.sin(g * 11), 1.45 + 0.04 * Math.sin(g * 17), 0.86]] } });
    while (t < least || (!me.think.best.ok && t < 17)) t += yield;
    const S = me.think; me.think = null; me.tries += S.tried; me.pencil = false; M.tool(null);
    if (!S.best.ok) { wipe(); const q = me.cases.at(-1); if (q) q.s = 'open'; board.visible = true; me.draw('one of these is unreasonable'); P.lookAt = c.cam.position; P.act = at('Resigned', { paws: [[-0.9, 1.35, 0.45], [0.9, 1.35, 0.45]] }); snd()?.speak('hm', 0.8, P.feet); yield* wait(1.6); P.lookAt = null; yield* fetchHome(); me.state = 'idle'; return; }
    P.act = at('Delighted', { paws: [[-0.5, 1.2, 0.5], [0.5, 2.35, 0.5]] }); snd()?.speak('proud', 1, P.feet); yield* wait(0.9);
    // take down what the new design does not use; carry over and bolt up what it adds
    const same = (x, y) => x.k === y.k && Math.hypot(x.x - y.x, x.y - y.y, x.z - y.z) < 0.02 && Math.abs(x.yaw - y.yaw) < 0.02 && Math.abs(x.pitch - y.pitch) < 0.02, plan = S.best.P;
    for (const o of [...me.parts]) if (!plan.some((p) => same(p, o.p))) { yield* approach(o.p); snd()?.play('snap', 0.6, P.feet); remove(o); yield* wait(0.3); }
    const add = plan.filter((p) => !me.parts.some((o) => same(p, o.p))).sort((x, y) => Math.hypot(x.x - 6, x.z - 4) - Math.hypot(y.x - 6, y.z - 4)); let i = 0;
    for (const p of add) {
      P.jet = false; yield* run(yield* to(crates()), 8); yield* turn(V(5.4, F, 2.4), 0.12); P.act = at('Curious', { lean: 0.9, crouch: 0.5, pitch: 0.5, paws: [[-0.3, 0.8, 0.9], [0.3, 0.7, 1.0]] }); snd()?.play('tin', 0.35, P.feet); yield* wait(0.35);
      const ghost = props.mk(shapes[p.k]); ghost.scale.setScalar(0.62); c.scene.add(ghost); M.carryMesh = ghost; M.ghost = ghost;
      yield* approach(p); c.scene.remove(ghost); M.carryMesh = null; M.ghost = null;
      const o = stand(p, i++); me.parts.push(o); snd()?.play('wood', 0.7, V(p.x, p.y, p.z)); M.tool('hammer'); const up = P.jet;
      P.act = (g) => ({ face: 'Concentrating', pose: { lean: 0.3, paws: [[0.1, 1.2, 0.9], [0.4, 1.4 + 0.6 * Math.max(0, Math.sin(g * 13)), 0.85]], ...(up ? { feet: [[-0.26, 0.02, -0.3], [0.26, 0.12, -0.2]] } : {}) } });
      for (let h = 0; h < 3; h++) { yield* wait(0.24); o.kick = E.time - 0.05; snd()?.play('hammer', 0.6, V(p.x, p.y, p.z)); spark(V(p.x, p.y, p.z)); } M.tool(null); yield* wait(0.12);
    }
    if (P.jet) { yield* settle(); }
    me.rev++; wipe(); board.visible = true; check(); for (const q of me.cases) if (q.s !== 'open') q.s = ''; me.draw(); save();
    // then he tries it: your throw first, with his own paw, and after it every other one
    const mine = me.cases.filter((q) => q.s !== 'open').at(-1); if (mine) { yield* fetchToPaw(); const g = E.nav.openAt(V(mine.x, mine.y, mine.z)); yield* run(yield* to(g), 7); yield* turn(V(mine.x + mine.vx, 0, mine.z + mine.vz), 0.15); P.lookAt = TINP; P.act = at('Concentrating', { paws: [[-0.5, 1.2, 0.5], [0.7, 1.9, -0.5]] }); yield* wait(0.55); P.act = at('Curious', { paws: [[-0.5, 1.0, 0.3], [0.4, 2.3, 0.95]] }); if (P.taken?.prop === spring) { P.taken = null; spring.carried = false; spring.body.setEnabled(true); } me.result = undefined; launch(mine, 'patch'); snd()?.play('whoosh', 0.5, P.feet); let w = 0; while (me.result === undefined && w < 7) { w += yield; if (me.flight) P.lookAt = V(me.flight.f.x, me.flight.f.y, me.flight.f.z); }
      if (me.result) { mine.s = 'ok'; me.draw(); } }
    const rest = me.cases.filter((q) => q.s !== 'open' && q !== mine); if (rest.length) { me.proof = { t: 0, list: rest.map((q, j) => { const tr = [], f = new Flight(solids, live(), q).run(tr); const dot = new T.Mesh(dotGeo, dotMat); dot.visible = false; sketch.add(dot); return { k: q, tr, ok: f.ok, dot, d: j * 0.25 }; }) }; P.act = at('Curious', {}); P.lookAt = TINP; let w = 0; while (me.proof && w < 6) w += yield; }
    check(); me.draw(); save(); say('revision', me.rev); yield* turn(eyeYaw(), 0.2); P.lookAt = c.cam.position;
    if (me.cases.every((q) => q.s)) { P.act = at('Delighted', { paws: [[-0.8, 2.1, 0.5], [0.8, 2.1, 0.5]] }); snd()?.speak('proud', 1, P.feet); yield* wait(1.0); P.act = at('Satisfied', { paws: [[0.26, 1.42, 0.62], [-0.24, 1.34, 0.7]] }); yield* wait(1.6); } else { P.act = at('Confused', {}); snd()?.speak('huh', 0.8, P.feet); yield* wait(1.5); }
    P.lookAt = null; me.state = 'idle'; if (me.more) { const q = me.more; me.more = null; me.cases.push(q); me.want = 'invent'; }
  }, leave() { me.pencil = false; me.think = null; me.proof = null; tape.visible = false; wipe(); if (M.ghost) { c.scene.remove(M.ghost); M.ghost = null; } if (me.state !== 'idle') { me.state = 'idle'; check(); if (me.cases.some((q) => !q.s) && !me.flight) setTimeout(() => { if (me.state === 'idle' && !me.want && me.cases.some((q) => !q.s)) me.want = 'robbedless'; }, 2500); } } };
  function* fetchToPaw() { if (P.taken?.prop === spring || spring.carried) return; yield* reachIt(); if (E.carry.holding?.prop === spring) { let w = 0; P.lookAt = c.cam.position; P.act = at('Annoyed', { paws: [[-0.4, 1.0, 0.5], [0.4, 1.5, 1.0]] }); while (E.carry.holding?.prop === spring && w < 12) w += yield; yield* reachIt(); } P.clutchTo({ prop: spring, point: P.pos(), name: 'spring' }, 1); yield* wait(0.2); }
  function* fetchHome() { yield* fetchToPaw(); yield* bringBack(); }
  /** Beside a part's place: on the floor if his arms are long enough, else on the jet. */
  function* approach(p) { const g = E.nav.openAt(V(p.x, F, p.z)), high = p.y - g.y > 2.6 || Math.hypot(g.x - p.x, g.z - p.z) > 2.4; if (!high) { if (P.jet) yield* settle(); yield* run(yield* to(g), 8, true); yield* turn(V(p.x, 0, p.z), 0.12); return; }
    const a = axes(p), stand0 = V(p.x - a.u[0] * 1.5, p.y - 1.3, p.z - a.u[2] * 1.5 + 0.2), from = P.feet.clone(); P.jet = true; const mid = from.clone().lerp(stand0, 0.5); mid.y = Math.max(from.y, stand0.y) + 1.3; const cu = new T.CatmullRomCurve3([from, mid, stand0]), d = 0.5 + from.distanceTo(stand0) / 11; P.act = () => ({ face: 'Concentrating', pose: { lean: 0.3, paws: [[-0.24, 1.42, 0.82], [0.24, 1.42, 0.82]], feet: [[-0.26, 0.02, -0.4], [0.26, 0.14, -0.2]] } }); let t = 0; while (t < d) { const dt = yield; t += dt; cu.getPoint(ease(t / d), P.feet); P.thrust = 0.8; P.yaw += Math.atan2(Math.sin(Math.atan2(p.x - P.feet.x, p.z - P.feet.z) - P.yaw), Math.cos(Math.atan2(p.x - P.feet.x, p.z - P.feet.z) - P.yaw)) * Math.min(1, dt * 7); } P.thrust = 0.45; M.on = null; }
  function* settle() { const g = E.nav.openAt(P.feet), from = P.feet.clone(); let t = 0; const d = 0.35 + (from.y - g.y) / 9; while (t < d) { t += yield; P.feet.lerpVectors(from, g, ease(t / d)); P.thrust = 0.5; } P.jet = false; P.thrust = 0; P.feet.copy(g); snd()?.play('soft', 0.4, g); }
  // sparks
  const sparks = [], sg = new T.BoxGeometry(0.05, 0.05, 0.05), sm = new T.MeshBasicMaterial({ color: 0xffc060 }); const spark = (p) => { for (let i = 0; i < 6; i++) { const m = new T.Mesh(sg, sm); m.position.copy(p); c.scene.add(m); sparks.push({ m, v: V(rnd(-3, 3), rnd(1, 5), rnd(-3, 3)), t: 0 }); } }; me.spark = spark;
  E.extra.push((dt) => { for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.t += dt; s.v.y -= 14 * dt; s.m.position.addScaledVector(s.v, dt); s.m.scale.setScalar(Math.max(0.01, 1 - s.t * 2)); if (s.t > 0.5) { c.scene.remove(s.m); sparks.splice(i, 1); } } });
  return me;
}
