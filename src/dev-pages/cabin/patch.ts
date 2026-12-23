// @ts-nocheck
// Patch's body. A real rigid body while he is held or in the air, a driven one while his feet are under him. His paws,
// feet and tail are points on springs round it, so what the body does arrives in them late, as it should.
import * as T from 'three';
import { actor, idle } from './puppet.ts';
import { expression, direction } from '../elbow/face.ts';
import { extras } from '../flyer/props.ts';
import { Flyer } from '../flyer/life.ts';
import { PATCH, STATIC, PROP, LAMP, MACHINE, G } from './phys.ts';
export const S = 0.7, CY = 1.3; // puppet units to house units; the body's middle above his soles, in puppet units
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const UP = V(0, 1, 0), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (r, dt) => 1 - Math.exp(-r * dt);
export const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SCRUFF = V(0, 2.0 - CY, -0.22).multiplyScalar(S), TAILROOT = V(0, 0.95 - CY, -0.55).multiplyScalar(S), WRIST = [V(-0.75, 1.75 - CY, 0.1).multiplyScalar(S), V(0.75, 1.75 - CY, 0.1).multiplyScalar(S)];

const me0 = {};
export async function patch(c, ph, props, say) {
  const model = await actor(), paint = expression(model);
  const holder = new T.Group(), inner = new T.Group();
  holder.add(inner); inner.position.set(0, -CY * S, 0); inner.scale.setScalar(S); inner.add(model.body); c.scene.add(holder);
  holder.traverse((o) => { o.frustumCulled = false; });
  // the jetpack and goggles, from Frequent Flyer, shown when he wants them
  const mock = new Flyer(), closet = new T.Scene(), dress = extras(closet, model, mock);
  let tongue = null; model.head.traverse((o) => { if (o.isMesh && o.material?.color?.getHexString?.() === 'cd786a') tongue = o; });
  tongue?.material.color.set('#b8392f');
  let jet = false, thrust = 0;
  Object.defineProperty(mock, 'glasses', { get: () => jet });
  mock.revision = 1; mock.at = [0, 9, 0];
  const jetLight = new T.PointLight(0xffa040, 0, 9, 2); // moved to him; one light, always there
  c.scene.add(jetLight);
  const shadow = props.shadow(0.62);
  // a little warm light that goes with him, so his face can always be read
  const halo = new T.PointLight(0xffd9a8, 9, 7.5, 1.6); c.scene.add(halo); me0.halo = halo;

  const body = ph.body({
    at: [0, 3, 3], kind: 'kinematic', lin: 0.12, ang: 1.7, group: PATCH, ccd: true, own: { kind: 'patch' },
    shapes: [{ cap: [0.19, 0.38], at: [0, -0.1, 0], mass: 1.5, bouncy: 0.32, friction: 0.55, loud: 10 }, { ball: 0.49, at: [0, 0.63, 0.02], mass: 0.55, bouncy: 0.4, friction: 0.5, loud: 10 }],
  });
  const R = ph.R;
  const me = {
    model, holder, body, mode: 'self', t: 0, age: 0, feet: V(0, 0, 0), yaw: 0, vel: V(), face: 'Rest', lookAt: null, held: null, clutch: null, taken: null,
    act: null, pace: 0, step: 0, speed: 0, mood: 0.3, flings: 0, grabs: 0, gentle: 0, air: 0, quiet: 0, rise: null, tilt: 0, twirl: 0, blinkAt: 2, blink: 0, last: 'floor', limp: 0, lick: [0.13, -1.5, -0.735, 0.1, 0.06, 0.105],
    get jet() { return jet; }, set jet(v) { jet = v; }, get thrust() { return thrust; }, set thrust(v) { thrust = v; },
  };
  const q = new T.Quaternion(), qi = new T.Quaternion(), p0 = V(), tmp = V(), tmp2 = V(), av = V();
  const read = () => { const t = body.translation(), r = body.rotation(); p0.set(t.x, t.y, t.z); q.set(r.x, r.y, r.z, r.w); qi.copy(q).invert(); };
  me.pos = () => p0.clone();
  me.quat = q;
  /** puppet-local to the world, and back */
  const out = (x, y, z, o = V()) => o.set(x, y - CY, z).multiplyScalar(S).applyQuaternion(q).add(p0);
  const into = (w, o = V()) => { o.copy(w).sub(p0).applyQuaternion(qi).multiplyScalar(1 / S); o.y += CY; return o; };
  me.out = (a) => out(a[0], a[1], a[2]);
  me.head = () => out(0, 2.25, 0.1);

  // ---- the sprung points
  const tip = (rest, root, len, m = 1) => ({ rest: rest.clone(), root, len, p: V(), v: V(), m, k: 120, c: 9, g: 1, set: false });
  const paws = [tip(V(-0.5, 1.3, 0.6), V(-0.42, 1.72, 0), 1.24), tip(V(0.5, 1.3, 0.6), V(0.42, 1.72, 0), 1.24)];
  const feet = [tip(V(-0.27, 0.12, 0), V(-0.28, 0.9, 0), 0.92), tip(V(0.27, 0.12, 0), V(0.28, 0.9, 0), 0.92)];
  const TAIL = [V(0, 1.05, -0.15), V(-0.3, 1.0, -0.66), V(-0.85, 0.62, -0.98), V(-1.3, 0.5, -0.75), V(-1.55, 0.72, -0.4)];
  const tail = TAIL.slice(1).map((r, i) => tip(r, null, [0.56, 0.68, 0.52, 0.45][i], 1));
  me.into = into; me.paws = paws; me.tailTips = tail; me.footTips = feet;
  const spring = (o, dt, target, wind) => {
    if (!o.set) { o.p.copy(target); o.set = true; }
    const n = 3, h = dt / n;
    for (let i = 0; i < n; i++) {
      tmp.copy(target).sub(o.p).multiplyScalar(o.k);
      tmp.addScaledVector(tmp2.copy(o.v).sub(wind), -o.c);
      tmp.y -= G * o.g;
      o.v.addScaledVector(tmp, h); o.p.addScaledVector(o.v, h);
    }
  };
  const tether = (o, root, len) => { const L = len * S; tmp.copy(o.p).sub(root); const d = tmp.length(); if (d > L) { tmp.multiplyScalar(1 / d); o.p.copy(root).addScaledVector(tmp, L); const out = o.v.dot(tmp) - me.vel.dot(tmp); if (out > 0) o.v.addScaledVector(tmp, -out); } };

  // ---- modes
  const set = (m) => { me.mode = m; me.age = 0; };
  const dynamic = (on) => body.setBodyType(on ? R.RigidBodyType.Dynamic : R.RigidBodyType.KinematicPositionBased, true);
  me.grab = (hand, where = 'scruff') => {
    read();
    if (me.mode === 'self') { dynamic(true); body.setLinvel({ x: 0, y: 0, z: 0 }, true); body.setAngvel({ x: 0, y: 0, z: 0 }, true); }
    const caught = me.mode === 'air' && me.air > 0.25;
    me.held = { hand, where, anchor: where === 'tail' ? TAILROOT : where === 'left' ? WRIST[0] : where === 'right' ? WRIST[1] : SCRUFF, t: 0, still: 0, top: 0, stretch: 0 };
    me.grabs++; me.rise = null; jet = false; thrust = 0; me.act = null;
    set('held');
    return caught;
  };
  me.release = (boost = 1) => {
    const h = me.held; me.held = null;
    const v = body.linvel(), sp = Math.hypot(v.x, v.y, v.z);
    const k = sp > 3 ? boost : 1;
    body.setLinvel({ x: v.x * k, y: v.y * k + (sp > 6 ? 1 : 0), z: v.z * k }, true);
    if (sp > 7) { me.flings++; me.mood = Math.min(1, me.mood + 0.12); body.setAngvel({ x: -v.z * 0.35 + (Math.random() - 0.5) * 3, y: (Math.random() - 0.5) * 4, z: -v.x * 0.45 }, true); }
    else if (h && h.top < 5) { me.gentle++; }
    me.air = 0; me.quiet = 0; me.launched = sp;
    set('air');
    return sp;
  };
  me.toss = (v, spin) => { read(); dynamic(true); body.setLinvel(v, true); body.setAngvel(spin ?? { x: 0, y: 0, z: 0 }, true); me.held = null; me.air = 0; me.quiet = 0; me.launched = v.length?.() ?? 0; me.act = null; set('air'); };
  /** On his own feet at a place, at once or by getting up from however he lies. */
  me.stand = (at, yaw = me.yaw, secs = 0.5) => {
    read();
    me.rise = secs ? { t: 0, d: secs, p: p0.clone(), q: q.clone() } : null;
    me.unclutch(); dynamic(false);
    me.feet.copy(at); me.yaw = yaw; me.tilt = 0; set('self');
  };

  // ---- holding on: to a lamp, a beam, the mantel, somebody's mug
  const ropeAt = [V(-0.24, 0.5, 0.14), V(0.24, 0.5, 0.14)];
  me.clutchTo = (t, paw = 0) => {
    // t: { point: Vector3 (world), body?, name, lamp?, prop? }
    if (me.clutch) return;
    read();
    if (t.prop) { me.taken = { prop: t.prop, paw }; t.prop.carried = true; t.prop.body.setEnabled(false); say('take', t); return; }
    const to = t.body ?? ph.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(t.point.x, t.point.y, t.point.z));
    const tr = to.translation(), rr = to.rotation();
    const local = V(t.point.x - tr.x, t.point.y - tr.y, t.point.z - tr.z).applyQuaternion(new T.Quaternion(rr.x, rr.y, rr.z, rr.w).invert());
    const a = ropeAt[paw];
    const j = ph.world.createImpulseJoint(R.JointData.rope(0.78, { x: a.x, y: a.y, z: a.z }, local), body, to, true);
    me.clutch = { ...t, joint: j, to, own: !t.body, local, paw, t: 0, strain: 0, hold: 1.6 + Math.random() * 2.6 };
    say('clutch', me.clutch);
  };
  me.unclutch = () => { const k = me.clutch; if (!k) return; ph.world.removeImpulseJoint(k.joint, true); if (k.own) ph.world.removeRigidBody(k.to); me.clutch = null; me.clutchRest = me.t + 2.2; };
  me.clutchPoint = () => { const k = me.clutch, t = k.to.translation(), r = k.to.rotation(); return k.local.clone().applyQuaternion(new T.Quaternion(r.x, r.y, r.z, r.w)).add(V(t.x, t.y, t.z)); };
  me.drop = (v) => { const k = me.taken; if (!k) return; me.taken = null; const pr = k.prop, w = paws[k.paw].p; pr.carried = false; pr.shadowY = undefined; pr.body.setEnabled(true); pr.body.setTranslation({ x: w.x, y: w.y, z: w.z }, true); pr.body.setLinvel(v ?? { x: me.vel.x, y: me.vel.y + 1, z: me.vel.z }, true); pr.body.setAngvel({ x: 2, y: 1, z: 2 }, true); pr.touched = me.t; return pr; };

  /** Before each physics step. */
  me.pre = (h, alpha) => {
    if (me.mode === 'self') {
      const r = me.rise ? ease(me.rise.t / me.rise.d) : 1;
      tmp.copy(me.feet); tmp.y += CY * S + (me.hopY ?? 0);
      const yq = new T.Quaternion().setFromEuler(new T.Euler(me.pitchBody ?? 0, me.yaw, me.tilt, 'YXZ'));
      if (me.rise) { tmp.lerpVectors(me.rise.p, tmp, r); tmp.y += Math.sin(Math.PI * r) * 0.12; yq.slerpQuaternions(me.rise.q, yq, r); }
      const t = body.translation(), rr = body.rotation();
      body.setNextKinematicTranslation({ x: t.x + (tmp.x - t.x) * alpha, y: t.y + (tmp.y - t.y) * alpha, z: t.z + (tmp.z - t.z) * alpha });
      const cq = new T.Quaternion(rr.x, rr.y, rr.z, rr.w).slerp(yq, alpha);
      body.setNextKinematicRotation({ x: cq.x, y: cq.y, z: cq.z, w: cq.w });
      return;
    }
    const m = body.mass();
    if (me.held) {
      // the hand: a strong spring on the scruff, most of his weight taken, the rest left to be felt
      const r = body.rotation(), t = body.translation();
      const w = tmp.copy(me.held.anchor).applyQuaternion(q.set(r.x, r.y, r.z, r.w)).add(p0.set(t.x, t.y, t.z));
      const lv = body.linvel(), an = body.angvel();
      const ax = w.x - t.x, ay = w.y - t.y, az = w.z - t.z;
      const vx = lv.x + an.y * az - an.z * ay, vy = lv.y + an.z * ax - an.x * az, vz = lv.z + an.x * ay - an.y * ax;
      const hd = me.held.hand, K = 230, D = 21, drop = me.held.where === 'tail' ? 1.05 : 0; // (by the tail, the tail is the rope)
      let fx = (hd.p.x - w.x) * K - (vx - hd.v.x) * D, fy = (hd.p.y - drop - w.y) * K - (vy - hd.v.y) * D + G * 0.92, fz = (hd.p.z - w.z) * K - (vz - hd.v.z) * D;
      const f = Math.hypot(fx, fy, fz), max = me.clutch ? 150 : 420, k = f > max ? max / f : 1;
      body.applyImpulseAtPoint({ x: fx * k * m * h, y: fy * k * m * h, z: fz * k * m * h }, { x: w.x, y: w.y, z: w.z }, true);
      me.held.stretch = Math.hypot(hd.p.x - w.x, hd.p.y - drop - w.y, hd.p.z - w.z);
      // he turns to see who it is
      const fwd = tmp2.set(0, 0, 1).applyQuaternion(q), yaw = Math.atan2(fwd.x, fwd.z), want = me.held.faceYaw ?? 0, up = tmp.set(0, 1, 0).applyQuaternion(q);
      // held, he swings; he does not spin: a cat's sense of which way is down
      { const tailed = me.held.where === 'tail', sg = tailed ? -1 : 1, k = 15 * m * h * 0.5; body.applyTorqueImpulse({ x: (-up.z * sg * k) - an.x * 1.5 * m * h * 0.5, y: 0, z: (up.x * sg * k) - an.z * 1.5 * m * h * 0.5 }, true); if (up.y * sg < -0.55) body.applyTorqueImpulse({ x: 0, y: 0, z: 9 * m * h * 0.5 }, true); }
      if (Math.abs(up.y) > 0.35) body.applyTorqueImpulse({ x: 0, y: (wrap(want - yaw) * 3.2 - an.y * 0.5) * m * h * Math.sign(up.y) * 0.5, z: 0 }, true);
    } else if (me.mode === 'air' && !me.clutch) {
      if (me.righting) { const up = tmp.set(0, 1, 0).applyQuaternion(q.set(...Object.values(body.rotation()))), an = body.angvel(); body.applyTorqueImpulse({ x: (-up.z * 9 - an.x) * m * h * 0.35, y: -an.y * m * h * 0.3, z: (up.x * 9 - an.z) * m * h * 0.35 }, true); }
    }
  };

  /** Once a frame, after physics: the limbs, the pose, the face. */
  me.update = (dt, view) => {
    me.t += dt; me.age += dt;
    const before = tmp2.copy(p0).clone();
    read();
    if (me.mode === 'self') me.vel.lerp(p0.clone().sub(before).multiplyScalar(1 / Math.max(dt, 0.004)), 0.4); else { const v = body.linvel(); me.vel.set(v.x, v.y, v.z); }
    const an = body.angvel(); av.set(an.x, an.y, an.z);
    if (me.rise) { me.rise.t += dt; if (me.rise.t >= me.rise.d) me.rise = null; }
    const sp = me.vel.length(), up = V(0, 1, 0).applyQuaternion(q);
    me.upright = up.y;
    if (me.t > me.blinkAt) { me.blinkAt = me.t + 1.4 + Math.random() * 4; me.blinkT = 0; }
    me.blinkT = (me.blinkT ?? 1) + dt; me.blink = me.blinkT < 0.16 ? Math.sin((Math.PI * me.blinkT) / 0.16) : 0;

    // ---- what the pose wants
    let face = me.face, p, limp = 0, stiffTail = 60;
    const T0 = me.t;
    const tailRest = TAIL.map((v) => v.clone());
    if (me.act) {
      // his own doing: the activity gives the pose
      const a = me.act(me.age, dt) ?? {};
      face = a.face ?? me.face; p = direction(face);
      Object.assign(p, { x: 0, y: 0, z: 0, yaw: 0, tilt: 0 }, a.pose ?? {});
      if (!a.pose?.paws && face !== 'Delighted' && face !== 'Panic') p.paws = [[-0.5, 1.12, 0.52], [0.5, 1.12, 0.52]];
      if (a.tail) a.tail.forEach((v, i) => tailRest[i + 1].set(...v));
      else { const s = Math.sin(T0 * 1.7) * 0.16; tailRest[3].x += s; tailRest[4].x += s * 1.7; tailRest[4].y += Math.sin(T0 * 2.3) * 0.12; }
      p.pace = a.pose?.pace ?? me.pace; p.step = a.pose?.step ?? me.step;
      if (me.pace > 0.1) { tailRest[1].set(0, 1.1, -0.75); tailRest[2].set(0.1 * Math.sin(T0 * 6), 1.0, -1.35); tailRest[3].set(0.22 * Math.sin(T0 * 6 - 0.6), 1.05, -1.8); tailRest[4].set(0.34 * Math.sin(T0 * 6 - 1.2), 1.22, -2.15); p.lean = 1.08 * me.pace; p.crouch = 0.42 * me.pace + 0.1; p.pitch = 0.28; }
    } else if (me.mode === 'held') {
      const h = me.held; h.t += dt; h.top = Math.max(h.top, sp); h.still = sp < 1.6 ? h.still + dt : 0;
      const swing = sp > 7.5, over = up.y < -0.15;
      face = h.t < 0.28 && me.grabs < 4 ? 'Panic' : swing ? 'Delighted' : over ? (h.still > 1.2 ? 'Annoyed' : 'Confused') : h.still > 5.5 ? 'Concentrating' : h.still > 2.2 ? (me.mood > 0.55 ? 'Content' : 'Annoyed') : h.t < 1.2 ? (me.mood > 0.5 ? 'Almost laughing' : 'Suspicious') : me.mood > 0.4 ? 'Almost laughing' : 'Curious';
      p = direction(face); limp = swing ? 0.75 : 0.9;
      const k = Math.sin(T0 * 9);
      if (over && h.still > 1.2) { p.paws = [[0.26, 1.42, 0.62], [-0.24, 1.34, 0.7]]; limp = 0.1; } // arms folded, upside down
      else if (swing) { p.paws = [[-1.0, 1.9 + 0.2 * k, 0.3], [1.0, 1.9 - 0.2 * k, 0.3]]; }
      else if (h.still > 5.5) { p.paws = [[-0.2, 1.52, 0.72 + 0.03 * k], [0.2, 1.5 + 0.03 * Math.sin(T0 * 5), 0.74]]; limp = 0; p.pitch = 0.3; } // gets on with something
      else if (h.still > 2.2 && face === 'Annoyed') { p.paws = [[0.26, 1.42, 0.62], [-0.24, 1.34, 0.7]]; limp = 0.1; }
      else { p.paws = [[-0.62, 1.05, 0.42], [0.62, 1.05, 0.42]]; }
      const kick = h.t < 0.7 || swing ? 0.3 * Math.sin(T0 * 13) : 0.05 * Math.sin(T0 * 2);
      p.feet = [[-0.25, 0.02, 0.05 + kick], [0.25, 0.02, 0.05 - kick]];
      p.crouch = 0; p.lean = 0.02; stiffTail = 22;
      if (h.still > 2.6 && face === 'Content') { tailRest[2].set(-0.7, 0.85, 0.1); tailRest[3].set(-0.45, 1.0, 0.62); tailRest[4].set(0.1, 1.08, 0.78); stiffTail = 60; } // his tail round himself
    } else if (me.mode === 'air') {
      me.air += dt;
      const fast = sp > 9;
      face = me.clutch ? (me.held ? 'Suspicious' : 'Almost laughing') : me.air < 0.22 && me.flings < 3 ? 'Panic' : 'Delighted';
      p = direction(face); limp = 0.5;
      const k = Math.sin(T0 * 14);
      if (me.trick === 1 && fast) { p.paws = [[-0.3, 0.8, 0.8], [0.3, 0.8, 0.8]]; p.feet = [[-0.3, 0.6, 0.55], [0.3, 0.6, 0.55]]; p.crouch = 1; p.lean = 0.5; limp = 0.1; } // a ball
      else if (me.trick === 2) { p.paws = [[-0.5, 0.9, -0.3], [0.45, 2.5, 0.5]]; p.feet = [[-0.25, -0.05, -0.35], [0.25, -0.05, -0.3]]; limp = 0.15; } // one fist out
      else { p.paws = [[-1.05, 1.75 + 0.22 * k, 0.35], [1.05, 1.75 - 0.22 * k, 0.35]]; p.feet = [[-0.36, 0.1, 0.25 * k], [0.36, 0.1, -0.25 * k]]; }
      stiffTail = 26;
    } else { // down: however he landed
      face = me.landFace ?? 'Confused'; p = direction(face); limp = 0.85;
      p.paws = [[-0.95, 1.1, 0.35], [0.95, 1.1, 0.35]]; p.feet = [[-0.42, 0.2, 0.42], [0.42, 0.2, 0.42]]; p.crouch = 0.4; stiffTail = 18;
    }
    if (me.clutch) {
      const pt = me.clutchPoint(), l = into(pt), k = me.clutch.paw;
      p.paws[k] = [l.x, l.y, l.z]; if (me.clutch.t > 0.4) p.paws[1 - k] = [l.x * 0.7, l.y - 0.1, l.z];
      me.clutch.t += dt; face = me.held ? (me.held.stretch > 1 ? 'Annoyed' : 'Suspicious') : 'Almost laughing';
    } else if (me.reach) { const l = into(me.reach.point); p.paws[me.reach.paw] = [l.x, l.y, l.z]; face = 'Curious'; }
    if (me.taken && me.mode !== 'self') { const k = me.taken.paw; p.paws[k] = [k ? 0.35 : -0.35, 1.4, 0.75]; }

    // ---- the head: toward what has his attention, and thrown about by what the body does
    const la = me.reach?.point ?? me.lookAt;
    if (la && !me.act?.blind) {
      const l = into(la).sub(V(0, 2.25, 0)), turn = Math.atan2(l.x, l.z), pit = -Math.atan2(l.y, Math.hypot(l.x, l.z));
      if (Math.abs(turn) < 2.2) { p.turn = clamp(turn, -1.15, 1.15) * 0.85; p.gaze = clamp(turn * 1.3, -1, 1); p.pitch = clamp(pit, -0.65, 0.7) + (p.lean ?? 0) * 0; }
    }
    const loc = av.clone().applyQuaternion(qi);
    if (me.mode !== 'self') { p.turn = clamp(p.turn - loc.y * 0.07, -1.2, 1.2); p.pitch = clamp(p.pitch - loc.x * 0.05, -0.8, 0.8); p.roll = clamp(p.roll - loc.z * 0.06, -0.6, 0.6); }
    me.sm ??= { turn: p.turn, pitch: p.pitch, roll: p.roll, gaze: p.gaze, lean: p.lean, crouch: p.crouch };
    const sm = me.sm, hr = me.mode === 'self' ? 9 : 14;
    for (const k of ['turn', 'pitch', 'roll', 'lean', 'crouch']) { sm[k] += (p[k] - sm[k]) * damp(k === 'turn' || k === 'pitch' ? hr : 11, dt); p[k] = sm[k]; }
    sm.gaze += (p.gaze - sm.gaze) * damp(22, dt); p.gaze = sm.gaze; // eyes arrive first
    p.blink = Math.max(p.blink ?? 0, me.act?.eyes === 0 ? 0 : me.blink);

    // ---- the points on springs
    const wind = me.vel;
    for (let i = 0; i < 2; i++) {
      const o = paws[i], tgt = out(...p.paws[i]), gripped = (me.clutch && (me.clutch.paw === i || me.clutch.t > 0.4)) || (me.reach?.paw === i);
      o.k = gripped ? 900 : 60 + (1 - limp) * 520; o.c = gripped ? 50 : 7 + (1 - limp) * 30; o.g = limp * 1.1;
      spring(o, dt, tgt, wind); tether(o, out(...o.root.toArray()), o.len);
      const l = into(o.p); p.paws[i] = [l.x, l.y, l.z];
    }
    if (p.feet || me.mode !== 'self') {
      p.feet ??= [[-0.265, 0.121, 0], [0.265, 0.121, 0]];
      for (let i = 0; i < 2; i++) { const o = feet[i]; o.k = 60 + (1 - limp) * 520; o.c = 7 + (1 - limp) * 30; o.g = limp * 0.9; spring(o, dt, out(...p.feet[i]), wind); tether(o, out(...o.root.toArray()), o.len); const l = into(o.p); p.feet[i] = [l.x, l.y, l.z]; }
    } else for (const o of feet) o.set = false;
    let root = out(...tailRest[0].toArray());
    const pts = [tailRest[0].clone()];
    tail.forEach((o, i) => {
      o.k = stiffTail * (1 - i * 0.12); o.c = 5.5; o.g = me.mode === 'self' ? 0.15 : 0.75;
      spring(o, dt, out(...tailRest[i + 1].toArray()), wind.clone().multiplyScalar(0.75));
      tether(o, root, o.len);
      const fl = me.floorY ?? -99; if (o.p.y < fl + 0.13) { o.p.y = fl + 0.13; o.v.y = Math.max(0, o.v.y); o.v.multiplyScalar(0.94); }
      if (me.held?.where === 'tail') { const k = (i + 1) / 3.6, a = out(...tailRest[0].toArray()), end = me.held.hand.p.clone().sub(a); if (end.length() > 1.75) end.setLength(1.75); o.p.copy(a).addScaledVector(end, Math.min(1, k)); /* (a tail is only so long) */ if (i === 3) o.p.y += 0.12; o.v.set(0, 0, 0); }
      root = o.p; pts.push(into(o.p));
    });
    p.tailPts = pts;
    for (const o of [...paws, ...feet, ...tail]) if (!isFinite(o.p.x)) { o.set = false; o.v.set(0, 0, 0); }

    p.yaw = 0; p.tilt = 0; p.x = p.y = p.z = 0;
    me.shownFace = face;
    paint(p, face, T0, dt, me.poke);
    if (me.poke && tongue) { const [x, y, z, a, b, c] = me.lick; tongue.position.set(x, y, z); tongue.scale.set(a, b, c); }
    holder.position.copy(p0); holder.quaternion.copy(q);
    if (jet || me.wasJet) { mock.beat = jet && thrust > 0.05 ? 'pilot' : null; mock.kind = jet ? 'flight' : 'work'; mock.age = 0.9; mock.time += dt; dress(); }
    else if (me.wasJet === undefined) { mock.beat = null; mock.kind = 'work'; dress(); }
    me.wasJet = jet;
    jetLight.intensity += ((jet && thrust > 0.05 ? 17 * thrust : 0) - jetLight.intensity) * damp(12, dt);
    jetLight.position.copy(p0).add(V(0, -1.5, 0.2));
    // what he carries
    if (me.taken) { const k = me.taken, w = paws[k.paw].p, m = k.prop.mesh; m.position.copy(w).add(tmp.set(0, 0.12, 0.1).applyQuaternion(q)); m.quaternion.copy(q); }
    const eye = view?.eye?.() ?? null; if (eye) { tmp.copy(eye).sub(p0).setLength(2.6); halo.position.copy(p0).add(tmp).add(V(-0.7, 1.5, 0)); halo.intensity = 9 + clamp((eye.distanceTo(p0) - 14) * 1.7, 0, 26); halo.distance = 7.5 + clamp((eye.distanceTo(p0) - 14) * 0.3, 0, 4); if (me.haloAt) halo.position.copy(me.haloAt); }
    // the soft shadow under him
    const gy = ph.ground(p0.x, p0.y - 0.1, p0.z, STATIC); me.floorY = gy;
    const hg = Math.max(0, p0.y - CY * S - gy), kk = 1.75 * (1 + hg * 0.12);
    shadow.visible = hg < 9; shadow.position.set(p0.x, gy + 0.025, p0.z); shadow.scale.set(kk, 1, kk);
  };
  read();
  return me;
}
