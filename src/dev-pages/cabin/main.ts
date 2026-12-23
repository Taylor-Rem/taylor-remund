// @ts-nocheck
// The cabin, and Patch who lives in it: the loop that ties it together.
import './style.css';
import * as T from 'three';
import { cabin, F, FB, LOFT } from './cabin.ts';
import { physics, STATIC, H } from './phys.ts';
import { props as makeProps } from './props.ts';
import { patch as makePatch, S, CY, ease } from './patch.ts';
import { works as makeWorks, worksSolids, W } from './works.ts';
import { visitor, PLACES, zoneOf } from './hand.ts';
import { carry } from './carry.ts';
import { mind } from './mind.ts';
import { sound } from './sound.ts';
import { box, paint } from '../works/metal.ts';
import { invent } from './invent.ts';
import { phone } from './phone.ts';
import { hello } from './hello.ts';
import { walking } from './walk.ts';
import { bench } from './bench.ts';
import { mountSkyControl, hourText, presentationFromUrl } from '../world/sky-control.ts';

const q = new URLSearchParams(location.search), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.querySelector('canvas'), ui = document.getElementById('ui');
ui.insertAdjacentHTML('beforeend', '<div id="load">Putting a log on…</div>');
const c = await cabin(canvas, { low: q.has('low'), reduced, ...presentationFromUrl(location.search, { hour: 20.2, weather: 'snow' }) });
const ph = await physics();
for (const b of c.boxes) { if (b.c) ph.solid(b.half, b.c, b.yaw, b); else ph.solid(b.max.map((v, i) => (v - b.min[i]) / 2), b.max.map((v, i) => (v + b.min[i]) / 2), 0, b); }
const E = { c, ph, V, T, reduced, q, time: 0, bus: new Map(), log: [], S, CY, ease, W, F, FB, LOFT, STATIC };
window.E = E;
E.on = (n, f) => { (E.bus.get(n) ?? E.bus.set(n, []).get(n)).push(f); };
E.say = (n, d) => { if (E.log.length > 400) E.log.shift(); E.log.push([+E.time.toFixed(2), n]); for (const f of E.bus.get(n) ?? []) f(d); for (const f of E.bus.get('*') ?? []) f(n, d); };
E.props = makeProps(c, ph);
E.you = visitor(c, ph, canvas);
E.patch = await makePatch(c, ph, E.props, E.say);
E.works = makeWorks(c, E.patch.model);
E.solids = worksSolids(ph);
// the bench's own lamp, on the machine
{ const L = c.stage.lights; try { L.setBulb([-1.2, 7.2, 6.4], [0.3, -1.4, -1.4]); L.setLamp?.({ level: 1 }); } catch (e) { console.warn(e); } }
{ const a = new T.PointLight(0xffc98f, 95, 17, 1.7); a.position.set(-3.2, 4.4, 4.2); c.scene.add(a); const b = new T.PointLight(0xffb56b, 46, 13, 1.7); b.position.set(4.6, 2.2, 4.4); c.scene.add(b); E.benchLights = [a, b]; }
E.patch.stand(W(-0.35, 7.71, -1.089), 0.1, 0);
E.zone = zoneOf;
E.sound = sound(E);
E.carry = carry(E, canvas);
E.extra = [];
ph.step(); ph.hits.length = 0; // (rays see nothing until the engine has taken one step)
mind(E);

// ---- what things sound like when they meet, and who hears it
const LOUD = { coin: 9, book: 26, wood: 34, clay: 10, tin: 26, tok: 10, soft: 26, spring: 7 };
E.hits = (list) => {
  for (const [a, b, f] of list) {
    const o = a?.kind === 'prop' ? a.prop : b?.kind === 'prop' ? b.prop : null, l = a?.kind === 'lamp' ? a.lamp : b?.kind === 'lamp' ? b.lamp : null, p = a?.kind === 'patch' || b?.kind === 'patch', other = a?.kind === 'solid' ? a : b?.kind === 'solid' ? b : null;
    if (o) { if (E.time - (o.rang ?? -9) < 0.07 || E.time < 1.2) continue; const v = o.body.linvel(), sp = Math.hypot(v.x, v.y, v.z), k = Math.min(1.1, f / (LOUD[o.sound] * 14)); if (sp < 0.5 || k < 0.04) continue; o.rang = E.time; if (sp > 1.2) { if (!o.touched || E.time - o.touched > 0.5) o.touched = E.time; if (p) o.by = 'patch'; } const t = o.body.translation(), at = V(t.x, t.y, t.z); E.sound.play(o.sound, k, at); if (k > 0.35) E.say('loud', { at, v: k, prop: o }); }
    if (l && E.time - (l.rang ?? -9) > 0.15) { l.rang = E.time; const t = l.body.translation(); E.sound.play('glass', Math.min(0.9, f / 500), V(t.x, t.y, t.z)); }
    if (p && other && E.patch.mode !== 'self' && E.time - (E.bump ?? -9) > 0.12) { const k = Math.min(1.2, f / 900); if (k > 0.06) { E.bump = E.time; const at = E.patch.pos(); E.sound.play(other.soft ? 'soft' : other.works ? 'tin' : 'thud', k, at); if (k > 0.4) { E.you.shake = Math.min(1, E.you.shake + k * 0.5); E.say('loud', { at, v: k }); } E.say('bump', { at, k, on: other }); } }
  }
};
// the piano: whatever comes down on the keys plays them
E.keys = new Map();
E.after = () => {
  const B = E.mind.keysBox, test = (id, t, v, r) => { const in_ = t.x > B.x[0] && t.x < B.x[1] && t.z > B.z[0] && t.z < B.z[1] && t.y - r < B.y + 0.2 && t.y > B.y - 0.5; const was = E.keys.get(id); if (in_ && !was && v.y < 1.5) { E.keys.set(id, true); const n = E.mind.noteAt(t.z), k = Math.min(0.9, 0.25 + Math.hypot(v.x, v.y, v.z) * 0.05), p = V(t.x, t.y, t.z); const big = r > 0.5; for (const d of big ? [-9, -5, -2, 0, 3, 4, 8] : [0, 1]) E.sound.piano(n + d, k * (big ? 0.7 : 0.8), p, Math.random() * 0.03); E.say('chord', { id, at: p }); E.say('loud', { at: p, v: 0.9 }); } else if (!in_ && was) E.keys.delete(id); };
  if (E.patch.mode !== 'self') { const t = E.patch.body.translation(); test('patch', t, E.patch.vel, 0.7); }
  for (const o of E.props.list) if (!o.carried && !o.body.isSleeping()) { const t = o.body.translation(); if (t.x < -22 && t.y > LOFT) test(o.id, t, o.body.linvel(), o.r); }
};
// his voice, by what happens to him
E.on('grab', () => { const P = E.patch; E.sound.speak(P.grabs < 3 ? 'huh' : P.mood > 0.5 ? 'chitter' : 'grumble', 0.8, P.pos()); E.sound.play('pop', 0.5, P.pos()); });
E.on('catch', () => { E.sound.speak('proud', 0.9, E.patch.pos()); E.patch.mood = Math.min(1, E.patch.mood + 0.15); });
E.on('fling', (d) => { E.sound.play('whoosh', Math.min(1, d.speed / 18), E.patch.pos()); if (d.speed > 11) E.sound.speak('whee', 0.8, E.patch.pos()); });
E.on('clutch', (k) => { E.sound.play(k.lamp ? 'glass' : 'tok', 0.6, k.point); E.sound.speak('huh', 0.7, k.point); });
E.on('kept', () => {}); E.on('ripped', (k) => { E.sound.play('snap', 0.7, E.patch.pos()); });
E.on('cling', () => E.sound.speak('laugh', 0.7, E.patch.pos()));


invent(E);
if (!q.has('fresh')) E.invent.load();
phone(E, ui);

// ---- a cushion in the face: it flies at the lens, sits there a moment, slides down and falls off
E.pillow = () => { const m = E.props.mk((g) => { box(g, paint('#b94226', 0, 1), 0, 0, 0, 1.15, 0.42, 1.0, 0.2); box(g, paint('#e7b26a', 0, 1), 0, 0, 0, 1.17, 0.04, 1.02, 0.02); }); const at = W(8.6, 1.9, 5.2); const o = E.props.add({ id: 'quilt' + Math.floor(E.time), kind: 'cushion', at: at.toArray(), mesh: m, shapes: [{ box: [0.56, 0.2, 0.5], mass: 0.3, round: 0.12, bouncy: 0.5 }], r: 0.6, sound: 'soft' }); o.fromBench = true; return o; };
E.splat = (o) => {
  const m = o.mesh, from = m.position.clone(), cam = c.cam, q0 = m.quaternion.clone(), d = V(), r = V(), u = V(); o.carried = true; o.body.setEnabled(false); let t = 0; const fly = 0.42; let hit = false; const box3 = new T.Box3().setFromObject(m), size = box3.getSize(V()), k = 1.25 / Math.max(size.x, size.y, size.z);
  const job = (dt) => { t += dt; cam.getWorldDirection(d); r.crossVectors(d, cam.up).normalize(); u.crossVectors(r, d); const lens = cam.position.clone().addScaledVector(d, 1.15);
    if (t < fly) { const s = t / fly; m.position.lerpVectors(from, lens, s * s * 0.4 + s * 0.6); m.position.y += Math.sin(Math.PI * s) * 1.2; m.rotateX(dt * 9); m.rotateZ(dt * 5); return; }
    if (!hit) { hit = true; E.sound.play('splat', 1.1); E.you.shake = 1; E.say('splat'); }
    E.patch.haloAt = cam.position.clone().addScaledVector(d, -0.4).addScaledVector(u, 0.7); const s = t - fly, slide = Math.max(0, s - 0.55), sq = Math.exp(-s * 6) * 0.35; m.position.copy(lens).addScaledVector(u, -0.05 - slide * slide * 0.42).addScaledVector(r, 0.05 * Math.sin(s * 2)); m.quaternion.copy(cam.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0.25 + s * 0.12, 0))); m.scale.set(k * (1 + sq), k * (0.55 - sq * 0.5), k * (1 + sq));
    if (slide > 1.75) { E.extra.splice(E.extra.indexOf(job), 1); E.patch.haloAt = null; m.scale.setScalar(1); o.carried = false; o.shadowY = undefined; o.body.setEnabled(true); const p = cam.position.clone().addScaledVector(d, 3.2); p.y -= 1.2; const g = ph.ground(p.x, p.y + 3, p.z); p.y = Math.max(p.y, g + 0.5); o.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true); o.body.setLinvel({ x: 0, y: 0, z: 0 }, true); o.touched = E.time; } };
  E.extra.push(job); };

walking(E);

// ---- the little there is on the glass: where to sit, the sky, the sound, the telephone
ui.insertAdjacentHTML('beforeend', `<nav id="places" aria-label="Where to sit">${PLACES.map((p) => `<button data-p="${p.id}">${p.name}</button>`).join('')}</nav><div id="more"><button id="cards" hidden>Projects</button><button id="sky" aria-expanded="false" aria-label="The hour and the weather"></button><button id="snd" aria-pressed="false">Sound off</button><button id="try" aria-expanded="false">Try</button></div><div id="skybox" hidden></div><div id="trybox" hidden><p>Not settled: things to try and compare.</p><label><input type="checkbox" id="t-walk"> <b>Walk about</b><span>W A S D to walk, drag to look. Any seat sits you down again.</span></label><label><input type="checkbox" id="t-bench"> <b>Hands on the bench</b><span>Roll the wheel up or down. Tap a tray, the lever, the bell, a drawer. Pull on the hoist. Or text Patch: show me the ledger.</span></label><button id="wipe">Start fresh</button><p>Clears what he has built and learnt, and that he has met you.</p></div><button id="aside" hidden aria-label="Look at Patch"></button><p id="tip" hidden>Drag to look round</p><div id="door"><h1>An evening<br>at the cabin</h1><p>Patch lives here. You can pick him up.</p><button id="in">Come in</button><button id="hush">Come in quietly</button></div>`);
const $ = (s) => ui.querySelector(s), seats = [...ui.querySelectorAll('#places button')];
seats.forEach((b, i) => { b.onclick = () => { E.you.go(i); canvas.focus?.(); }; });
$('#snd').onclick = () => { const on = E.sound.toggle(); $('#snd').textContent = on ? 'Sound on' : 'Sound off'; $('#snd').setAttribute('aria-pressed', on); };
const shut = () => { for (const [x, y] of [['#sky', '#skybox'], ['#try', '#trybox']]) { $(y).hidden = true; $(x).setAttribute('aria-expanded', false); } };
// a panel and the telephone share that side of the picture: one at a time, and his ringing does not close what you are using
{ const show = E.phone.show; E.phone.show = (v, quiet) => { if (v && !($('#skybox').hidden && $('#trybox').hidden)) { if (quiet) return; shut(); } show(v, quiet); }; $('#ring').onclick = () => E.phone.show(!E.phone.open); }
const pop = (b, box) => { b.onclick = () => { const open = box.hidden; shut(); if (open) E.phone.show(false); box.hidden = !open; b.setAttribute('aria-expanded', open); }; };
pop($('#sky'), $('#skybox')); pop($('#try'), $('#trybox'));
canvas.addEventListener('pointerdown', () => { if (!$('#skybox').hidden && innerWidth < 640) $('#sky').click(); });
// the hour and the weather: the same control /dev/world/ has
E.skies = mountSkyControl($('#skybox'), { set: (p) => { Object.assign(c.sky, p); c.outside.set(p); $('#sky').textContent = `${hourText(p.hour)} · ${p.weather}`; E.say('sky', p); } }, { ...c.sky });
$('#skybox .skyc').insertAdjacentHTML('beforeend', '<p>Weather takes half a minute to come in.</p>');
$('#wipe').onclick = () => { E.invent.forget(); E.hello.forget(); location.reload(); };
bench(E, ui); $('#cards').onclick = () => E.bench.show(E.bench.card === 'all' ? null : 'all'); $('#t-bench').onchange = (e) => { E.bench.set(e.target.checked); if (e.target.checked && innerWidth < 640) $('#try').click(); }; if (q.has('bench')) { $('#t-bench').checked = true; E.bench.set(true); }
$('#t-walk').onchange = (e) => { E.walk.set(e.target.checked); if (e.target.checked) canvas.focus(); };
canvas.tabIndex = -1; const enter = (loud) => { $('#door').classList.add('gone'); $('#door').inert = true; setTimeout(() => $('#door')?.remove(), 1200); canvas.focus(); E.inside = true; E.enteredAt = E.time; if (loud) $('#snd').click(); };
$('#in').onclick = () => enter(true); $('#hush').onclick = () => enter(false);
if (q.has('manual') || q.has('in')) { $('#door').remove(); E.inside = true; E.enteredAt = 0; }
const held = {}, heads = () => { const k = held; E.you.keys = { x: (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), y: (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0), head: true }; };
addEventListener('keydown', (e) => { if (!E.inside || e.target.closest?.('input:not([type=checkbox]), select') || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key >= '1' && e.key <= '4') E.you.go(+e.key - 1); else if (e.key.startsWith('Arrow')) { held[e.key] = true; heads(); e.preventDefault(); } else if (e.key === 't' || e.key === 'T') { e.preventDefault(); E.phone.show(!E.phone.open); } else if (e.key === 'm' || e.key === 'M') $('#snd').click(); });
addEventListener('keyup', (e) => { if (e.key.startsWith('Arrow')) { held[e.key] = false; heads(); } }); addEventListener('blur', () => { for (const k in held) held[k] = false; heads(); });
$('#aside').onclick = () => E.you.face(E.patch.head());
hello(E);
let shownAt = -1;
E.extra.push((dt) => {
  if (E.you.want !== shownAt) { shownAt = E.you.want; seats.forEach((b, i) => b.setAttribute('aria-pressed', i === shownAt)); }
  const here = E.zone(E.patch.pos()); if (here !== E.hereAt) { E.hereAt = here; seats.forEach((b, i) => { b.classList.toggle('here', i === here); b.title = i === here ? 'Patch is here' : ''; }); }
  if ($('#t-walk').checked !== !!E.you.walk) $('#t-walk').checked = !!E.you.walk;
  // he is in this room, but behind you: his ears show at that edge of the picture
  { const p = E.patch.pos(), cam = c.cam.position, d = Math.atan2(p.x - cam.x, -(p.z - cam.z)) - (E.you.yaw ?? 0), a = Math.atan2(Math.sin(d), Math.cos(d)), wide = Math.atan(Math.tan((c.cam.fov * Math.PI) / 360) * c.cam.aspect) + 0.06, out = E.inside && here === E.you.want && !E.you.travelling() && (Math.abs(a) > wide || E.you.project(E.patch.head()).y > canvas.clientHeight * 1.02) && !E.patch.held; const b = $('#aside'); if (b.hidden === out) b.hidden = !out; if (out) b.className = a > 0 ? 'right' : 'left'; }
  { const show = E.inside && !E.you.hasLooked && E.time - E.enteredAt > 32 && E.time - E.enteredAt < 90 && !E.manual; if ($('#tip').hidden === show) $('#tip').hidden = !show; }
  E.you.wide = E.invent.parts.length > 0;
  // while he is working something out, the eye keeps him company, unless it is busy with something of its own
  const n = E.mind.cur?.name, z = E.zone(E.patch.feet), you = E.you; let to = null, w = 0.88;
  if (E.lean) { to = E.lean.p; w = E.lean.w; }
  else if (you.mine() || E.carry.holding) to = null;
  else if (E.bench.card !== null && you.want === 1 && innerWidth > 900) { w = 0.7; to = E.bench.side; } // (the card is on the left: the bench moves over for it)
  else if (n === 'coffee' && E.patch.jet && z === you.want) { w = 0.22; to = E.phone.stage ?? E.patch.pos(); }
  else if ((n === 'invent' || n === 'fetch') && (you.want === 1 || you.want === 2) && (z === you.want || z === 1 || z === 2)) { w = 0.6; to = E.patch.pos(); }
  if (E.carry.watch > 0) E.glancing = false; else if (to) { you.focus = to; you.focusW = w; E.glancing = true; } else { if (E.glancing) { you.focus = null; E.glancing = false; } if (!you.focus && (you.focusK ?? 0) < 0.05) you.focusW = 0.88; }
});
E.on('fling', () => { E.you.focusW = 0.88; });
// a slower machine gets a slightly softer picture
let slow = 0, scale = 1; E.extra.push((dt) => { if (E.manual || E.time < 4) return; slow += dt > 0.036 ? 1 : dt < 0.024 ? -1 : 0; slow = Math.max(-240, Math.min(90, slow)); if (slow >= 90 && scale > 0.6) { scale = scale > 0.9 ? 0.8 : 0.62; c.stage.setResolutionScale(scale); slow = -120; } });

let last = 0, debt = 0;
E.times = [];
E.tick = (dt) => {
  E.time += dt;
  E.you.pre?.(dt);
  E.carry.update(dt);
  E.mind?.update(dt);
  debt = Math.min(debt + dt, 0.07);
  let n = Math.floor(debt / H); debt -= n * H;
  for (let i = 0; i < n; i++) { E.patch.pre(H, 1 / (n - i)); ph.step(); E.after?.(H); }
  E.patch.update(dt, E.you);
  E.props.place();
  E.works.update(dt);
  E.hits?.(ph.hits.splice(0)); ph.hits.length = 0;
  [...E.extra].forEach((f) => f(dt));
  E.sound.update(dt, E.sky);
};
E.draw = (dt) => { const [a, b, k] = E.you.views(); E.sky = c.light(dt, 1, a, b, k); c.stage.render({ dt }); };
function frame(t) {
  if (!E.manual) requestAnimationFrame(frame);
  const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); E.times.push(t - last); if (E.times.length > 400) E.times.shift(); last = t;
  if (document.hidden) return;
  E.tick(dt); E.draw(dt);
}
E.c.LOOK.focus.max = 0.6;
// (the sky eases into its weather over half a minute: let it have had its half minute)
for (let i = 0; i < 45; i++) c.outside.update(1, c.cam);
E.tick(0.016); E.draw(0.016);
if (!q.has('manual')) requestAnimationFrame(frame); else E.manual = true;
document.body.dataset.ready = '1';
Promise.race([c.outside.ready, new Promise((r) => setTimeout(r, 8000))]).then(() => setTimeout(() => document.getElementById('load')?.classList.add('gone'), 500));
