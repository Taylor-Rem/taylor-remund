// @ts-nocheck
// Hands on the bench (an experiment: off until it is switched on). Three ideas, and they are separate.
//   The machine is a toy: roll its wheel, hurry its hoist, ring its bell. Nothing waits on it.
//   The card is the portfolio: whatever is on the bench has a paper card, there at once, that says whose work it is, what
//   it really was, and where the rest is. Every fact on it is read from the published résumé (src/content/resume.json).
//   Patch works here: he can fetch things for you, he rides if you turn the wheel under him, and he has a brake.
import * as T from 'three';
import resume from '../../content/resume.json';
import facts from '../../content/bench-projects.json';
import { titles } from '../works/motion.ts';
import { actions as toys } from '../works/projects.ts';
import { K, AT, W } from './works.ts';
import { BENCH as SAY } from './words.ts';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), pick = (a) => a[Math.floor(Math.random() * a.length)];
const SITE = location.pathname.startsWith('/dev/') ? '' : 'https://taylorremund.com'; // (a copy of this page kept elsewhere still leads home)
const plain = (t) => t.replace(/[*`]/g, ''), first = (t) => plain(t).split(/(?<=[.])\s+(?=[A-Z])/)[0];
const LEFT_OUT = ['Patchlamp']; // (retired since; its published words still say otherwise, and the new ones are Taylor's to write)
const slug = (t) => 'p-' + t.toLowerCase().replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const cards = resume.projects.entries.filter((e) => !LEFT_OUT.includes(e.title.text)).map((e) => {
  const b = Object.values(facts.projects ?? {}).find((q) => q.resume === e.title.text), work = e.label.text === 'Work';
  return { key: slug(e.title.text), title: e.title.text, sub: e.subtitle.text, kind: work ? 'work' : 'own', stamp: work ? 'Taylor’s work · Kingsley Management Corporation' : `Taylor’s · ${e.label.text}`, line: first(e.paragraphs[0].text), tags: (e.tags ?? []).map((t) => t.text), anchor: b?.anchor, links: (e.links ?? []).filter((l) => l.href && !/patchlamp\.com|youtube/.test(l.href)).map((l) => ({ href: l.href.startsWith('/') ? SITE + l.href : l.href, text: /github/.test(l.href) ? 'Its code' : 'How it was done' })) };
});
// what is on the machine: one of these is Taylor's work, one is Patch's, and two have no published words yet
export const TRAYS = [
  { key: 'wren', title: titles[0], kind: 'patch', stamp: 'Patch’s · not a project of Taylor’s', line: SAY.wren },
  { ...cards.find((c) => c.title === 'Ledger Management System'), tray: 1 },
  { key: 'guns', title: titles[2], kind: 'blank', stamp: 'Taylor’s · card to be written', line: SAY.blank },
  { key: 'council', title: titles[3], kind: 'blank', stamp: 'Taylor’s · card to be written', line: SAY.blank },
];

export function bench(E, ui) {
  const { works: X, patch: P, mind: M, you, c, ph, phone, say, props } = E, r = X.r, D = X.D, snd = () => E.sound, A = M.acts, { wait, face: turn, at, sit, go, hop, eyeYaw } = M;
  const me = { on: false, card: null, rolled: [], drag: null, side: W(-6.4, 4.2, 0) }; E.bench = me;
  const HUB = W(0, 4.3, 2.5), LEVER = W(-6.2, 8.6, 1.2);

  // ---- the card
  ui.insertAdjacentHTML('beforeend', '<aside id="docket" hidden aria-live="polite"></aside>');
  const el = ui.querySelector('#docket'), h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const close = () => { const b = h('button', 'x', 'Put it back'); b.onclick = () => me.show(null); return b; };
  /** The card for a thing: a tray's number, a card, or 'all' for the drawer of them. */
  me.show = (what) => {
    me.card = what; if (what === null) { el.hidden = true; return; } el.replaceChildren(); el.hidden = false; el.className = '';
    if (what === 'all') {
      el.classList.add('all');
      el.append(h('h2', '', 'In the drawers'), close()); const list = (name, items) => { if (!items.length) return; el.append(h('p', 'stamp', name)); const u = h('ul', 'index'); for (const i of items) { const b = h('button'), l = h('li'); b.append(h('b', '', i.title), h('span', '', i.sub ?? '')); b.onclick = () => me.show(i.tray ?? i); l.append(b); u.append(l); } el.append(u); };
      list('Taylor’s work · Kingsley Management Corporation', cards.filter((q) => q.kind === 'work').map((q) => (q.title === TRAYS[1].title ? TRAYS[1] : q))); list('Taylor’s own', cards.filter((q) => q.kind === 'own')); const a = h('a', '', 'The whole résumé'); a.href = SITE + '/resume/'; a.target = '_blank'; a.rel = 'noopener'; const n = h('nav'); n.append(a); el.append(n); el.scrollTop = 0; return; }
    const id = typeof what === 'number' ? what : what.tray ?? -1, k = id >= 0 ? TRAYS[id] : what; el.classList.add(k.kind);
    el.append(h('p', 'stamp', k.stamp), h('h2', '', k.title)); if (k.sub) el.append(h('p', 'sub', k.sub)); el.append(h('p', '', k.line));
    if (k.tags?.length) { const u = h('ul', 'tags'); k.tags.slice(0, 6).forEach((t) => u.append(h('li', '', t))); el.append(u); }
    if (id >= 0) { const coming = X.turning() && (D.kind === 'hoist' ? r.requested === id : D.motor !== null && r.decks[((Math.round(D.motor) % 2) + 2) % 2] === id), p = h('p', 'toy', coming ? SAY.coming : k.kind === 'work' ? SAY.toy : ''), b = h('button', '', r.current === id && !X.turning() ? toys[id] : 'Bring it up'); b.onclick = () => { if (r.current === id && !X.turning()) me.toy(); else if (!me.bring(id)) snd().play('tin', 0.3, HUB); }; if (!coming) p.append(b); el.append(p); }
    const n = h('nav'); if (k.kind === 'work' || k.kind === 'own') for (const l of [...k.links, { href: `${SITE}/resume/#${k.anchor && !SITE ? k.anchor : 'projects'}`, text: 'The full entry' }]) { const a = h('a', '', l.text); a.href = l.href; a.target = '_blank'; a.rel = 'noopener'; n.append(a); }
    const all = h('button', '', 'The other drawers'); all.onclick = () => me.show('all'); n.append(all); el.append(n, close()); el.scrollTop = 0;
  };
  const again = () => { if (typeof me.card === 'number' && !el.hidden) { const y = el.scrollTop; me.show(me.card); el.scrollTop = y; } };
  me.toy = () => { X.play(); snd().play(['spring', 'coin', 'creak', 'ding'][r.current] ?? 'tok', 0.6, HUB); say('toy', r.current); };
  me.bring = (id, who) => { if (!me.on || me.desired === false) return false; const ok = X.want(id, who); if (ok) { snd().play('ding', 0.4, LEVER); again(); } else if (r.brake) judder(); return ok; };
  const judder = () => { snd().play('tin', 0.7, HUB); you.shake = Math.max(you.shake, 0.25); say('braked'); };

  // ---- what a hand can take hold of
  const spots = {}; X.g.updateWorldMatrix(true, true); X.g.traverse((o) => { const n = o.userData.action; if (['wheel', 'bell', 'file'].includes(n) && !spots[n]) { spots[n] = o.getWorldPosition(V()); spots[n].y += n === 'wheel' ? 0.42 : 0.1; } });
  const ray = new T.Raycaster(), box = new T.Box3(), hitAt = V(), RAY = new T.Ray();
  const hit = (a, b, d, e, f, g) => { box.min.set(a, b, d); box.max.set(e, f, g); return RAY.intersectBox(box, hitAt) ? hitAt.distanceTo(RAY.origin) : Infinity; };
  me.over = () => {
    if (!me.on || you.walk || you.want !== 1 || you.travelling() || Math.abs(you.turned()) > 1.2) return null; for (const n in spots) { const s = you.project(spots[n]); if (s.z < 1 && Math.hypot(s.x - you.px[0], s.y - you.px[1]) < Math.max(20, 0.4 * you.pxPerUnit(spots[n]))) return { what: n, press: (e) => press(n, e) }; }
    ray.setFromCamera(you.ndc, c.cam); RAY.origin.copy(ray.ray.origin).sub(AT).divideScalar(K); RAY.direction.copy(ray.ray.direction); let best = null, bd = 1e9; const f = r.frame();
    f.pos.forEach((q, i) => { const d = hit(q[0] - 2.75, q[1] - 0.1, q[2] - 1.9, q[0] + 2.75, q[1] + 1.25, q[2] + 1.95); if (d < bd) { bd = d; best = { tray: i, moving: D.kind === 'hoist' && f.owners[i] === 'Hoist' }; } });
    { const d = hit(-8.6, 0.8, 1.2, -4.6, 6.2, 1.9); if (d < bd) { bd = d; best = { what: 'drawers' }; } }
    if (!best) { const d = Math.min(hit(-3.9, 0.4, -3.4, -2.9, 8.4, 3.4), hit(2.9, 0.4, -3.4, 3.9, 8.4, 3.4), hit(-3.4, 0.5, -2.4, 3.4, 8, 2.4)); if (d < bd) best = { what: 'rim' }; }
    return best && { ...best, grab: best.what === 'rim' || best.moving, press: (e) => press(best.what ?? 'tray', e, best) }; };
  // a press is a tap, a roll of the wheel (up or down), a pull on the hoist, or, sideways, only a turn of the head
  const press = (n, e, b = {}) => { me.used = true; const onWheel = n === 'rim' || (n === 'tray' && r.decks.includes(b.tray)); me.drag = { n, b, x: e.clientX, y: e.clientY, y0: e.clientY, x0: e.clientX, moved: false, onWheel, roll: false, phi: 0 }; if (b.moving || (X.turning() && !onWheel)) hurry(true); };
  const hurry = (v) => { D.rate = v ? 2.4 : 1; };
  /** Where along its rail the hoist's hook comes nearest to the pointer; where the hook stands still it works by itself. */
  const rail = () => { const c0 = r.elapsed, old = c0; let bc = c0, bd = 1e9; const w = V(); const h0 = r.frame().hook; r.elapsed = Math.min(18.9, c0 + 0.12); const h1 = r.frame().hook; r.elapsed = old; if (Math.hypot(h1[0] - h0[0], h1[1] - h0[1]) < 0.02) return c0 + 0.5; for (let k = -16; k <= 16; k++) { const q = Math.min(18.99, Math.max(0.2, c0 + k * 0.1)); r.elapsed = q; const hk = r.frame().hook, s = you.project(w.set(hk[0], hk[1], hk[2]).multiplyScalar(K).add(AT)), d = Math.hypot(s.x - you.px[0], s.y - you.px[1]) + Math.abs(k) * 0.4; if (d < bd) { bd = d; bc = q; } } r.elapsed = old; return bc; };
  me.move = (e) => { const d = me.drag; if (!d) return false; const dy = e.clientY - d.y0, dx = e.clientX - d.x0;
    if (!d.moved && Math.hypot(dx, dy) > 9) { d.moved = true; if (d.b.moving) { d.haul = true; hurry(false); } else if (d.onWheel && Math.abs(dy) >= Math.abs(dx) * 0.8) { if (r.brake) { judder(); me.drag = null; return true; } const k = X.take(); if (k === 'wheel') { d.roll = true; d.phi = D.phi; d.y0 = e.clientY; D.motor = null; D.grab = D.phi; D.seat = false; roll(); } } else { me.drag = null; hurry(false); return 'look'; } }
    if (d.roll) D.grab = d.phi - ((e.clientY - d.y0) / (you.pxPerUnit(HUB) * 1.75 * Math.PI)) * 1.35;
    return true; };
  me.up = (e) => { const d = me.drag; if (!d) return false; me.drag = null; hurry(false); if (d.roll || d.haul) { D.grab = null; if (d.haul) D.motor = D.who === 'left' ? null : D.motor; return true; } if (!d.moved) tap(d.n, d.b); return true; };
  const tap = (n, b) => {
    if (n === 'bell') { r.ring(); snd().play('ding', 0.9, spots.bell); say('loud', { at: spots.bell, v: 0.5 }); me.rings = (me.rings ?? []).filter((t) => E.time - t < 6); me.rings.push(E.time); if (me.rings.length === 3 && P.mode === 'self' && phone.met && !M.asleep) phone.his(pick(SAY.bell)); return; }
    if (n === 'wheel' && r.brake) { X.brake(false); if (D.kind === 'hoist' && X.turning()) D.motor = 19; snd().play('thud', 0.8, LEVER); say('released'); return; }
    if (n === 'wheel') return void me.bring(r.decks[1 - r.active]); if (n === 'file') return void me.bring(r.shelves.find((q) => q >= 0));
    if (n === 'drawers') { snd().play('wood', 0.4, W(-6.5, 4, 1.9)); return me.show('all'); }
    if (n === 'tray') { me.show(b.tray); if (b.tray === r.current && !X.turning()) me.toy(); else me.bring(b.tray); } };

  // ---- the bed goes round, and what is on it goes with it: his spring, and sometimes him
  const riders = []; let him = null, top0 = 0, next = null; // (what he does about it waits for the next frame: it may be he who turned it)
  const bedAt = (i, v = V()) => { const b = r.frame().beds[i]; return v.set(b[0], b[1], b[2]).multiplyScalar(K).add(AT); };
  const onBed = (p, up = 2.4) => { const a = W(-3.4, 7.2, -2.4), b = W(3.4, 7.6, 2.4); return p.x > a.x && p.x < b.x && p.z > a.z && p.z < b.z && p.y > a.y - 0.4 && p.y < b.y + up; };
  X.say = (n, d) => {
    if (n === 'tick') { snd().play('tok', Math.min(0.5, 0.12 + d * 0.3), HUB); return; } if (n === 'unpinned') { snd().play('wood', 0.5, HUB); return; } if (n === 'clunk') { snd().play('thud', 0.8, HUB); snd().play('tin', 0.35, HUB); return; }
    if (n === 'turning' && D.kind === 'wheel') { E.solids.cols.bed?.setEnabled(false); top0 = r.active; const a = bedAt(top0);
      for (const o of props.list) if (!o.carried && !o.ride && onBed(o.body.translation(), 1.6)) { const t = o.body.translation(); o.ride = { bed: top0, off: V(t.x, t.y, t.z).sub(a) }; o.carried = true; o.body.setEnabled(false); riders.push(o); }
      if (P.mode === 'self' && onBed(P.feet, 0.6) && !P.jet) { him = { bed: top0, off: P.feet.clone().sub(a) }; next = 'ride'; } }
    if (n === 'turning' && D.kind === 'hoist' && P.mode === 'self' && onBed(P.feet, 0.6)) next = 'offbed';
    if (n === 'seated') { E.solids.cols.bed?.setEnabled(true); for (const o of [...riders]) if (o.ride.bed === r.active) { riders.splice(riders.indexOf(o), 1); o.ride = null; o.carried = false; o.shadowY = undefined; o.body.setEnabled(true); const p = o.mesh.position; o.body.setTranslation({ x: p.x, y: p.y + 0.04, z: p.z }, true); o.body.setLinvel({ x: 0, y: 0, z: 0 }, true); }
      if (me.used && (me.card !== null || D.who === 'you') && me.card !== 'all') me.show(r.current); say('seated', r.current); } };
  const roll = () => { me.rolled = me.rolled.filter((t) => E.time - t < 50); me.rolled.push(E.time); say('roll'); };
  function* toDesk() { if (onBed(P.feet, 0.6) && !X.turning()) { yield* hop(M.places.desk.at, 0.7, 0.4); M.on = 'desk'; } else yield* go('desk'); }
  A.ride = { once: true, *run() { M.tool(null); const v = V(), bedNow = () => him && bedAt(him.bed, v).add(him.off); P.act = at('Suspicious', sit()); P.lookAt = c.cam.position; snd().speak('huh', 0.7, P.feet);
    let low = 0; for (;;) { const dt = yield; if (!him) break; P.feet.copy(bedNow()); if (X.turning() && D.kind === 'wheel') { low = 0; P.act = at(Math.abs(D.v) > 1.1 ? 'Panic' : 'Suspicious', sit(Math.abs(D.v) > 1.1 ? { paws: [[-0.8, 1.9, 0.4], [0.8, 1.9, 0.4]] } : { turn: 0.1 })); continue; } if (him.bed === r.active) break; low += dt; P.act = at('Resigned', sit({ pitch: 0.05 })); if (low > 2.6) break; }
    const under = him && him.bed !== r.active; him = null; M.on = under ? null : 'bed';
    if (under) { const out = W(0.4, 0, 6.6); yield* hop(V(out.x, ph.ground(out.x, -1, out.z), out.z), 0.5, 0.5); P.act = at('Annoyed', { paws: [[0.26, 1.42, 0.62], [-0.24, 1.34, 0.7]] }); yield* wait(1.1); }
    if (me.rolled.length >= 3 && !r.brake) return M.start('brake'); P.lookAt = null; if (!under) yield* wait(0.5, at('Rest', {})); if (M.left?.name !== 'work') M.left = { name: 'work', args: {}, at: E.time };
  }, leave() { him = null; } };
  A.offbed = { once: true, *run() { yield* hop(M.places.desk.at, 0.7, 0.4); M.on = 'desk'; yield* turn(1.4, 0.2); P.act = at('Curious', {}); while (X.turning() && D.motor !== null) yield* wait(0.3); yield* wait(0.8, at('Satisfied', {})); } };
  A.brake = { once: true, *run() { yield* toDesk(); yield* turn(eyeYaw(), 0.2); P.lookAt = c.cam.position; P.act = at('Annoyed', {}); yield* wait(0.7); while (X.turning()) yield* wait(0.2); P.act = at('Satisfied', { paws: [[-0.35, 1.0, 0.5], [0.5, 1.2, 0.95]] }); X.brake(true); me.rolled = []; snd().play('thud', 1, LEVER); snd().play('zip', 0.4, LEVER); yield* wait(0.8); if (phone.met) phone.his(pick(SAY.brake)); yield* wait(1.4); P.lookAt = null; M.left = { name: 'work', args: {}, at: E.time }; } };
  { const up0 = M.places.bed.up; M.places.bed.up = function* () { yield* up0Safe(up0); }; }
  function* up0Safe(up0) { if (!X.turning()) return yield* up0(); yield* go('desk'); P.act = at('Resigned', { paws: [[0.26, 1.42, 0.62], [-0.24, 1.34, 0.7]] }); P.lookAt = HUB; let t = 0; while (X.turning() && t < 30) t += yield; P.lookAt = null; yield* hop(M.places.bed.at, 0.8, 0.5); }

  // ---- asked for by telephone: the card at once, and he goes and works the machine
  A.operate = { once: true, *run(m, { id }) {
    me.job = id; if (r.brake) X.brake(false); yield* toDesk(); yield* turn(0.5, 0.2); P.lookAt = LEVER; P.act = at('Concentrating', { lean: 0.2, paws: [[-0.4, 1.0, 0.5], [0.45, 1.5, 0.95]] }); yield* wait(0.45);
    while (me.on && (r.current !== id || X.turning())) { if (!X.turning() || D.motor === null) me.bring(id, 'patch'); D.who = 'patch'; P.act = (a) => ({ face: 'Concentrating', pose: { lean: 0.25 + 0.06 * Math.sin(a * 7), paws: [[-0.3 + 0.2 * Math.sin(a * 7), 1.25, 0.95 + 0.15 * Math.cos(a * 7)], [0.45, 1.5, 0.95]] } }); P.lookAt = HUB; yield* wait(0.25); }
    me.job = null; P.lookAt = c.cam.position; yield* turn(eyeYaw(), 0.2); P.act = at('Satisfied', { paws: [[-0.75, 1.5, 0.5], [0.4, 1.0, 0.5]] }); snd().speak('proud', 0.7, P.feet); X.play(); yield* wait(1.6); P.lookAt = null;
  }, leave() { if (me.job != null) { const mid = X.turning() && D.who === 'patch'; if (mid) { D.who = 'left'; X.letGo(); } me.owed = { id: me.job, t: 0, mid }; } me.job = null; } };
  const NAMES = [[1, /ledger|payment|rebounce/], [2, /guns|war ?game/], [3, /council|\bvote/], [0, /wren|spring loaded|(show|bring|see|get).*bird/]];
  me.read = (l) => { if (!me.on) return null; for (const [id, t] of NAMES) if (t.test(l)) return { do: 'project', id }; const q = cards.find((k) => l.includes(k.title.toLowerCase().split(' ').slice(0, 2).join(' ')) || l.includes(k.title.toLowerCase())); if (q) return { do: 'project', card: q }; if (/project|portfolio|r[ée]sum[ée]|\bcv\b|taylor.*(make|made|build|built|do\b|work)|what.*taylor|real (work|thing)/.test(l) && !/who made|made you/.test(l)) return { do: 'project', all: true }; return null; };
  me.reply = (q) => { me.used = true; if (q.all) { phone.his(pick(SAY.all)); me.show('all'); return null; } if (q.card) { phone.his(pick(SAY.drawer)); me.show(q.card); return null; }
    phone.his(SAY.trays[q.id]); me.show(q.id); if (q.id === r.current && !X.turning()) { me.toy(); return null; } if (X.turning() && D.kind === 'hoist' && r.requested !== q.id) { phone.his(SAY.midair); return null; } if (X.turning() && D.kind === 'hoist' && D.motor !== null) return null; return { act: 'operate', args: { id: q.id } }; };

  E.extra.push((dt) => {
    if (me.desired !== undefined) settle();
    if (!me.on) return;
    if (next) { const n = next; next = null; if (P.mode === 'self') M.ask(n, {}, true, 'bench'); else him = null; }
    for (const o of riders) { bedAt(o.ride.bed, o.mesh.position).add(o.ride.off); }
    if (me.drag?.haul && D.kind === 'hoist') D.grab = rail();
    // he was taken from the lever in the middle of it: it hangs there until somebody finishes
    if (me.owed) { if (!X.turning() && r.current === me.owed.id) { if (phone.met) phone.his(pick(SAY.finished)); me.owed = null; } else if (P.mode === 'self' && !E.carry.holding && !['recover', 'operate', 'ride', 'call', 'coffee'].includes(M.cur?.name)) { me.owed.t += dt; if (me.owed.t > 2.5) { const id = me.owed.id; me.owed = null; M.ask('operate', { id }, true, 'bench'); } } }
    const now = X.turning(); if (now !== me.was) { me.was = now; again(); }
  });
  // switched on or off: never in the middle of a turn (what is moving is brought to rest first)
  const settle = () => { const v = me.desired; if (v === me.on) { me.desired = undefined; return; } if (X.turning()) { if (!v) { if (r.brake) X.brake(false); me.drag = null; me.owed = null; D.grab = null; if (D.kind === 'hoist') { D.motor = 19; D.rate = 2.4; } } return; } me.desired = undefined; me.on = v; if (!v && r.brake) X.brake(false); X.setLive(v); };
  me.set = (v) => { me.desired = v; if (!v) me.show(null); ui.querySelector('#cards').hidden = !v; settle(); };
  return me;
}
