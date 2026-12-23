// @ts-nocheck
// What he does with himself. Places offer activities; each is a small story told in steps, keeps its own bookmark, and
// can be stopped at any step. Nothing here knows about any pair of things ("asleep and the phone rings"): an activity
// says how it is left, whoever is leaving it.
import * as T from 'three';
import { navigation } from './nav.ts';
import { zoneOf } from './hand.ts';
import { W } from './works.ts';
import { F, FB, LOFT, HEARTH, ROCK_Z } from './cabin.ts';
import { box, cyl, ring, ball, brass, copper, iron, oak, maple, nickel, gold, wine, ink, helix } from '../works/metal.ts';
import { ease } from './patch.ts';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (r, dt) => 1 - Math.exp(-r * dt);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];

export function mind(E) {
  const { patch: P, props, ph, you, say, c } = E, snd = () => E.sound;
  const nav = navigation(ph);
  E.nav = nav;
  const MARK = [V(-21.1, LOFT, 30.8), V(1.3, F, 3.5), V(18.8, F, 15.4), V(39.7, FB, 16.6)];
  const M = { mark: MARK, cur: null, on: 'bed', queue: [], left: null, t: 0, calm: 0, needs: { work: 0.75, warm: 0.25, tired: 0.12, music: 0.3, out: 0.25, sip: 0.2, company: 0.15, hoard: 0.1 }, mem: { work: { stage: 0, t: 0, times: 0 }, piano: { i: 0, owed: false }, hoard: [], naps: 0, blanket: false, towers: 0 }, did: [], log: [] };
  E.mind = M; M.nav = nav;

  // ---- small tools he takes from nowhere in particular
  const TOOL = {
    driver: (g) => { cyl(g, wine, 0, 0.12, 0, 0.07, 0.26); cyl(g, brass, 0, 0, 0, 0.075, 0.03); cyl(g, iron, 0, -0.16, 0, 0.02, 0.3); },
    hammer: (g) => { cyl(g, oak, 0, 0, 0, 0.04, 0.72); cyl(g, iron, 0, 0.36, 0.02, 0.1, 0.34).rotation.x = Math.PI / 2; },
    tape: (g) => { cyl(g, brass, 0, 0, 0, 0.17, 0.12).rotation.x = Math.PI / 2; cyl(g, wine, 0, 0, 0.02, 0.12, 0.13).rotation.x = Math.PI / 2; },
    clip: (g) => { box(g, maple, 0, 0, 0, 0.52, 0.66, 0.04, 0.01); box(g, '#f3e6c8', 0, -0.03, 0.03, 0.44, 0.54, 0.01); box(g, iron, 0, 0.31, 0.03, 0.2, 0.08, 0.05); for (let i = 0; i < 4; i++) box(g, ink, -0.03, 0.12 - i * 0.1, 0.037, 0.3 - (i % 2) * 0.09, 0.014, 0.004, 0); },
    cup: (g) => { cyl(g, '#e9dfc8', 0, 0, 0, 0.2, 0.36); cyl(g, '#4a3527', 0, 0.165, 0, 0.17, 0.05); ring(g, '#e9dfc8', 0.23, 0, 0, 0.1, 0.03).rotation.x = 0; },
    nut: (g) => { cyl(g, brass, 0, 0, 0, 0.12, 0.08).rotation.x = 1.1; cyl(g, ink, 0, 0.004, 0, 0.055, 0.085).rotation.x = 1.1; },
    phone: (g) => { box(g, ink, 0, 0, 0, 0.2, 0.44, 0.06, 0.02); box(g, '#7fd0c0', 0, 0.02, 0.032, 0.16, 0.34, 0.006, 0); cyl(g, brass, 0.05, 0.15, -0.034, 0.028, 0.012).rotation.x = Math.PI / 2; box(g, wine, 0, -0.06, -0.032, 0.09, 0.09, 0.006, 0.02); },
  };
  const tools = {};
  const tool = (name, paw = 1) => { if (E.toolOn) E.toolOn.mesh.visible = false; E.toolOn = null; if (!name) return; const m = (tools[name] ??= (() => { const g = props.mk(TOOL[name]); c.scene.add(g); return g; })()); m.visible = true; E.toolOn = { mesh: m, paw, name, turn: V() }; };
  M.tool = tool;

  // ---- poses
  const sit = (o = {}) => ({ crouch: 1.35, lean: -0.02, paws: [[-0.35, 0.62, 0.5], [0.35, 0.62, 0.5]], feet: [[-0.35, 0.12, 0.75], [0.35, 0.12, 0.75]], ...o });
  const ROUND = [[-0.62, 0.42, -0.55], [-0.98, 0.26, 0.12], [-0.72, 0.22, 0.86], [-0.08, 0.22, 1.2]];
  const curl = { pace: 1, step: 0.1, crouch: 2.1, lean: 1.22, pitch: 1.0, roll: 0.34, blink: 1, paws: [[-0.34, 0.1, 1], [0.34, 0.1, 1]] };
  const at = (face, pose, o = {}) => () => ({ face, pose: typeof pose === 'function' ? pose() : pose, ...o });

  // ---- steps
  function* wait(s, act) { if (act) P.act = act; let t = 0; while (t < s) t += yield; }
  function* face(target, secs = 0.3) { const y = typeof target === 'number' ? target : Math.atan2(target.x - P.feet.x, target.z - P.feet.z); let t = 0; const from = P.yaw, d = wrap(y - from); while (t < secs) { t += yield; P.yaw = from + d * ease(t / secs); } }
  const eyeYaw = () => Math.atan2(c.cam.position.x - P.feet.x, c.cam.position.z - P.feet.z);
  function* run(pts, speed = 6.6, up = false) {
    const load = P.taken || up;
    P.act = (a, dt) => ({ face: load ? 'Concentrating' : speed > 8 ? 'Delighted' : 'At work', pose: load ? { paws: [[-0.24, 1.42, 0.82], [0.24, 1.42, 0.82]], lean: 0.1, feet: [[-0.26, 0.12 + Math.max(0, 0.2 * Math.sin(P.step * 6.28)), 0.36 * Math.cos(P.step * 6.28)], [0.26, 0.12 + Math.max(0, -0.2 * Math.sin(P.step * 6.28)), -0.36 * Math.cos(P.step * 6.28)]] } : {} });
    const top = load ? Math.min(speed, 4.6) : speed; let v = 0, stepAt = 0;
    for (let i = 0; i < pts.length; i++) {
      const last = i === pts.length - 1;
      for (;;) {
        const dt = yield; const dx = pts[i].x - P.feet.x, dz = pts[i].z - P.feet.z, d = Math.hypot(dx, dz);
        if (d < (last ? 0.06 : 0.35)) break;
        const want = last ? Math.min(top, d * 5 + 0.8) : top; v += (want - v) * damp(7, dt);
        const s = Math.min(d, v * dt); P.feet.x += (dx / d) * s; P.feet.z += (dz / d) * s;
        const g = ph.ground(P.feet.x, P.feet.y + 1.15, P.feet.z); P.feet.y += clamp(g - P.feet.y, -14 * dt, 14 * dt);
        P.yaw += wrap(Math.atan2(dx, dz) - P.yaw) * damp(11, dt);
        P.pace += ((load ? 0 : 1) - P.pace) * damp(10, dt); P.step += s / (load ? 1.5 : 1.9); P.hopY = load ? 0 : Math.abs(Math.sin(P.step * Math.PI * 2)) * 0.09 * (v / 8);
        stepAt += s; if (stepAt > 0.8) { stepAt = 0; snd()?.play('step', 0.5, P.feet); }
      }
    }
    P.hopY = 0; let t = 0; while (t < 0.16) { const dt = yield; t += dt; P.pace += (0 - P.pace) * damp(18, dt); } P.pace = 0; P.act = at('Rest', {});
  }
  function* hop(to, h = 1.2, d = 0.5) {
    const a = P.feet.clone(), y = Math.atan2(to.x - a.x, to.z - a.z); if (Math.hypot(to.x - a.x, to.z - a.z) > 0.2) yield* face(y, 0.14);
    P.act = at('Concentrating', { crouch: 0.9, lean: 0.35, paws: [[-0.45, 0.8, 0.5], [0.45, 0.8, 0.5]] }); yield* wait(0.13); snd()?.speak(Math.random() < 0.25 ? 'hup' : '', 0.5, P.feet);
    P.act = at('Concentrating', { lean: 0.5, paws: [[-0.35, 1.7, 0.95], [0.35, 1.7, 0.95]], feet: [[-0.28, 0.0, -0.4], [0.28, 0.0, -0.45]] });
    let t = 0; while (t < d) { t += yield; const u = Math.min(1, t / d); P.feet.lerpVectors(a, to, u); P.feet.y = a.y + (to.y - a.y) * u + 4 * h * u * (1 - u); P.pitchBody = 0.3 * (1 - 2 * u) * -0.6; }
    P.feet.copy(to); P.pitchBody = 0; snd()?.play('soft', 0.4, to); P.act = at('Rest', { crouch: 0.8, lean: 0.25 }); yield* wait(0.14);
  }
  function* climb(to, d = 1.3) { const a = P.feet.clone(); P.act = (g) => ({ face: 'Concentrating', pose: { lean: 0.12, paws: [[-0.36, 1.9 + 0.3 * Math.sin(g * 11), 0.55], [0.36, 1.9 - 0.3 * Math.sin(g * 11), 0.55]], feet: [[-0.26, 0.2 - 0.2 * Math.sin(g * 11), 0.35], [0.26, 0.2 + 0.2 * Math.sin(g * 11), 0.35]] } }); yield* face(Math.PI, 0.15); let t = 0, n = 0; while (t < d) { t += yield; const u = t / d; P.feet.set(a.x, a.y + (to.y - a.y) * Math.min(1, u * 1.12), a.z); if (t > n * 0.17) { n++; snd()?.play('step', 0.6, P.feet); } } }
  function* jet(to, o = {}) {
    const pts = nav.fly(P.feet, to), curve = new T.CatmullRomCurve3(pts, false, 'centripetal', 0.5), L = curve.getLength();
    P.jet = true; P.act = at('Concentrating', { paws: [[-0.45, 2.3, 0.4], [0.45, 2.3, 0.4]] }); yield* wait(o.quick ? 0.3 : 0.62); snd()?.play('fizz', 1, P.feet);
    P.act = () => ({ face: o.face ?? 'Delighted', pose: { lean: 0.42, pitch: -0.2, paws: o.paws ?? [[-0.6, 0.9, -0.25], [0.5, 2.2, 0.7]], feet: [[-0.26, 0.02, -0.4], [0.26, 0.14, -0.2]] } });
    const top = o.speed ?? 13; let s = 0, v = 0; const q = V(), was = P.feet.clone();
    while (s < L - 0.02) { const dt = yield; const rem = L - s, want = Math.min(top, 2 + s * 3.4, 1.2 + rem * 1.7); v += (want - v) * damp(4, dt); s = Math.min(L, s + v * dt); curve.getPointAt(s / L, q); const dx = q.x - was.x, dz = q.z - was.z; if (Math.hypot(dx, dz) > 0.002) { const y = Math.atan2(dx, dz), turn = wrap(y - P.yaw); P.yaw += turn * damp(6, dt); P.tilt += (clamp(-turn * 0.9, -0.6, 0.6) - P.tilt) * damp(5, dt); } was.copy(q); P.feet.copy(q); P.feet.y += Math.sin(P.t * 9) * 0.05; P.thrust = 0.35 + 0.65 * clamp(v / 8, 0, 1); P.pitchBody = 0.35 * clamp(v / 12, 0, 1); o.each?.(dt, q, s / L); }
    P.tilt = 0; P.pitchBody = 0; P.thrust = 0; P.feet.copy(to); snd()?.play('soft', 0.6, to); P.act = at(o.face ?? 'Delighted', { crouch: 0.7, lean: 0.2 }); yield* wait(0.22); if (!o.keep) P.jet = false; M.on = null;
  }

  // ---- places
  const LADDER = W(-5.4, 0, 4.9), DESK = W(-6.4, 7.066, 0.3), BED = W(-0.5, 7.71, -0.7), seats = c.seats;
  const keysX = -24.35, keysY = LOFT + 2.42, Z0 = 30.95, Z1 = 35.45;
  const sofa = seats.sofa[0].at, sofa2 = seats.sofa[1]?.at, day = seats.daybed[0].at;
  const at3 = (a, dx = 0, dy = 0, dz = 0) => V(a[0] + dx, a[1] + dy, a[2] + dz);
  const PL = {
    bed: { at: BED, yaw: 0.12, *up() { yield* run(yield* to(LADDER)); yield* climb(DESK.clone().add(V(0, 0, 0))); yield* hop(DESK, 0.3, 0.3); yield* hop(BED, 0.8, 0.5); } },
    desk: { at: DESK, yaw: 0.3, *up() { yield* run(yield* to(LADDER)); yield* climb(DESK); yield* hop(DESK, 0.3, 0.3); } },
    tin: { at: W(5.513, 6.75, 3.71), yaw: 0.1, from: W(5.4, 0, 7.2), h: 2.2 },
    pillow: { at: W(8.47, 1.25, 4.9), yaw: 0.2, from: W(8.4, 0, 7.6), h: 0.8 },
    sofa: { at: at3(sofa, 0.3), yaw: 1.4, from: V(12.4, F, 15.2), h: 0.9 },
    hearth: { at: V(43.4, FB + 0.52, 12.1), yaw: 0.1, from: V(42.9, FB, 15), h: 0.5 },
    rug: { at: V(41.2, FB + 0.02, 16.8), yaw: Math.PI + 0.12, floor: true },
    glass: { at: V(46.5, FB, 24.4), yaw: Math.PI / 2 - 0.1, floor: true },
    window: { at: V(21.4, -0.42, -4.35), yaw: Math.PI, from: V(21.4, F, -1.6), h: 1.3 },
    little: { at: V(7.7, 2.12, -4.75), yaw: Math.PI, *up() { yield* PL.bed.up(); yield* hop(W(9.4, 9.62, -0.4), 1.4, 0.6); yield* hop(PL.little.at, 0.9, 0.45); } }, // (over the top of his own shelves)
    round: { at: V(-19.3, 14.3, 41.55), yaw: 0, from: V(-18.7, LOFT, 38.8), h: 1.6 },
    beside: { at: V(40.5, FB, 18.7), yaw: Math.PI + 0.15, floor: true },
    keys: { at: V(keysX, keysY, 33), yaw: Math.PI / 2, from: V(-22.2, LOFT, 32), h: 0.9 },
    daybed: { at: at3(day, 0, 0, 0.6), yaw: 0.6, from: V(-16.9, LOFT, 24), h: 0.8 },
    hoard: { at: V(45.0, FB + 0.52, 12.2), yaw: 0, from: V(44.6, FB, 14.7), h: 0.5 },
  };
  // a sill to sit on at each window too high for him
  for (const [k, w] of [['window', 5.2], ['round', 3.4], ['little', 2.6]]) { const q = PL[k].at, d = k === 'little' ? 0.8 : 1.3, dz = k === 'round' ? 0.25 : -0.25; ph.solid([w / 2, 0.1, d / 2], [q.x, q.y - 0.1, q.z + dz], 0, { name: 'sill', perch: k }); const m = props.mk((g) => { box(g, oak, 0, -0.1, dz, w, 0.2, d); for (const s of [-1, 1]) box(g, oak, s * (w / 2 - 0.4), -0.42, dz * 1.6, 0.2, 0.5, d * 0.55); }); m.position.copy(q); m.traverse((o) => { if (o.isMesh) o.receiveShadow = true; }); c.scene.add(m); }
  if (sofa2) { const x = sofa2[0] - 1.6, z = sofa2[2] + 1.25, y = ph.ground(x, FB + 5, z); PL.sill = { at: V(x, y, z), yaw: 0.02, from: V(x, FB, sofa2[2] - 3.2), h: 1.3 }; } // (the back of the sofa, looking south over the canyon: the gondola's side)
  M.places = PL;
  function* to(p) { yield* down(); const r = nav.route(P.feet, p); if (!r) return [nav.openAt(p)]; const s = r.slice(1); if (s.length) s[s.length - 1] = p.clone().setY(s.at(-1).y); return s.length ? s : [p]; }
  function* down() { if (nav.onFloor(P.feet)) { M.on = null; return; } const p = nav.openAt(P.feet); if (p.y > P.feet.y + 1) return; yield* hop(p, 0.5 + Math.max(0, 0.12 * (P.feet.y - p.y)), 0.34 + 0.055 * Math.max(0, P.feet.y - p.y)); M.on = null; }
  /** Get to a place, by the way that suits the distance and his mood. */
  function* go(name, o = {}) {
    const pl = typeof name === 'string' ? PL[name] : { at: name, floor: true };
    if (M.on === name && P.feet.distanceTo(pl.at) < 0.8) return;
    const far = P.feet.distanceTo(pl.at), stairs = Math.abs(P.feet.y - pl.at.y) > 6;
    if (o.jet || (o.jet !== false && (far > 30 || (stairs && Math.random() < 0.65)))) { yield* jet(pl.at.clone(), o); M.on = typeof name === 'string' ? name : null; if (pl.yaw !== undefined) yield* face(pl.yaw, 0.25); return; }
    if (pl.up) yield* pl.up();
    else if (pl.floor) yield* run(yield* to(pl.at), o.speed);
    else { yield* run(yield* to(pl.from), o.speed); yield* hop(pl.at, pl.h, 0.42 + Math.abs(pl.at.y - P.feet.y) * 0.05); }
    M.on = typeof name === 'string' ? name : null;
    if (pl.yaw !== undefined) yield* face(pl.yaw, 0.25);
  }
  Object.assign(M, { wait, face, run, hop, jet, go, down, at, sit, eyeYaw, to });

  // ---- what there is to do
  const TUNE = [[60, 0], [67, 1], [76, 2], [74, 3], [72, 4], [67, 5], [57, 6], [64, 7], [72, 8], [71, 9], [69, 10], [64, 11], [53, 12], [60, 13], [69, 14], [67, 15], [65, 16], [69, 17], [55, 18], [62, 19], [71, 20], [74, 21], [77, 22], [74, 23], [60, 24], [67, 25], [76, 26], [79, 27], [76, 28], [72, 29], [57, 30], [64, 31], [72, 32], [76, 33], [74, 34], [72, 35], [53, 36], [57, 37], [65, 38], [69, 39], [67, 40], [65, 41], [55, 42], [59, 43], [67, 44], [71, 45], [74, 46], [72, 48]];
  const keyZ = (m) => Z1 - ((clamp(m, 40, 90) - 40) / 50) * (Z1 - Z0);
  M.keyZ = keyZ; M.noteAt = (z) => Math.round(40 + ((Z1 - z) / (Z1 - Z0)) * 50); M.keysBox = { x: [-25.3, -23.3], y: keysY, z: [Z0 - 0.3, Z1 + 0.3] };
  const A = {
    work: { need: 'work', where: 'bed', *run(m) {
      yield* go('bed');
      const ST = [['driver', 5.5, 'Concentrating'], [null, 2.6, 'Curious'], ['driver', 4.5, 'At work'], ['hammer', 3.2, 'Concentrating'], [null, 3, 'Suspicious'], ['driver', 4, 'Concentrating']];
      while (m.stage < ST.length) {
        const [tl, secs, fc] = ST[m.stage]; tool(tl);
        P.act = (a) => { const k = tl === 'hammer' ? Math.max(0, Math.sin(m.t * 7)) : Math.sin(m.t * 5.5); return { face: fc, pose: { lean: 0.42, crouch: 0.35, pitch: 0.45, turn: 0.35, paws: tl === 'hammer' ? [[0.2, 1.05, 0.85], [0.6, 1.3 + 0.55 * k, 0.8]] : [[0.12, 1.12, 0.92], [0.55, 1.28 + 0.03 * k, 0.86 + 0.02 * k]] } }; };
        P.lookAt = W(0.4, 8.2, 0.2); let tick = 0;
        while (m.t < secs) { const dt = yield; m.t += dt; tick += dt; if (tick > (tl === 'hammer' ? 0.9 : 0.75) && tl) { tick = 0; snd()?.play(tl === 'hammer' ? 'hammer' : 'screw', tl === 'hammer' ? 0.35 : 0.5, P.feet); } }
        m.t = 0; m.stage++;
      }
      tool(null); m.stage = 0; m.times++;
      P.act = at('Delighted', { paws: [[-0.75, 1.9, 0.5], [0.75, 1.9, 0.5]] }); snd()?.speak('proud', 0.8, P.feet); yield* wait(0.75);
      P.lookAt = c.cam.position; P.act = at('Satisfied', {}); yield* wait(1.2); M.needs.work = 0;
      if (Math.random() < 0.5 && (E.bench?.on ? (yield* hop(DESK, 0.7, 0.4), M.on = 'desk', !E.works.turning()) : true) && E.works.turn()) { P.lookAt = null; P.act = at('Satisfied', sit()); yield* wait(3); }
    } },
    rummage: { need: 'hoard', where: 'tin', *run() {
      yield* go('tin'); const top = PL.tin.at.y;
      P.act = at('Curious', { lean: 0.6, pitch: 0.6 }); yield* wait(0.5);
      let t = 0; snd()?.play('tin', 0.4, P.feet);
      P.act = (a) => ({ face: 'Curious', blind: true, pose: { lean: 1.1, crouch: 0.6, pitch: 0.7, paws: [[-0.3, 0.5, 0.7], [0.3, 0.5 + 0.2 * Math.sin(a * 13), 0.7]] }, tail: [[0.12 * Math.sin(a * 9), 1.5, -0.6], [0.3 * Math.sin(a * 9 - 0.5), 2.1, -0.7], [0.5 * Math.sin(a * 9 - 1), 2.6, -0.65], [0.7 * Math.sin(a * 9 - 1.5), 3.0, -0.5]] });
      while (t < 3.6) { const dt = yield; t += dt; P.feet.y = top - 0.55 * ease(t * 2.2) - 0.08 * Math.sin(t * 12); if (Math.random() < dt * 2.6) snd()?.play(pick(['coin', 'tin', 'tok']), 0.35, P.feet); }
      const find = props.list.find((p) => p.shiny === 1 && !p.carried && !p.hoard && p.kind !== 'spring' && p.body.translation().x < 12 && p.body.translation().y > F + 0.6) ?? props.list.find((p) => p.shiny === 1 && !p.hoard && !p.carried && p.kind !== 'spring');
      P.feet.y = top; if (find) { P.clutchTo({ prop: find, point: P.pos(), name: find.kind }, 1); P.taken = { prop: find, paw: 1 }; }
      P.act = at('Delighted', { paws: [[-0.4, 1.0, 0.5], [0.5, 2.3, 0.5]] }); snd()?.speak('proud', 0.9, P.feet); yield* wait(1.3); M.needs.hoard = 0;
      if (find) yield* keep(find);
    } },
    fire: { need: 'warm', where: 'rug', *run() {
      yield* go('rug'); P.lookAt = null; const long = rnd(16, 30); let t = 0, glance = rnd(5, 10); snd()?.speak('hm', 0.4, P.feet);
      P.act = (a) => ({ face: 'Content', pose: sit({ turn: 0.25 * Math.sin(a * 0.23), pitch: 0.06 }), tail: [[-0.35, 0.72, -0.62], [-0.85, 0.35, -0.72], [-1.15, 0.24 + 0.1 * Math.max(0, Math.sin(a * 0.9)), -0.3], [-1.2, 0.26 + 0.3 * Math.max(0, Math.sin(a * 0.9 - 0.4)), 0.16]] });
      while (t < long) { const dt = yield; t += dt; M.needs.warm = Math.max(0, M.needs.warm - dt * 0.05); if (t > glance) { glance = t + rnd(8, 14); P.lookAt = c.cam.position; yield* wait(1.3); P.lookAt = null; } }
    } },
    // the weather, for its own sake. He finds the window nearest you, sits down, and that is all that happens.
    watch: { need: 'out', where: 'glass', *run(m) {
      const k = M.outside().kind; m.kind = k; const south = PL.sill && ['day', 'dusk', 'fog', 'rain'].includes(k);
      const spot = you.want === 0 ? 'round' : you.want === 3 ? (south && Math.random() < 0.6 ? 'sill' : 'glass') : you.want === 1 ? pick(['little', 'little', 'window']) : k === 'storm' ? 'window' : pick(['window', 'window', 'sill', 'round']);
      yield* go(PL[spot] ? spot : 'glass'); P.lookAt = null; const long = rnd(20, 38) * (k === 'storm' ? 1.8 : 1); let t = 0, big = 0, since = 0; m.seq = E.sky?.strike?.seq;
      const drift = (a) => ({ turn: 0.3 * Math.sin(a * 0.19), roll: 0.1 * Math.sin(a * 0.27) });
      const HOW = {
        snow: (a) => { const f = (a % 9) / 4; return sit({ ...drift(a), pitch: f < 1 ? -0.5 + 0.85 * ease(f) : -0.16, paws: [[-0.3, 0.95, 0.75], [0.35, 0.62, 0.5]] }); }, // (one flake, all the way down)
        rain: (a) => { const f = ease((a % 7) / 3.4); return sit({ ...drift(a), pitch: 0.1 * f - 0.1, paws: [[-0.32, 0.62, 0.5], [0.24, 1.75 - 0.85 * f, 0.86]] }); }, // (one drop, with a finger on it)
        fog: (a) => { const w = a % 11; return sit({ pitch: -0.05, roll: 0.06, paws: [[-0.32, 0.62, 0.5], w < 1.8 ? [0.3 + 0.28 * Math.sin(w * 9), 1.55, 0.84] : [0.35, 0.62, 0.5]] }); }, // (he wipes the glass; it is not the glass)
        storm: (a) => sit({ turn: 0.18 * Math.sin(a * 0.3), pitch: -0.24, crouch: 1.25 - 0.18 * big, lean: 0.12 * big, paws: [[-0.3, 0.8, 0.7], [0.3, 0.8, 0.7]] }),
        lights: (a) => sit({ turn: 0.35 * Math.sin(a * 0.11), pitch: -0.62, lean: -0.16 }), stars: (a) => sit({ turn: 0.45 * Math.sin(a * 0.09), pitch: -0.5, lean: -0.1 }),
        dusk: (a) => sit({ pitch: -0.1, turn: 0.1 * Math.sin(a * 0.13) }), day: (a) => sit({ ...drift(a), pitch: -0.05 }),
      };
      P.act = (a) => ({ face: k === 'storm' ? (big > 0.45 ? 'Delighted' : 'Curious') : ['dusk', 'stars', 'lights'].includes(k) ? 'Content' : 'Curious', pose: (HOW[k] ?? HOW.day)(a), tail: k === 'storm' ? undefined : ROUND.map(([x, y, z]) => [-x * 0.9, y, z * 0.6]) });
      while (t < long) { const dt = yield; t += dt; since += dt; const s = E.sky?.strike; if (s && s.seq !== m.seq) { m.seq = s.seq; if (s.power > 0.3) { big = Math.max(big, s.power); since = 0; } } if (since > 1.6) big *= Math.exp(-0.8 * dt); const g = ['day', 'dusk'].includes(k) && c.gondola?.visible ? c.gondola.position : null; if (g) P.lookAt = t % 24 < 9 ? g : null; }
      P.lookAt = null; M.needs.out = k === 'storm' ? 0.3 : 0;
    } },
    // a mug of his own, at the hour for it. He does not share it, and nothing goes wrong with it.
    sip: { need: 'sip', where: 'sofa', *run() {
      yield* go('desk'); let t = 0; P.act = (a) => ({ face: 'Content', pose: { pitch: 0.4, paws: [[-0.3, 1.2, 0.85], [0.3, 1.35 + 0.04 * Math.sin(a * 5), 0.85]] } }); snd()?.play('pour', 0.7, P.feet); yield* wait(2.6); tool('cup');
      const spot = you.want === 3 ? pick(['rug', 'glass']) : you.want === 0 ? 'round' : pick(['sofa', 'window', 'hearth']); P.act = null; yield* run(yield* to(PL[spot].from ?? PL[spot].at), 3.4, true); if (!PL[spot].floor) yield* hop(PL[spot].at, PL[spot].h, 0.5); M.on = spot; yield* face(PL[spot].yaw, 0.3); P.lookAt = null; const long = rnd(24, 40);
      P.act = (a) => { const f = a % 6.5, up = f < 1.6 ? Math.sin((f / 1.6) * Math.PI) ** 0.6 : 0; return { face: 'Content', pose: sit({ pitch: -0.05 - 0.16 * up, blink: up > 0.7 ? 1 : 0, paws: [[-0.12, 1.12 + 0.5 * up, 0.72], [0.14, 1.16 + 0.5 * up, 0.74]] }) }; };
      while (t < long) t += yield; tool(null); M.needs.sip = 0; M.needs.tired = Math.max(0, M.needs.tired - 0.25);
    } },
    nap: { need: 'tired', where: 'hearth', quiet: true, *run(m) {
      const spot = M.napAt ?? (M.napAt = pick(['hearth', 'hearth', 'bed', 'sofa', 'daybed', 'keys'])); yield* go(spot, { jet: Math.random() < 0.3 ? undefined : false });
      P.lookAt = null; P.act = at('Resigned', sit({ roll: 0.15 })); snd()?.speak('yawn', 0.7, P.feet); yield* wait(1.2); yield* face(P.yaw + 1.2, 0.5); M.asleep = true; let t = 0, z = 1.5; const long = M.late() ? rnd(60, 100) : rnd(34, 60);
      P.act = (a) => ({ face: 'Content', blind: true, eyes: 0, pose: { ...curl, crouch: 2.1 + 0.05 * Math.sin(a * 1.7), roll: 0.34 }, tail: ROUND });
      while (t < long) { const dt = yield; t += dt; M.needs.tired = Math.max(0, M.needs.tired - dt * 0.03); z -= dt; if (z < 0) { z = 3.7; snd()?.speak('snore', 0.5, P.feet); } }
      M.asleep = false; M.napAt = null; P.act = at('Content', sit({ paws: [[-0.9, 1.9, 0.2], [0.9, 1.9, 0.2]] })); snd()?.speak('yawn', 0.6, P.feet); yield* wait(1.3); M.mem.naps++;
    }, leave() { M.asleep = false; } },
    piano: { need: 'music', where: 'keys', *run(m) {
      yield* go('keys'); if (m.owed) { yield* note(TUNE[m.i % TUNE.length][0], 0.5); m.i++; m.owed = false; yield* wait(1.4, at('Satisfied', {})); }
      P.lookAt = null; if (m.i >= TUNE.length) m.i = 0; const beat = 0.36;
      while (m.i < TUNE.length) { const [n, b] = TUNE[m.i], nx = TUNE[m.i + 1]; yield* note(n, 0.34 + 0.12 * Math.random()); const gap = nx ? (nx[1] - b) * beat - 0.2 : 1; if (gap > 0) yield* wait(gap); m.i++; }
      m.i = 0; P.act = at('Satisfied', { crouch: 0.6, lean: 0.6, paws: [[-0.5, 0.7, 0.3], [0.5, 0.5, -0.3]] }); yield* face(eyeYaw(), 0.3); yield* wait(1.4); M.needs.music = 0;
    }, leave(m, why) { if (m.i > 0 && m.i < TUNE.length) m.owed = why === 'call'; } },
    beside: { need: 'company', where: 'beside', *run() {
      if (!M.mem.blanket && c.blankets?.length) { const b = c.blankets[1] ?? c.blankets[0]; yield* go(V(44.2, FB, 17.6)); M.carryMesh = b; M.mem.blanket = true; P.act = null; yield* run(yield* to(V(38.5, FB, 17.4)), 4, true); M.carryMesh = null; b.position.set(37.4, FB + 0.04, 17.0); b.rotation.y = 0.5; P.act = at('Rest', { lean: 0.6, crouch: 0.5, pitch: 0.4 }); snd()?.play('soft', 0.4, P.feet); yield* wait(0.8); }
      yield* go('beside'); P.lookAt = c.cam.position; P.act = at('Content', sit()); yield* wait(1.6); P.lookAt = null; let t = 0; const long = rnd(18, 34);
      P.act = (a) => ({ face: 'Content', pose: sit({ turn: 0.2 * Math.sin(a * 0.2) }), tail: ROUND.map(([x, y, z]) => [-x * 0.9, y, z * 0.6]) });
      while (t < long) t += yield; M.needs.company = 0;
    } },
    again: { *run() { const p = M.spot(); if (nav.floorOf(p) !== nav.floorOf(P.feet)) return; yield* run(yield* to(nav.openAt(p)), 8); yield* face(eyeYaw(), 0.2); P.lookAt = c.cam.position; snd()?.speak('chitter', 0.9, P.feet); let t = 0; P.act = (a) => ({ face: a % 2.4 < 1.5 ? 'Delighted' : 'Almost laughing', pose: { paws: [[-0.8, 2.25 + 0.12 * Math.sin(a * 9), 0.55], [0.8, 2.25 - 0.12 * Math.sin(a * 9), 0.55]] } }); M.asking = true; while (t < 5.2) { t += yield; P.hopY = Math.max(0, Math.sin(t * 7)) * 0.14; } P.hopY = 0; M.asking = false; P.act = at('Resigned', {}); snd()?.speak('hm', 0.5, P.feet); yield* wait(0.8); }, leave() { M.asking = false; P.hopY = 0; } },
    look: { *run(m, a) { // something fell, or moved, or made a noise
      const o = a.prop, p = o.body.translation(); if (o.carried) return; yield* go(nav.openAt(V(p.x, p.y, p.z)), { jet: false, speed: 6 }); const q = V(p.x, p.y, p.z); yield* face(q, 0.2); P.lookAt = q; P.act = at('Curious', { lean: 0.75, crouch: 0.6, pitch: 0.5 }); yield* wait(0.9);
      P.act = (g) => ({ face: 'Curious', pose: { lean: 0.6, crouch: 0.6, pitch: 0.5, paws: [[-0.3, 0.6, 0.6], [0.3, 0.55, 1.05 + 0.12 * Math.sin(g * 9)]] } }); snd()?.speak('huh', 0.6, P.feet); yield* wait(0.8); if (o.carried || q.distanceTo(o.body.translation()) > 1.5) return;
      o.seen = E.time; if (o.r > 0.62 || o.kind === 'stool') { P.act = at('Annoyed', { paws: [[0.26, 1.42, 0.62], [-0.24, 1.34, 0.7]] }); P.lookAt = c.cam.position; yield* wait(1.1); o.body.setTranslation({ x: p.x, y: p.y + 0.5, z: p.z }, true); o.body.setRotation(o.home.q, true); o.body.setAngvel({ x: 0, y: 0, z: 0 }, true); snd()?.play('wood', 0.5, q); yield* wait(0.5); return; }
      take(o); yield* wait(0.5, at('Concentrating', {}));
      if (o.shiny === 1 && o.by === 'you' && !o.hoard && o.kind !== 'spring') { P.lookAt = c.cam.position; P.act = at('Suspicious', {}); yield* wait(0.9); yield* keep(o); }
      else { yield* carryHome(o); }
    } },
    tower: { hidden: true, once: true, *run(m) {
      const base = V(20.4, F, 12.6), pool = props.list.filter((p) => !p.carried && !p.hoard && p.kind !== 'spring' && ['crate', 'head', 'book', 'stool', 'books', 'cushion', 'mug', 'pickleball', 'boxingGloves'].includes(p.kind) && p.body.translation().x > -13 && p.body.translation().x < 29).sort((a, b) => b.r - a.r).slice(0, 9);
      let y = F; M.tower = [];
      for (const o of pool) { const p = o.body.translation(); yield* go(nav.openAt(V(p.x, p.y, p.z)), { jet: false, speed: 14 }); if (o.carried) continue; take(o); yield* run(yield* to(V(base.x + 1.3, F, base.z + 0.9)), 9); yield* face(base, 0.12); const h = height(o); const k = M.tower.length; drop(o, V(base.x + (k % 2 ? 0.05 : -0.05), y + h / 2 + 0.02, base.z), new T.Quaternion().setFromAxisAngle(V(0, 1, 0), k * 0.5)); y += h + 0.01; M.tower.push(o); snd()?.play('tok', 0.4, base); yield* wait(0.2); }
      M.mem.towers++; P.act = at('Satisfied', {}); yield* face(base, 0.2); P.lookAt = V(base.x, y, base.z); yield* wait(3);
    } },
    caught: { *run() { P.act = () => ({ face: 'Panic', pose: { paws: [[-0.5, 1.5, 0.7], [0.5, 1.5, 0.7]] } }); P.lookAt = null; yield* face(eyeYaw(), 0.08); P.lookAt = c.cam.position; yield* wait(1.7); if (P.taken) { P.drop({ x: 0, y: 0.5, z: -1 }); } P.act = at('Rest', { paws: [[-0.35, 1.0, -0.5], [0.35, 1.0, -0.5]], turn: 0.9, pitch: -0.3 }); snd()?.speak('ahem', 0.7, P.feet); P.lookAt = V(P.feet.x + 6, P.feet.y + 8, P.feet.z); yield* wait(1.8); P.lookAt = null; } },
    think: { *run() { P.act = at('Rest', {}); P.lookAt = c.cam.position; yield* wait(rnd(0.6, 1.3)); P.lookAt = null; yield* wait(rnd(0.3, 0.9)); } },
  };
  M.acts = A;
  const height = (o) => { const b = new T.Box3().setFromObject(o.mesh); return Math.min(1.6, b.max.y - b.min.y); };
  function* note(n, v) { const z = keyZ(n), a = P.feet.z, d = Math.abs(z - a), left = z > a; yield* (function* () { let t = 0; const secs = Math.min(0.2, 0.09 + d * 0.05); P.act = () => ({ face: 'Content', pose: { lean: 0.95, crouch: 0.55, pitch: 0.45, paws: [[-0.34, 0.12, 1.0], [0.34, 0.12, 1.0]], feet: [[-0.3, 0.12, -0.25], [0.3, 0.12, -0.25]] } }); while (t < secs) { t += yield; const u = Math.min(1, t / secs); P.feet.z = a + (z - a) * u; P.hopY = Math.sin(Math.PI * u) * Math.min(0.45, 0.12 + d * 0.16); P.yaw += wrap((left ? 0.35 : Math.PI - 0.35) - P.yaw) * 0.22; } P.hopY = 0; snd()?.piano(n, v, P.feet); say('note', n); })(); }
  const take = (o) => { o.body.wakeUp(); P.clutchTo({ prop: o, point: P.pos(), name: o.kind }, 1); };
  const drop = (o, p, q) => { if (P.taken?.prop === o) P.taken = null; o.carried = false; o.shadowY = undefined; o.body.setEnabled(true); o.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true); o.body.setRotation(q ?? o.home.q, true); o.body.setLinvel({ x: 0, y: 0, z: 0 }, true); o.body.setAngvel({ x: 0, y: 0, z: 0 }, true); };
  M.take = take; M.dropAt = drop;
  function* carryHome(o) { const h = o.home.p, f = nav.openAt(h); if (h.y - f.y > 6 || nav.floorOf(h) !== nav.floorOf(P.feet)) { P.drop({ x: rnd(-2, 2), y: 3, z: 1 }); return; } yield* run(yield* to(f), 5); yield* face(h, 0.2); P.act = at('Concentrating', { lean: 0.5, paws: [[-0.3, 1.2, 0.9], [0.3, 1.2, 0.9]] }); yield* wait(0.35); drop(o, h.clone().add(V(0, 0.04, 0))); snd()?.play('tok', 0.4, h); yield* wait(0.5, at('Satisfied', {})); }
  function* keep(o) { const i = M.mem.hoard.length % 10, p = V(44.1 + (i % 5) * 0.42, FB + 0.75, 11.0 + Math.floor(i / 5) * 0.55); if (P.taken?.prop !== o) return; yield* go('hoard'); P.act = at('Content', { lean: 0.7, crouch: 0.7, pitch: 0.5 }); yield* wait(0.5); drop(o, p); o.hoard = true; o.home.p.copy(p); M.mem.hoard.push(o.id); snd()?.play('coin', 0.5, p); say('kept', o); yield* wait(0.9, at('Satisfied', { lean: 0.4 })); }

  // ---- starting, stopping, choosing
  const start = (name, args = {}) => { const a = A[name]; const m = (M.mem[name] ??= {}); M.cur = { name, a, m, gen: a.run(m, args), args, since: E.time }; M.did.push(name); if (M.did.length > 6) M.did.shift(); M.log.push([+E.time.toFixed(1), name]); say('begin', name); };
  const stop = (why) => { const k = M.cur; if (!k) return; M.cur = null; k.gen.return(); k.a.leave?.(k.m, why); tool(null); if (M.carryMesh) M.carryMesh = null; P.pace = 0; P.hopY = 0; P.pitchBody = 0; P.tilt = 0; P.jet = false; P.thrust = 0; if (!['think', 'recover', 'caught', 'again', 'look'].includes(k.name) && !k.a.once) M.left = { name: k.name, args: k.args, at: E.time }; say('stop', { name: k.name, why }); };
  M.start = start; M.stop = stop;
  /** Ask something of him: now (he leaves what he is at) or when he is next free. */
  M.ask = (name, args, now = true, why = 'ask') => { if (now) { if (P.mode === 'self') { stop(why); start(name, args); } else M.queue.unshift([name, args]); } else M.queue.push([name, args]); };
  const seen = (p) => { if (document.hidden || E.you.travelling()) return false; const s = you.project(p); return zoneOf(p) === you.want && s.z < 1 && s.x > -40 && s.x < innerWidth + 40 && s.y > -40 && s.y < innerHeight + 40; };
  M.seen = seen;
  const choose = () => {
    if (M.queue.length) { const [n, a] = M.queue.shift(); return start(n, a); }
    if (P.taken) return start('putback');
    if (M.left && E.time - M.left.at < 90 && Math.random() < 0.82) { const l = M.left; M.left = null; return start(l.name, l.args); }
    M.left = null;
    const mess = props.list.filter((o) => o.touched && !o.carried && !o.hoard && o.kind !== 'spring' && (o.seen ?? 0) < o.touched && o.body.isSleeping() && o.home.p.distanceTo(o.body.translation()) > 1.3 && nav.floorOf(V(...Object.values(o.body.translation()))) === nav.floorOf(P.feet));
    if (mess.length && Math.random() < 0.55) { const o = mess.sort((a, b) => P.feet.distanceTo(a.body.translation()) - P.feet.distanceTo(b.body.translation()))[0]; return start('look', { prop: o }); }
    if (!seen(P.feet) && you.want !== 2 && E.time > 70 && E.time - (M.towerAt ?? -200) > 200 && Math.random() < 0.4) { M.towerAt = E.time; return start('tower'); }
    const last = M.did.slice(-2), w = Object.entries(A).filter(([n, a]) => a.need && !last.includes(n)).map(([n, a]) => [n, (M.needs[a.need] + 0.08) ** 1.6 * (a.need === 'company' ? (you.want === 3 ? 2.2 : 0.1) : 1) * M.lean(n) * (({ work: 1, rummage: 1, fire: 3, watch: 3, nap: 3, beside: 3, piano: 0, sip: 2 })[n] === you.want ? 1.5 + Math.min(1.8, (M.unseen ?? 0) / 25) : 1) * rnd(0.6, 1.4)]).sort((a, b) => b[1] - a[1]);
    start(w[0][0]);
  };
  M.choose = choose;
  // ---- the hour and the weather, as he feels them: not orders, only what he is more inclined to
  /** What there is to see outside just now, and how much it draws him. */
  M.outside = () => { const s = E.sky; if (!s) return { kind: 'day', pull: 0.7 }; const h = s.hour, st = s.strike && s.strike.age < 25; return st && s.rain > 0.2 ? { kind: 'storm', pull: 3 } : (s.aurora?.strength ?? 0) > 0.2 && s.dark > 0.5 ? { kind: 'lights', pull: 2.4 } : s.snow > 0.25 ? { kind: 'snow', pull: 1.35 } : s.rain > 0.25 ? { kind: 'rain', pull: 1.25 } : s.fog > 0.4 ? { kind: 'fog', pull: 0.8 } : (h > 5.2 && h < 7.6) || (h > 17.4 && h < 20) ? { kind: 'dusk', pull: 1.8 } : s.dark > 0.7 && s.cloud < 0.55 ? { kind: 'stars', pull: 1.2 } : { kind: 'day', pull: 0.75 }; };
  M.late = () => { const h = E.sky?.hour ?? 20; return h >= 22.5 || h < 5.5; };
  M.lean = (n) => { const s = E.sky; if (!s) return 1; const h = s.hour, late = M.late(), morning = h >= 5.5 && h < 9.5, cold = s.snow > 0.25 || s.rain > 0.25; return { work: late ? 0.45 : h > 9 && h < 17 ? 1.35 : 1, nap: late ? 2.6 : h > 13 && h < 15.5 ? 1.7 : morning ? 0.4 : 1, piano: late ? 0.35 : h > 17 ? 1.4 : 0.8, fire: cold ? 1.4 : s.dark > 0.5 ? 1.15 : 0.45, watch: M.outside().pull, sip: morning ? 2.4 : late ? 0.3 : 0.7, rummage: late ? 0.6 : 1 }[n] ?? 1; };
  /** A clear bit of floor in front of the visitor, whichever way they are facing. */
  M.spot = () => { if (!you.walk && Math.abs(you.turned()) < 0.6) return MARK[you.want].clone(); const { eye, look } = you.sight(), f = nav.floorOf(eye.clone().setY(eye.y - 2)), side = V(-look.z, 0, look.x); let least = null;
    for (const d of [8.5, 10, 7, 12, 14, 16.5, 19, 22]) for (const w of [0, 0.28, -0.28]) { const p = eye.clone().addScaledVector(look, d).addScaledVector(side, d * w).setY(f.y), g = nav.openAt(p); if (nav.floorOf(g) !== f || g.distanceTo(p) > 1.3) continue; const top = g.clone().setY(f.y + 1.6), to = top.clone().sub(eye), L = to.length(); to.normalize(); if (ph.cast([eye.x, eye.y, eye.z], [to.x, to.y, to.z], L)) continue; if (you.framed(top)) return g; least ??= g; }
    return least ?? MARK[you.want].clone(); };
  // far lightning is worth a look whatever he is doing, if his eyes are free
  let bolt; E.extra.push(() => { const s = E.sky?.strike; if (!s || s.seq === bolt) return; const first = bolt === undefined; bolt = s.seq; N.out = Math.min(1.2, N.out + 0.12 * s.power); if (first || s.power < 0.4 || P.mode !== 'self' || M.asleep || M.glance || M.busyEyes || E.time - (M.sawBolt ?? -99) < 9 || ['watch', 'coffee', 'call', 'intro', 'invent', 'recover', 'caught'].includes(M.cur?.name)) return; M.sawBolt = E.time; const p = P.head().add(V(s.toward[0], 0.12, s.toward[2]).multiplyScalar(18)); M.glance = { p, t: 1.5, was: P.lookAt }; P.lookAt = p; });
  // something of his is in your hand, and he can see it: he wants it back, and says so with his whole body
  A.mine = { once: true, *run(m, { prop: o }) {
    const got = () => E.carry.holding?.prop === o, where = () => V(...Object.values(o.body.translation())); let t = 0; snd()?.speak('oh', 0.9, P.feet); P.act = at('Panic', { paws: [[-0.9, 1.6, 0.4], [0.9, 1.6, 0.4]] }); yield* down();
    while (got() && t < 11) { const p = where(); P.lookAt = p; const under = nav.openAt(p), d = Math.hypot(under.x - P.feet.x, under.z - P.feet.z); if (p.distanceTo(P.feet) > 13 || nav.floorOf(under) !== nav.floorOf(P.feet)) break;
      if (d > 0.6) { const s = Math.min(d - 0.4, 0.034 * 7); P.yaw += wrap(Math.atan2(p.x - P.feet.x, p.z - P.feet.z) - P.yaw) * 0.25; const to = V(P.feet.x + ((under.x - P.feet.x) / d) * s, P.feet.y, P.feet.z + ((under.z - P.feet.z) / d) * s); to.y = ph.ground(to.x, to.y + 1.1, to.z); if (Math.abs(to.y - P.feet.y) < 0.6) P.feet.copy(to); P.step += 0.05; }
      const l = P.into(p); P.act = () => ({ face: t % 3 < 2 ? 'Annoyed' : 'Concentrating', pose: { lean: -0.05, paws: [[clamp(l.x - 0.42, -1.1, 0.5), 2.75, clamp(l.z, 0.05, 0.5)], [clamp(l.x + 0.42, -0.5, 1.1), 2.85, clamp(l.z, 0.05, 0.5)]] } }); P.hopY = Math.max(0, Math.sin(t * 6.5)) * 0.85; if (P.hopY < 0.02 && Math.random() < 0.06) snd()?.speak('hup', 0.6, P.feet);
      if (t > 0.9 && Math.min(P.paws[0].p.distanceTo(p), P.paws[1].p.distanceTo(p)) < 0.95) { E.carry.lose(); P.hopY = 0; take(o); say('tookback', o); snd()?.speak('proud', 1, P.feet); P.lookAt = c.cam.position; P.act = at('Satisfied', { paws: [[-0.4, 1.0, 0.5], [0.4, 1.7, 0.7]] }); yield* wait(1.4); return M.start('putback'); }
      t += yield; }
    P.hopY = 0; P.lookAt = where(); yield* wait(0.4, at('Annoyed', {}));
  }, leave() { P.hopY = 0; } };
  A.putback = { once: true, *run() { const o = P.taken?.prop; if (!o) return; if (o.kind === 'spring') { yield* go('bed'); P.act = at('Concentrating', { lean: 0.45, paws: [[-0.2, 1.1, 0.9], [0.4, 1.0, 1.0]] }); yield* wait(0.45); drop(o, o.home.p.clone()); o.touched = 0; snd()?.play('spring', 0.4, o.home.p); yield* wait(0.5, at('Satisfied', {})); } else if (o.shiny === 1) yield* keep(o); else yield* carryHome(o); } };
  M.snatched = (o) => { if (P.mode !== 'self') return; stop('snatched'); M.left = null; M.pend = o; };

  // ---- after a fall
  A.recover = { *run(m, a) {
    P.lookAt = c.cam.position; const sp = a.speed ?? 0, p = P.feet.clone(), fun = P.mood;
    const k = M.keysBox; if (Math.abs(p.y - k.y) < 0.6 && p.x < -22 && p.z > 30) { M.on = 'keys'; yield* wait(0.6, at('Confused', {})); P.act = at('Curious', { lean: 0.8, pitch: 0.6 }); yield* wait(0.7); M.left = null; return start('piano'); }
    if (sp > 12) { P.act = at('Delighted', { paws: [[-0.6, 1.5, 0.6], [0.6, 1.5, 0.6]] }); snd()?.speak('laugh', 1, p); yield* wait(1.0); P.act = at('Rest', { paws: [[-0.35, 1.5, 0.45], [0.35, 1.2, 0.45]] }); yield* wait(0.6); }
    else if (sp > 6) { P.act = at(P.flings < 3 ? 'Suspicious' : 'Almost laughing', { paws: [[0.26, 1.42, 0.62], [-0.24, 1.34, 0.7]] }); snd()?.speak(P.flings < 3 ? 'grumble' : 'laugh', 0.8, p); yield* wait(1.1); }
    else { P.act = at(P.gentle > 2 ? 'Content' : 'Curious', {}); yield* wait(0.7); }
    P.lookAt = null;
    const now = nav.floorOf(p), near = props.list.filter((o) => o.touched && E.time - o.touched < 6 && !o.carried && o.kind !== 'spring' && P.feet.distanceTo(o.body.translation()) < 5);
    if (!M.queue.length && P.flings - (M.flingsPaid ?? 0) >= 5 && you.want !== 0 && zoneOf(P.feet) === you.want) return start('revenge');
    if (!M.queue.length && sp < 6 && you.want === 3 && now.id === 'bay' && Math.random() < 0.85) return start(pick(['beside', 'fire', 'beside'])); // set down softly by the fire, he stays
    if (!M.queue.length) { if (P.taken) return start('putback'); if (P.flings >= 2 && fun > 0.45 && Math.random() < 0.34 + 0.25 * fun && you.want !== 0) { return start('again'); } if (near.length && Math.random() < 0.4) return start('look', { prop: near[0] }); if (M.left && now.id === 'bay' && Math.random() < 0.45) { M.left = null; return start(pick(['fire', 'beside', 'watch'])); } }
  } };

  // ---- each frame
  const N = M.needs;
  let landT = 0;
  E.on('landed', (d) => { landT = 0; M.fell = d; });
  E.on('begin', (n) => { if (n !== 'recover' && n !== 'think') P.lookAt = null; });
  E.on('loud', ({ at: p, v }) => { if (P.mode !== 'self') return; if (M.asleep) { if (v > 0.8 && E.time - (M.stirred ?? -9) > 2) { M.stirred = E.time; M.woken = (M.woken ?? 0) + 1; if (M.woken > 2) { M.woken = 0; stop('noise'); start('grump', { at: p }); } } return; } if (E.time - (M.heard ?? -9) > 1.6 && p.distanceTo(P.feet) < 16 && !M.busyEyes) { M.heard = E.time; M.glance = { p: p.clone(), t: 1.1, was: P.lookAt }; P.lookAt = p.clone(); } });
  A.grump = { *run(m, a) { P.act = at('Annoyed', sit()); P.lookAt = a.at ?? c.cam.position; snd()?.speak('grumble', 0.8, P.feet); yield* wait(1.4); P.lookAt = c.cam.position; yield* wait(1.2); N.tired = 0.6; M.left = null; if (Math.random() < 0.6) return start('nap'); } };
  // nothing is ever lost out of the world: what falls through a crack comes to rest on the nearest floor
  let sweep = 0; const rescue = (dt) => { sweep += dt; if (sweep < 0.5) return; sweep = 0;
    for (const o of props.list) { if (o.carried) continue; const t = o.body.translation(); if (t.y > FB - 2.5 && isFinite(t.y)) continue; const g = isFinite(t.x + t.z) ? nav.openAt(V(clamp(t.x, -24, 48), t.x > 31 ? FB : F, clamp(t.z, -3, 30))) : o.home.p; o.body.setTranslation({ x: g.x, y: g.y + 0.8, z: g.z }, true); o.body.setLinvel({ x: 0, y: 0, z: 0 }, true); o.body.setAngvel({ x: 0, y: 0, z: 0 }, true); say('rescued', o); }
    if (P.mode === 'self' && P.feet.y < FB - 1.5) { stop('fell'); M.left = null; const g = nav.openAt(V(clamp(P.feet.x, -24, 48), P.feet.x > 31 ? FB : F, clamp(P.feet.z, -3, 30))); P.stand(g, P.yaw, 0.4); M.on = null; say('rescued', { id: 'patch' }); } };
  M.update = (dt) => {
    M.t += dt; rescue(dt);
    N.work += dt * 0.017; N.warm += dt * ((E.sky?.dark ?? 1) > 0.5 || E.sky?.snow > 0.25 ? 0.008 : 0.004); N.tired += dt * 0.0052; N.music += dt * 0.007; N.out += dt * 0.0065; N.sip += dt * 0.0045; N.company += dt * (you.want === 3 ? 0.012 : 0.001); N.hoard += dt * 0.006;
    for (const k in N) N[k] = Math.min(1.2, N[k]);
    P.mood += ((P.flings ? 0.45 : 0.3) - P.mood) * dt * 0.012;
    if (M.glance) { M.glance.t -= dt; if (M.glance.t < 0) { if (P.mode === 'self') P.lookAt = M.glance.was; M.glance = null; } }
    if (P.mode !== 'self') {
      if (M.cur) stop('hand');
      if (P.mode === 'down') { landT += dt; P.landFace = (M.fell?.speed ?? 0) > 12 ? (landT < 0.5 ? 'Confused' : 'Almost laughing') : 'Confused'; if (landT > ((M.fell?.speed ?? 0) > 9 ? 0.95 : 0.3)) { const p = P.pos(); const g = ph.ground(p.x, p.y + 0.4, p.z); P.stand(V(p.x, g, p.z), eyeYaw(), 0.5); M.on = null; start('recover', { speed: M.fell?.speed }); } }
      return;
    }
    M.unseen = seen(P.feet) ? 0 : (M.unseen ?? 0) + dt;
    { const h = E.carry.holding?.prop; if (M.pend) { const o = M.pend; M.pend = null; if (h === o) start('mine', { prop: o }); } else if (h?.kind === 'spring' && !['mine', 'coffee', 'call'].includes(M.cur?.name) && !M.asleep && seen(P.feet) && P.feet.distanceTo(h.body.translation()) < 6.5) { M.want = (M.want ?? 0) + dt; if (M.want > 0.9) { M.want = 0; stop('mine'); start('mine', { prop: h }); } } else M.want = 0; }
    // found out: in the middle of something he does only when nobody is looking
    if (M.cur?.a.hidden && seen(P.feet)) { stop('seen'); M.left = null; start('caught'); }
    if (M.cur) { const r = M.cur.gen.next(dt); if (r.done && M.cur?.gen && r.value === undefined && !M.switching) { if (M.cur) { const k = M.cur; if (k.gen.next(0).done) M.cur = null; } } }
    if (!M.cur && P.mode === 'self') { M.calm += dt; if (M.calm > 0.35) { M.calm = 0; if (M.did.at(-1) !== 'think' && M.did.length && Math.random() < 0.5) start('think'); else choose(); } } else M.calm = 0;
    // in his hands
    if (E.toolOn) { const m = E.toolOn.mesh, w = P.paws[E.toolOn.paw].p; m.position.copy(w).add(V(0, 0.08, 0.12).applyQuaternion(P.quat)); m.quaternion.copy(P.quat); if (E.toolOn.name === 'hammer') m.rotateX(-0.9); if (E.toolOn.name === 'phone') { m.rotateY(Math.PI - 0.25); m.rotateX(0.35); } if (E.toolOn.name === 'driver') { m.rotateX(-0.5); m.rotateY(P.t * 9); } }
    if (M.carryMesh) { const w = P.out([0, 1.3, 0.8]); M.carryMesh.position.copy(w); M.carryMesh.rotation.y = P.yaw; }
    // he moves with the machine he lies on
  };
  // ---- enough is enough: something soft, thrown at the person responsible
  A.revenge = { once: true, *run() {
    const soft = props.list.filter((o) => (o.sound === 'soft') && !o.carried && nav.floorOf(V(...Object.values(o.body.translation()))) === nav.floorOf(P.feet)).sort((a, b) => P.feet.distanceTo(a.body.translation()) - P.feet.distanceTo(b.body.translation()))[0] ?? E.pillow();
    M.flingsPaid = P.flings; if (soft.fromBench) yield* go('pillow'); else { const p = soft.body.translation(); yield* run(yield* to(nav.openAt(V(p.x, p.y, p.z))), 8); }
    if (soft.carried) return; take(soft); yield* wait(0.35, at('Curious', {})); const spot = M.spot(); yield* run(yield* to(spot), 6); yield* face(eyeYaw(), 0.25); P.lookAt = c.cam.position;
    P.act = at('Suspicious', { paws: [[-0.35, 1.3, 0.75], [0.35, 1.3, 0.75]] }); yield* wait(1.25); P.act = at('Almost laughing', { lean: -0.25, paws: [[-0.6, 1.4, 0.4], [0.75, 2.2, -0.55]] }); yield* wait(0.5); if (P.taken?.prop !== soft) return;
    P.act = at('Delighted', { lean: 0.45, paws: [[-0.5, 0.9, 0.2], [0.4, 1.9, 1.15]] }); P.taken = null; snd()?.play('whoosh', 0.9, P.feet); E.splat(soft); yield* wait(0.75); snd()?.speak('laugh', 1, P.feet); P.act = at('Delighted', { crouch: 0.5, lean: 0.3, paws: [[-0.2, 1.0, 0.5], [0.2, 1.0, 0.5]] }); yield* wait(1.5); P.lookAt = null; P.act = at('Satisfied', {}); yield* wait(0.6);
  } };
  M.leap = (k) => { // off a lamp or a ledge, toward wherever he was going anyway
    const goal = M.left ? PL[A[M.left.name]?.where]?.at : null, p = P.pos(), v = P.body.linvel(); if (!goal) return; const d = goal.clone().sub(p), h = Math.hypot(d.x, d.z); if (h < 14 && Math.abs(d.y) < 5) { const t = 0.55 + h * 0.045; P.body.setLinvel({ x: d.x / t, y: d.y / t + 11.5 * t, z: d.z / t }, true); P.launched = 5; say('leap'); snd()?.speak('hup', 0.9, p); } };
  M.dodge = (where) => { // he has learnt what a hand coming at speed means
    if (P.mode !== 'self' || P.rise || P.grabs < 4 || M.asking || M.asleep || E.time - (M.dodged ?? -30) < 24 || Math.random() > 0.3 || M.cur?.name === 'coffee') return false;
    M.dodged = E.time; const side = Math.random() < 0.5 ? -1 : 1, to = P.feet.clone().add(V(Math.cos(P.yaw) * 1.5 * side, 0, -Math.sin(P.yaw) * 1.5 * side)); const g = ph.ground(to.x, to.y + 1, to.z); if (Math.abs(g - P.feet.y) > 0.5) return false; to.y = g; const was = M.cur; stop('dodge'); start('dodge', { to }); return true; };
  A.dodge = { once: true, *run(m, a) { yield* hop(a.to, 0.8, 0.26); yield* face(eyeYaw(), 0.12); P.lookAt = c.cam.position; P.act = at('Almost laughing', { paws: [[-0.35, 1.5, 0.5], [0.5, 1.0, 0.4]] }); snd()?.speak('laugh', 0.8, P.feet); yield* wait(1.2); P.lookAt = null; } };
  return M;
}
