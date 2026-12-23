// @ts-nocheck
// Picking him up, and everything he does about it while he is in your hand or in the air.
import * as T from 'three';
import { zoneOf } from './hand.ts';
import { F, FB, LOFT } from './cabin.ts';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function carry(E, canvas) {
  const { patch: P, you, props, ph, c, say } = E;
  const me = { holding: null, cling: 0, still: 0, tempt: 0, near: null, hover: null };
  // ---- things worth holding on to, besides lamps
  const LEDGE = /mantel|sofa|armchair|piano|daybed|rail|bookshelf|television|desk|archive|sideTable/;
  const ledges = c.boxes.filter((b) => LEDGE.test(b.name)).map((b) => { if (!b.c) return { name: b.name, min: V(...b.min), max: V(...b.max) }; const cs = Math.abs(Math.cos(b.yaw)), sn = Math.abs(Math.sin(b.yaw)), hx = b.half[0] * cs + b.half[2] * sn, hz = b.half[0] * sn + b.half[2] * cs; return { name: b.name, min: V(b.c[0] - hx, b.c[1] - b.half[1], b.c[2] - hz), max: V(b.c[0] + hx, b.c[1] + b.half[1], b.c[2] + hz) }; });
  for (const [n, [a, b]] of Object.entries(E.solids)) if (LEDGE.test(n)) ledges.push({ name: n, min: V(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.min(a.z, b.z)), max: V(Math.max(a.x, b.x), Math.max(a.y, b.y), Math.max(a.z, b.z)) });
  const find = (from, reach) => {
    let best = null, bd = reach;
    for (const l of props.lamps) { const t = l.body.translation(), mid = V(t.x, t.y, t.z), p = mid.clone().add(from.clone().sub(mid).setLength(l.r * 0.96)), d = p.distanceTo(from); if (d < bd + 0.75) { bd = Math.min(bd, d); best = { point: p, body: l.body, name: 'lamp', lamp: l }; } }
    if (best) return best;
    for (const b of ledges) { const p = V(clamp(from.x, b.min.x, b.max.x), b.max.y, clamp(from.z, b.min.z, b.max.z)), d = p.distanceTo(from); if (d < bd && from.y < b.max.y + 0.9) { bd = d; best = { point: p, name: b.name }; } }
    if (!P.taken && !best) for (const o of props.list) { if (o.r > 0.42 || o.carried || o === me.holding?.prop) continue; const t = o.body.translation(), p = V(t.x, t.y, t.z), d = p.distanceTo(from); if (d < bd * 0.85) { bd = d; best = { point: p, prop: o, name: o.kind }; } }
    return best;
  };
  me.find = find;

  const rest = [['keys', 1.7, 1.6], ['sofa', 1.6, 1.3], ['hearth', 1.4, 1.2], ['bed', 1.8, 1.4], ['pillow', 1.5, 1.3], ['tin', 1.3, 1.5]];
  you.magnets = () => { if (!me.holding && !me.cling) return []; const out = props.lamps.map((l) => { const t = l.body.translation(); return { p: V(t.x, t.y - 0.6, t.z), r: 2.3, below: 1.3, above: 1 }; }); if (me.holding?.patch || me.cling) for (const [k, r, up] of rest) { const q = E.mind?.places[k]?.at; if (q) out.push({ p: V(q.x, q.y + up, q.z), r, near: 0 }); } return out; };
  // ---- the pointer
  const rect = () => canvas.getBoundingClientRect();
  const move = (e) => { const r = rect(); you.px = [e.clientX - r.left, e.clientY - r.top]; you.ndc.set((you.px[0] / r.width) * 2 - 1, 1 - (you.px[1] / r.height) * 2); };
  const near = (p, r) => { const s = you.project(p); return s.z < 1 && Math.hypot(s.x - you.px[0], s.y - you.px[1]) / Math.max(18, r * you.pxPerUnit(p)); };
  me.pick = (touch) => {
    const k = touch ? 1.35 : 1, moving = P.mode === 'air' ? 1.5 : 1;
    const parts = [['scruff', P.head(), 0.62], ['scruff', P.out([0, 1.35, 0.1]), 0.6], ['scruff', P.out([0, 0.5, 0.1]), 0.5], ['left', P.paws[0].p, 0.24], ['right', P.paws[1].p, 0.24], ['tail', P.tailTips[1].p, 0.34], ['tail', P.tailTips[2].p, 0.36], ['tail', P.tailTips[3].p, 0.34]];
    { const o = P.taken?.prop; if (o && P.mode === 'self') { const d = near(P.paws[P.taken.paw].p, 0.42 * k); if (d !== false && d < 1) return { prop: o, snatch: true }; } }
    let best = null, bd = 1;
    for (const [w, p, r] of parts) { const d = near(p, r * k * moving); if (d !== false && d < bd) { bd = d; best = { patch: w, d }; } }
    if (best && !(best.patch === 'tail' && bd > 0.9)) return best;
    bd = 1;
    for (const o of props.list) { if (o.carried) continue; const t = o.body.translation(), p = V(t.x, t.y, t.z), d = near(p, Math.max(0.34, o.r * 0.95) * k); if (d !== false && d < bd) { bd = d; best = { prop: o }; } }
    if (best) return best;
    const part = E.invent?.pick(near); if (part) return { part };
    for (const o of props.lamps) { const t = o.body.translation(), p = V(t.x, t.y, t.z), d = near(p, o.r * 1.1 * k); if (d !== false && d < 1) return { lamp: o }; }
    for (const h of E.hot ?? []) { const d = near(h.at(), h.r * k); if (d !== false && d < 1) return { hot: h }; }
    const b = E.bench?.over(); if (b) return { hot: b };
    return null;
  };
  let looking = null, finger = null;
  const down = (e) => {
    if (e.button > 0 || (finger !== null && finger !== e.pointerId && !e.isPrimary)) return; // (one finger at a time: a second changes nothing)
    finger = e.pointerId; move(e); say('touch');
    const got = me.pick(e.pointerType === 'touch');
    canvas.setPointerCapture?.(e.pointerId);
    you.down = true; me.downAt = [e.clientX, e.clientY, performance.now()];
    if (me.cling) { me.shakeOff(true); return; }
    if (got?.patch) return me.take(got.patch);
    if (got?.snatch) { P.drop({ x: 0, y: 0, z: 0 }); E.mind.snatched?.(got.prop); }
    if (got?.prop || got?.lamp) { const o = got.prop ?? got.lamp, t = o.body.translation(); you.reachTo(0, c.cam.position.distanceTo(V(t.x, t.y, t.z))); me.holding = got; o.body.wakeUp(); if (got.prop) { got.prop.touched = E.time; got.prop.by = 'you'; } say('hold', got); cursor(); return; }
    if (got?.part) { const pr = E.invent.steal(got.part), t = pr.body.translation(); you.reachTo(0, c.cam.position.distanceTo(V(t.x, t.y, t.z))); me.holding = { prop: pr }; cursor(); return; }
    if (got?.hot) { got.hot.press(e); cursor(); return; }
    { const r = new T.Raycaster(); r.setFromCamera(you.ndc, c.cam); const o = r.ray.origin, d = r.ray.direction, h = ph.cast([o.x, o.y, o.z], [d.x, d.y, d.z], 60); if (h?.own?.perch === 'keys' && h.normal.y > 0.3) { me.playing = -1; me.strum = true; const n = E.mind.noteAt(h.point.z); me.playing = n; E.sound.piano(n, 0.5, h.point); say('youplay', n); return; } if (h?.own?.works) say('knock', h.own.works); }
    looking = { x: e.clientX, y: e.clientY, t: e.timeStamp }; you.looking = true; you.spin.x = you.spin.y = 0; you.aim = null; cursor();
  };
  me.take = (where) => {
    if (E.mind?.dodge?.(where)) return;
    const t = P.pos(); you.reachTo(0, c.cam.position.distanceTo(t));
    const caught = P.grab(you.hand, where);
    me.holding = { patch: true }; me.still = 0; me.tempt = 0; me.cling = 0; me.took = E.time;
    say(caught ? 'catch' : 'grab', { where, caught }); cursor();
  };
  const up = (e) => {
    if (finger !== null && finger !== e.pointerId) return; finger = null;
    if (E.bench?.up(e)) { you.down = false; cursor(); return; }
    you.down = false; me.strum = false; if (looking && e.timeStamp - looking.t > 90) you.spin.x = you.spin.y = 0; looking = null; you.looking = false; if (!me.holding) cursor();
    if (!me.holding) return;
    if (me.holding.patch) {
      // sometimes it is he who has not let go
      const slow = you.speed < 5, held = E.time - me.took;
      if (slow && held > 1.1 && !P.clutch && P.grabs >= 3 && !me.clungLately && (P.grabs === 3 || Math.random() < 0.22 + P.mood * 0.12)) { me.cling = 0.001; me.clungLately = true; me.jolt = 0; say('cling'); cursor(); return; }
      me.letGo();
    } else {
      const o = me.holding.prop ?? me.holding.lamp;
      if (me.holding.prop) { const v = o.body.linvel(), s = Math.hypot(v.x, v.y, v.z); say('threw', { prop: o, speed: s, v: { ...v }, at: { ...o.body.translation() } }); }
      me.holding = null;
    }
    cursor();
  };
  me.letGo = (boost = 1.12) => {
    const n = P.clutch ? 1 : boost, sp = P.release(n); if (P.clutch) { P.clutch.t = 0.5; P.clutch.hold = 2.6 + Math.random() * 2; you.focusW = 0.5; }
    P.trick = sp > 9 ? (P.flings % 3) : 0; P.righting = sp < 5;
    me.holding = null; me.cling = 0; you.focus = null;
    if (sp > 7) { const v = P.body.linvel(), p = P.pos(), t = 0.75, cap = (q) => Math.max(-17, Math.min(17, q)); const z = zoneOf(V(p.x + cap(v.x) * t, p.y + v.y * t - 11 * t * t, p.z + cap(v.z) * t)); if (z !== you.want && (z > 0 || p.y + v.y * 0.6 > LOFT)) you.go(z); }
    say(sp > 7 ? 'fling' : 'putdown', { speed: sp });
    if (sp > 7) me.clungLately = false;
    cursor();
  };
  me.lose = () => { me.holding = null; you.down = false; cursor(); }; // (he has taken it back)
  me.shakeOff = (tap) => { say('shaken'); me.cling = 0; me.letGo(tap ? 1 : 1.2); };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', (e) => { if (finger !== null && finger !== e.pointerId) return; move(e); { const b = E.bench?.move(e); if (b === 'look') { looking = { x: e.clientX, y: e.clientY, t: e.timeStamp }; you.looking = true; you.aim = null; cursor(); } else if (b) return; } if (me.strum) { const r = new T.Raycaster(); r.setFromCamera(you.ndc, c.cam); const o = r.ray.origin, d = r.ray.direction, h = ph.cast([o.x, o.y, o.z], [d.x, d.y, d.z], 60); if (h?.own?.perch === 'keys') { const n = E.mind.noteAt(h.point.z); if (n !== me.playing) { me.playing = n; E.sound.piano(n, 0.42, h.point); say('youplay', n); } } } if (looking) { const k = (e.pointerType === 'touch' ? 1.75 : 1.5) * ((c.cam.fov * Math.PI) / 180) / canvas.clientHeight; you.look((e.clientX - looking.x) * k, (e.clientY - looking.y) * k, (e.timeStamp - looking.t) / 1000); looking.x = e.clientX; looking.y = e.clientY; looking.t = e.timeStamp; } });
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); you.zoomTo = clamp(you.zoomTo * Math.exp(-e.deltaY * 0.0011), 0.85, 2.6); }, { passive: false });
  const cursor = () => { canvas.style.cursor = me.holding || me.cling || looking || E.bench?.drag?.moved ? 'grabbing' : me.hover ? (me.hover.hot && !me.hover.hot.grab ? 'pointer' : 'grab') : 'default'; };

  me.update = (dt) => {
    if (!you.down && !me.cling && (me.hoverT = (me.hoverT ?? 0) + dt) > 0.08) { me.hoverT = 0; const h = me.pick(); const was = me.hover; me.hover = h; if (!!h !== !!was || h?.hot?.grab !== was?.hot?.grab) cursor(); }
    if (me.holding || me.cling) {
      you.reachTo(dt);
      // carrying something to the edge of the picture takes you along
      const k = you.ndc.x, i = you.want;
      if (!you.travelling() && (you.walk || Math.abs(you.turned()) > 0.5 || (i === 3 && k > 0) || (i === 0 && k < 0))) { if (Math.abs(k) > 0.86) { you.look(-Math.sign(k) * dt * 1.25, 0, 1); you.spin.x = you.spin.y = 0; } } // (turned away from where the chair faces, the edge turns the chair; else it is the way to the next room)
      else if (!you.travelling()) { me.edge = Math.abs(k) > 0.86 ? (me.edge ?? 0) + dt : 0; if (me.edge > 0.28) { const n = i + (i === 0 ? (k > 0 ? 1 : 0) : Math.sign(k)); if (i === 1 && k < 0 && you.ndc.y < 0.3) { /* the loft is up */ } else if (PLACES_OK(n)) you.go(n); me.edge = 0; } if (i === 1 && you.ndc.y > 0.88 && k < 0.2) { me.edgeUp = (me.edgeUp ?? 0) + dt; if (me.edgeUp > 0.35) { you.go(0); me.edgeUp = 0; } } else me.edgeUp = 0; }
    }
    if (me.holding?.prop || me.holding?.lamp) {
      const o = me.holding.prop ?? me.holding.lamp, b = o.body, t = b.translation(), v = b.linvel(), m = b.mass(), h = you.hand, K = me.holding.lamp ? 60 : 190, D = me.holding.lamp ? 8 : 19;
      if (!b.isEnabled()) { me.holding = null; return; }
      b.applyImpulse({ x: ((h.p.x - t.x) * K - (v.x - h.v.x) * D) * m * dt, y: ((h.p.y - t.y) * K - (v.y - h.v.y) * D + 23 * 0.95) * m * dt, z: ((h.p.z - t.z) * K - (v.z - h.v.z) * D) * m * dt }, true);
      const a = b.angvel(); b.setAngvel({ x: a.x * 0.94, y: a.y * 0.94, z: a.z * 0.94 }, true);
    }
    // wedged somewhere he cannot come out of: he slips out of the hand, with a pop
    if (P.held && !P.clutch) { me.wedge = P.held.stretch > 2.5 ? (me.wedge ?? 0) + dt : 0; if (me.wedge > 0.5) { me.wedge = 0; E.sound.play('pop', 1, P.pos()); say('slipped'); P.body.setLinvel({ x: 0, y: 5, z: 3 }, true); me.letGo(1); } }
    if (P.held) {
      const w = P.pos(); P.held.faceYaw = Math.atan2(c.cam.position.x - w.x, c.cam.position.z - w.z);
      P.lookAt = you.speed > 9 ? null : c.cam.position; you.focus = null;
    }
    if (me.cling) {
      me.cling += dt;
      // a hand that shakes: many turns of direction at speed
      const v = you.hand.v, turn = me.lastV && v.dot(me.lastV) < 0 && v.length() > 3.5; me.lastV = (me.lastV ?? V()).copy(v);
      me.jolt = Math.max(0, me.jolt - dt * 1.1) + (turn ? 1 : 0);
      if (me.jolt > 2.7) me.shakeOff(); else if (me.cling > 14) { say('bored'); me.letGo(1); }
    }
    // ---- his own hands
    if ((P.mode === 'held' || P.mode === 'air') && !P.clutch && P.t > (P.clutchRest ?? 0)) {
      const from = P.out([0, 1.75, 0.15]), got = find(from, P.mode === 'air' ? 1.5 : 1.35);
      if (got && (!me.near || me.near.name !== got.name)) { me.near = got; }
      const sp = P.vel.length(), okay = P.mode === 'air' ? P.air > 0.12 && sp < 26 : E.time - me.took > 0.9 && sp < 11;
      if (got && okay) {
        me.tempt += dt * (got.lamp ? 3.2 : got.prop ? 1.3 : 1.7) * (0.6 + P.mood);
        if (me.tempt > 0.42) P.reach = { point: got.point, paw: P.out([0.4, 1.7, 0]).distanceTo(got.point) < P.out([-0.4, 1.7, 0]).distanceTo(got.point) ? 1 : 0 };
        // he means it: he throws his weight that way
        if (P.reach && !got.prop) { const d = got.point.clone().sub(P.pos()).normalize(), m = P.body.mass() * dt * (got.lamp ? 74 : 46); P.body.applyImpulse({ x: d.x * m, y: d.y * m, z: d.z * m }, true); }
        if (me.tempt > 0.62 && P.reach && P.paws[P.reach.paw].p.distanceTo(got.point) < 0.55) { P.clutchTo(got, P.reach.paw); P.reach = null; me.tempt = -1.2; }
      } else { me.tempt = Math.max(-1, me.tempt - dt); P.reach = null; if (!got) me.near = null; }
    } else P.reach = null;
    if (P.clutch) {
      const k = P.clutch;
      if (P.held) {
        const s = P.held.stretch; k.strain += dt * (s > 0.9 ? s : -0.4); k.strain = Math.max(0, k.strain);
        if (s > 3.4 && !me.cling) { say('kept', k); me.letGo(1); k.t = 0; k.hold = 2.4; } // he keeps the lamp; you lose the raccoon
        else if (k.strain > 1.5) { say('ripped', k); P.unclutch(); }
      } else if (k.t > k.hold) { say('jumpoff', k); P.unclutch(); P.righting = true; E.mind?.leap?.(k); }
      else if (k.lamp) { const v = P.body.linvel(), m = P.body.mass(); P.body.applyImpulse({ x: Math.sign(v.x) * m * dt * 5, y: 0, z: Math.sign(v.z) * m * dt * 2 }, true); } // he pumps his legs
    }
    // ---- the air, and the end of it
    if (P.mode === 'air' && !P.clutch) {
      const p = P.pos(), sp = P.vel.length();
      const low = p.y - ph.ground(p.x, p.y - 0.2, p.z) < 1.0;
      P.quiet = low && sp < 2.2 ? P.quiet + dt : Math.max(0, P.quiet - dt);
      if (P.quiet > 0.16 || (P.air > 7 && sp < 3)) { P.mode = 'down'; P.age = 0; say('landed', { speed: P.launched, at: p }); }
      if (p.y < FB - 6 || Math.abs(p.x) > 80) P.toss(V(0, 0, 0)), P.body.setTranslation({ x: 12, y: 4, z: 14 }, true);
      // the picture follows a throw
      const s = you.project(p); if (P.launched > 6 && (s.x < 0 || s.x > canvas.clientWidth || s.y < -60 || s.y > canvas.clientHeight + 30)) { me.lost = (me.lost ?? 0) + dt; if (me.lost > 0.12) { you.go(zoneOf(p)); me.lost = 0; } } else me.lost = 0;
    }
    if ((P.mode === 'air' && P.launched > 6 && P.air > 0.05) || (P.mode === 'down' && P.launched > 6)) { you.focus = P.pos(); me.watch = 1.4; } else if (me.watch > 0) { if (E.mind?.cur?.name !== 'recover' && !P.rise) me.watch -= dt; you.focus = P.mode === 'held' ? null : P.pos(); if (me.watch <= 0) { you.focus = null; const z = zoneOf(P.pos()); if (P.mode === 'self' && z !== you.want && !you.travelling()) you.go(z); } }
    if (P.mode === 'down' && !E.mind) { if (P.age > 0.9) { const p = P.pos(); P.stand(V(p.x, ph.ground(p.x, p.y + 0.3, p.z), p.z), P.held?.faceYaw ?? 0); } }
  };
  const PLACES_OK = (n) => n >= 0 && n < 4;
  return me;
}
