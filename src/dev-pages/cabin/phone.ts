// @ts-nocheck
// The telephone: it goes where you go, it reaches him whatever he is doing, and the first time it is he who calls (hello.ts).
import * as T from 'three';
import { LINES, say as line } from './words.ts';
import { fly, miss, Planner, RANGE } from './brew.js';
import { F, FB, LOFT } from './cabin.ts';
import { box, cyl, ring, brass, iron, wine, copper, gold, ink, maple } from '../works/metal.ts';
import { ease } from './patch.ts';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), pick = (a) => a[Math.floor(Math.random() * a.length)], clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const N = (v) => +(+v).toFixed(1);
const W = { delivered: (o, v) => (o === '<=' ? `at most ${N(v)}% arrives` : v >= 84 ? 'a full mug arrives' : `${N(v)}% arrives`), spilled: (o, v) => (o === '<=' ? (v <= 1 ? 'not a drop spilt' : `spill under ${N(v)}%`) : 'spill as much as possible'), poured: (o, v) => `poured to ${N(v)}% at most`, time: (o, v) => (o === '<=' ? `within ${N(v)} seconds` : `take at least ${N(v)} s`), topspeed: (o, v) => (o === '<=' ? 'no hurrying' : `at least ${N(v)} m/s`), flew: (o, v) => (v ? 'by jetpack' : 'no jetpack'), wire: (o, v) => (v ? 'by cable' : 'no cables'), lid: (o, v) => (v ? 'with a lid' : 'no lid'), gadget: (o, v) => (v ? 'on the swing tray' : 'no swing tray'), loops: (o, v) => (v ? `${v} loop${v > 1 ? 's' : ''}` : 'no loops'), upside_down: () => 'upside down for a second', temperature: (o, v) => `${N(v)}°C or hotter`, noise: () => 'quietly' };

export function phone(E, ui) {
  const { patch: P, mind: M, you, c, ph, props, say } = E, snd = () => E.sound;
  const me = { open: false, tests: [], last: null, busy: false, unread: 0, met: false, sent: 0 };
  E.phone = me;
  ui.insertAdjacentHTML('beforeend', `<button id="ring" aria-label="Telephone" aria-expanded="false"><svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true"><path fill="currentColor" d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm.7 2.6v12.6h8.6V4.600ZM12 18.300a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400Z"/></svg><i hidden></i></button><section id="phone" hidden aria-label="Telephone"><header>Patch</header><div id="chat" aria-live="polite"></div><div id="chips"></div><form><input id="text" autocomplete="off" maxlength="140" aria-label="Text Patch" placeholder="Text Patch"><button>Send</button></form></section>`);
  const $ = (s) => ui.querySelector(s), box_ = $('#phone'), chat = $('#chat'), input = $('#text'), btn = $('#ring'), dot = btn.querySelector('i');
  me.show = (v, quiet) => { me.open = v; box_.hidden = !v; btn.setAttribute('aria-expanded', v); if (v) { me.unread = 0; dot.hidden = true; btn.classList.remove('buzz'); chat.scrollTop = 1e6; if (!quiet && matchMedia('(hover:hover)').matches) input.focus({ preventScroll: true }); } };
  const add = (t, who = 'he') => { const p = document.createElement('p'); p.className = who; p.textContent = t; chat.append(p); while (chat.children.length > 60) chat.firstChild.remove(); chat.scrollTop = 1e6; return p; };
  me.add = add;
  const his = (t) => { add(t); snd().play('got', 0.7); if (!me.open) { me.unread++; dot.hidden = false; dot.textContent = me.unread; btn.classList.add('buzz'); snd().play('buzz', 0.8); } };
  me.his = his;
  me.ringing = () => { snd().play('ring', 0.6); snd().play('buzz', 0.8); if (!me.open) { btn.classList.remove('buzz'); void btn.offsetWidth; btn.classList.add('buzz'); } };
  /** Something one might say next, to be sent with a tap. Only ever a suggestion: the line under it takes anything. */
  me.suggest = (...l) => { $('#chips').replaceChildren(...l.map((t) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => me.send(t); return b; })); chat.scrollTop = 1e6; };
  const hint = (t) => me.suggest(t);
  btn.onclick = () => me.show(!me.open);
  $('form').onsubmit = (e) => { e.preventDefault(); const t = input.value.trim().slice(0, 140); if (!t) return; input.value = ''; me.send(t); };
  box_.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') me.show(false); });

  // ---- what a message asks for (a word list: nothing leaves this page)
  const order = (l) => { // the coffee's conditions, as things that can be measured
    let t = me.tests.map((q) => ({ ...q })); const set = (measure, op, value) => { t = t.filter((q) => q.measure !== measure); t.push({ measure, op, value }); }, drop = (m) => { t = t.filter((q) => q.measure !== m); };
    if (/never ?mind|start over|forget (it|that|all)|just (a )?(plain )?coffee|surprise me|any ?how|whatever/.test(l)) t = [];
    const no = (w) => new RegExp(`\\b(no|not|don'?t|without|never|stop|avoid|zero|skip|lose)\\b[^,.;]{0,18}\\b(${w})`).test(l);
    if (/spill|drop|mess|wear|floor(?! )|dry/.test(l)) { if (/(spill|wear|lose) (more|it all|everything|the lot)|as much as|all over/.test(l)) { set('spilled', '>=', 90); drop('delivered'); } else if (!/don'?t (care|mind)/.test(l)) set('spilled', '<=', 0.5); else { drop('spilled'); drop('delivered'); } }
    if (/\b(full|brim|whole|all of it|to the top)\b/.test(l)) { set('delivered', '>=', 85); drop('poured'); } if (/\bhalf\b/.test(l)) { set('poured', '<=', 52); drop('delivered'); }
    if (/\blids?\b|cheat/.test(l)) set('lid', '==', no('lids?') || /cheat|take the lid|lose the lid/.test(l) ? 0 : 1);
    if (/gadget|gizmo|tray|contraption/.test(l)) { set('gadget', '==', no('gadgets?|gizmos?|trays?|contraptions?') ? 0 : 1); if (/gadget|gizmo|contraption/.test(l) && no('gadgets?|gizmos?|contraptions?')) set('wire', '==', 0); }
    if (/wire|cable|trolley|zip ?line/.test(l)) set('wire', '==', no('wires?|cables?|trolleys?|zip ?lines?') ? 0 : 1);
    if (/jet|fly|flying|walk|on foot|paws on/.test(l)) set('flew', '==', /walk|on foot|paws on/.test(l) || no('jet|jetpack|fly|flying') ? 0 : 1);
    const num = { a: 1, one: 1, two: 2, three: 3, couple: 2, some: 2, more: 3, 1: 1, 2: 2, 3: 3, four: 3, five: 3, ten: 3 }, m = l.match(/(\w+)(?: more)? (?:loops?|barrel|flips?|somersaults?)/); if (/loop|barrel roll|flip|somersault|aerobatic|stunt/.test(l)) { if (no('loops?|flips?|stunts?|aerobatics')) set('loops', '<=', 0); else set('loops', '>=', num[m?.[1]] ?? (/aerobatic|stunt/.test(l) ? 3 : 1)); }
    if (/upside ?down/.test(l)) set('upside_down', '>=', 1); const s = l.match(/(\d+|five|six|eight|ten|twenty)\s*(?:s\b|sec)/); if (s) set('time', '<=', { five: 5, six: 6, eight: 8, ten: 10, twenty: 20 }[s[1]] ?? +s[1]); else if (/hurry|quick|fast|asap|urgent/.test(l)) { set('time', '<=', 7); drop('topspeed'); }
    if (/slow|careful|gentle|take your time|no rush/.test(l)) { set('topspeed', '<=', 1.6); drop('time'); } if (/quiet|shh|silent|asleep|tiptoe/.test(l)) set('noise', '<=', 50); if (/\bhot\b|scald|piping|cold last/.test(l)) set('temperature', '>=', 76);
    return t; };
  const read = (s) => {
    const l = s.toLowerCase().replace(/[’`]/g, "'"), is = (r) => r.test(l);
    if (me.pending && is(/^(ok|okay|fine|sure|yes|yeah|yep|go( on)?|do it|go for it|closest)/)) return { do: 'goon' };
    const coffee = is(/coffee|cup|mug|brew|espresso|drink|thirsty|caffeine/), cond = is(/spill|lid|loop|full|half|gadget|wire|cable|tray|upside|jetpack|quiet|hot|again|hurry|faster|slower|careful|seconds|aerobatic|stunt|barrel/);
    if (is(/\busual\b/) && E.hello?.usual) return { do: 'coffee', tests: E.hello.usual.map((q) => ({ ...q })) };
    { const b = E.bench?.read(l); if (b) return b; }
    if (is(/tea\b|chocolate|cocoa/) && !coffee) return { say: 'There is one machine and it makes coffee.' };
    const many = (l.match(/spill|drop|\blid|loop|full|half|gadget|cable|tray|upside|jetpack|quiet|seconds|barrel/g) ?? []).length;
    if (coffee || (cond && me.last) || (cond && is(/bring|same/)) || many > 1) return { do: 'coffee', tests: order(l) };
    if (me.asked === 'spring') { if (is(/^(yes|yeah|yep|maybe|might|guilty|i did|it was me|sorry)/)) { me.asked = null; return { say: line('spring_yes') }; } if (is(/^(no|nope|what spring|never|wasn'?t me|not me)/)) { me.asked = null; return { say: line('spring_no') }; } }
    if (is(/where.*(are you|r u|you at)|^where$/)) return { do: 'where' }; if (is(/what.*(doing|up to)|busy|wyd/)) return { do: 'doing' };
    if (is(/come (here|over|sit|down|up)|join me|sit with|keep me company|over here|get over/)) return { do: 'come' }; if (is(/play|piano|music|song|tune/)) return { do: 'go', act: 'piano', say: line('play') };
    if (is(/sleep|nap|bed|rest\b/) && !is(/good ?night/)) return { do: 'go', act: 'nap', say: line('sleep') }; if (is(/work|bench|build|make something/)) return { do: 'go', act: 'work', say: line('dowork') }; if (is(/warm|fire(side|place)?\b/)) return { do: 'go', act: 'fire', say: 'Now you are talking.' }; if (is(/clean|tidy|pick (it|that|this) up|mess/)) return { do: 'tidy' };
    if (is(/spring/)) return is(/have it|took|got it|it'?s (here|by|in|on)/) ? { say: line('spring_yes') } : { say: 'My spring. Copper. About so long. Leave it be.' }; if (is(/stop|quit|enough|drop it/)) return { do: 'go', act: 'think', say: line('stop') }; if (is(/throw|toss|fling/)) return { say: line('throw') };
    for (const [k, r] of [['made', /who.{0,12}(made|built|build|designed|drew|created)|made (you|this)/], ['hurt', /hurt|are you ok|you ok|all right\?|alright/], ['sorry', /sorry|apolog/], ['thanks', /thank|cheers|ta\b/], ['love', /love|adore|cute|adorable|best raccoon/], ['night', /good ?night|night night|bed ?time/], ['lonely', /lonely|happy\?|miss me/], ['joke', /joke|funny/], ['who', /who (are|r) (you|u)|your name/], ['noise', /noise|what was that|hear that/], ['snowq', /snow|weather|cold out|rain|storm|thunder|fog|stars|northern lights|aurora|gondola/], ['bird', /bird|wren/], ['good', /good (boy|job|work)|well done|nice|great|amazing|brilliant/], ['bad', /bad|stupid|useless|rude|idiot|dumb/], ['hello', /^(hi|hey|hello|yo|evening|patch)\b/]]) if (is(r)) return { say: k === 'snowq' ? weather() : line(k) };
    return { say: line('lost') }; };
  const weather = () => LINES.weather[M.outside().kind] ?? LINES.weather.day;
  me.read = read;

  // ---- reaching him: what he is doing decides how, by what kind of thing it is, not by which
  const state = () => { const d = c.cam.position.distanceTo(P.pos()); if (P.held || E.carry.cling) return 'held'; if (P.mode !== 'self') return 'air'; if (M.asleep) return 'asleep'; const n = M.cur?.name; if (n === 'coffee') return 'coffee'; if (n === 'call') return 'call'; if (M.seen(P.feet) && d < 11.5) return 'beside'; return n; };
  me.send = async (text) => {
    if (me.sending) return; me.sending = true; me.suggest(); add(text, 'me'); snd().play('send', 0.7); me.sent++; me.lastText = E.time; const st = state(), r = read(text);
    me.queue = { r, st, text, t: 0 };
    if (st === 'held') { P.lookAt = c.cam.position; snd().play('ring', 0.5, P.pos()); setTimeout(() => { his(line('held')); if (r.say && Math.random() < 0.5) setTimeout(() => his(r.say), 1300); finish(r, true); }, 1500); return; }
    if (st === 'air') { setTimeout(() => { his(line('air')); finish(r, true); }, 1200); return; }
    if (st === 'coffee') { setTimeout(() => { if (r.do === 'coffee') his(line('wait')); else busy(r); me.sending = false; }, 900); return; }
    if (st === 'invent' && r.do !== 'coffee') { snd().play('ring', 0.5, P.pos()); setTimeout(() => { if (r.say || ['where', 'doing'].includes(r.do)) busy(r); else { his(line('invent')); if (r.do === 'project') finish(r, true); } me.sending = false; }, 1600); return; }
    if (st === 'call') { me.answer?.(r); return; }
    M.ask('call', { st, r }, true, 'call'); };
  const busy = (r) => { if (r.do === 'project') finish(r, true); else if (r.say || ['where', 'doing'].includes(r.do)) reply(r); else { his(line('after')); finish(r, true); } }; // (his paws are full, not his mouth)
  const finish = (r, later) => { me.sending = false; if (later && r.do === 'project') { const n = reply(r); if (n) M.queue.unshift([n.act, n.args]); return; } // (the card is there at once, whatever he is doing)
    if (later && ['go', 'come', 'coffee', 'tidy'].includes(r.do)) { if (r.do === 'coffee') { me.tests = r.tests; M.queue.unshift(['coffee', {}]); } else if (r.do === 'come') M.queue.unshift(['come', {}]); else if (r.act) M.queue.unshift([r.act, {}]); } };
  const { wait, face: turn, run, hop, jet, go, at, sit, eyeYaw, to } = M, A = M.acts;
  const HOLD = (f = 'Rest', o = {}) => at(f, { paws: [[-0.45, 1.0, 0.5], [0.28, 1.62, 0.78]], pitch: 0.32, ...o });
  A.call = { once: true, *run(m, { st, r, wait: patience = 6.5 }) {
    const was = M.left?.name, low = ['asleep', 'fire', 'watch', 'beside', 'nap', 'sip'].includes(st) || ['fire', 'watch', 'beside', 'sip'].includes(was), base = low ? sit() : {};
    P.lookAt = null;
    if (st === 'intro') P.act = HOLD('Curious', { pitch: 0.1 });
    else if (st === 'asleep') { for (let i = 0; i < 3; i++) { snd().play('ring', 0.7, P.feet); P.act = at('Content', { pace: 1, step: 0.1, crouch: 2.1, lean: 1.22, pitch: 1.0, roll: 0.34, blink: i < 2 ? 1 : 0.6, paws: [[-0.34, 0.1, 1], i ? [0.7, 0.9 - 0.4 * i, 1.2] : [0.34, 0.1, 1]] }, { blind: true }); yield* wait(0.95); } P.act = at('Resigned', sit({ roll: 0.3 })); snd().speak('grumble', 0.8, P.feet); yield* wait(0.8); }
    else if (st === 'beside') { snd().play('ring', 0.8, P.feet); yield* wait(0.7, HOLD('Curious', base)); P.lookAt = c.cam.position; P.act = HOLD('Suspicious', { ...base, pitch: 0 }); yield* wait(1.4); snd().play('ring', 0.8, P.feet); yield* wait(1.5); }
    else { snd().play('ring', 0.7, P.feet); P.act = at('Curious', base); yield* wait(0.75); }
    M.tool('phone'); if (st !== 'beside' && st !== 'intro') P.lookAt = null; if (st !== 'intro') P.act = HOLD(st === 'beside' ? 'Suspicious' : 'Rest', st === 'beside' ? { ...base, pitch: 0 } : base); yield* wait(0.5);
    const greet = r && (me.greeted !== st || E.time - (me.greetAt ?? -99) > 45); if (greet && r?.do !== 'goon') { his(st === 'watch' ? LINES.watching[M.mem.watch?.kind] ?? line('any') : line(LINES[st] && Array.isArray(LINES[st]) ? st : 'any')); me.greeted = st; me.greetAt = E.time; yield* wait(1.1); }
    let msg = r, idle = 0; me.answer = (x) => { msg = x; };
    for (;;) {
      if (msg) { const q = msg; msg = null; yield* wait(0.55 + Math.random() * 0.5, HOLD('Concentrating', { ...base, paws: [[-0.05, 1.45, 0.86], [0.28, 1.62, 0.78]] })); const next = reply(q); me.sending = false; idle = 0; patience = 6.5; P.act = HOLD('Rest', base); if (next) { yield* wait(0.5); M.tool(null); me.answer = null; me.greetAt = E.time; if (next.act !== was) M.left = M.left; return M.start(next.act, next.args ?? {}); } }
      idle += yield; if (st === 'intro' && !me.sent) P.lookAt = idle % 9 < 6 ? c.cam.position : null; if (idle > patience) break;
    }
    me.answer = null; M.tool(null); P.act = at(st === 'beside' ? 'Content' : 'Rest', base); yield* wait(0.5);
  }, leave() { me.answer = null; me.sending = false; M.tool(null); } };
  function reply(r) {
    if (r.say) his(r.say);
    if (r.do === 'where') { const z = ['loft', 'bench', 'hall', 'fire'][E.zone(P.feet)]; his(M.seen(P.feet) && c.cam.position.distanceTo(P.feet) < 11 ? LINES.where.beside : LINES.where[z]); }
    if (r.do === 'doing') { const d = LINES.doing; his(M.left?.name === 'watch' ? LINES.watching[M.mem.watch?.kind] ?? d.any : d[M.left?.name] ?? d.any); }
    if (r.do === 'project') return E.bench.reply(r);
    if (r.do === 'come') { if (c.cam.position.distanceTo(P.feet) < 9 && M.seen(P.feet)) { his(line('here')); return; } his(line('come')); return { act: 'come' }; }
    if (r.do === 'go') return { act: r.act }; if (r.do === 'tidy') { his(line('tidy')); const o = props.list.find((q) => q.touched && !q.carried && !q.hoard && q.kind !== 'spring' && q.home.p.distanceTo(q.body.translation()) > 1.3); return o ? { act: 'look', args: { prop: o } } : null; }
    if (r.do === 'goon') { his(line('yours')); return { act: 'coffee', args: { plan: me.pending } }; }
    if (r.do === 'coffee') { me.tests = r.tests; me.pending = null; his(line('order')); ticket(); return { act: 'coffee' }; } }
  const SPOT = () => M.spot();
  A.come = { once: true, *run() { const p = SPOT(); yield* go(p, { jet: P.feet.distanceTo(p) > 14 ? true : false }); yield* turn(eyeYaw(), 0.2); P.lookAt = c.cam.position; if (!you.walk && !E.carry.holding && !you.looking && !you.framed(P.head())) you.face(P.head()); P.act = at('Rest', {}); yield* wait(1.4); P.act = at('Curious', {}); yield* wait(1.4); if (you.want === 3) return M.start('beside'); yield* wait(2); P.lookAt = null; } };

  // ---- the order, pinned up while it is live
  ui.insertAdjacentHTML('beforeend', '<div id="order" hidden><b>One coffee</b><ul></ul></div>');
  const tk = $('#order'); const passes = (o, t) => miss({ ...o, arrived: 1 }, [t]) === 0;
  const ticket = (o) => { tk.hidden = false; clearTimeout(me.tkT); tk.querySelector('ul').replaceChildren(...(me.tests.length ? me.tests : [null]).map((t) => { const l = document.createElement('li'); l.textContent = t ? W[t.measure](t.op, t.value) : 'no conditions'; if (o && t) l.className = passes(o, t) ? 'y' : 'n'; return l; })); if (o) me.tkT = setTimeout(() => { tk.hidden = true; }, 16000); };

  // ---- the mug, and what is in it
  const mug = new T.Group(); { const m = props.mk((g) => { cyl(g, '#e9dfc8', 0, 0, 0, 0.23, 0.44); cyl(g, '#4a3527', 0, 0.2, 0, 0.2, 0.06); ring(g, '#e9dfc8', 0.27, 0, 0, 0.12, 0.034).rotation.x = 0; }); mug.add(m); } const liquid = new T.Mesh(new T.CircleGeometry(0.2, 20).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x2c1408, roughness: 0.25, side: T.DoubleSide })); mug.add(liquid); const lid = props.mk((g) => { cyl(g, wine, 0, 0.25, 0, 0.26, 0.07); cyl(g, gold, 0, 0.31, 0, 0.05, 0.06); }); mug.add(lid); mug.visible = false; c.scene.add(mug);
  const arm = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 1, 5), new T.MeshStandardMaterial({ color: 0xc98a3c })); arm.visible = false; c.scene.add(arm); const cable = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 1, 5), new T.MeshBasicMaterial({ color: 0xc9b083 })); cable.visible = false; c.scene.add(cable);
  const strut = (m, a, b) => { m.position.copy(a).lerp(b, 0.5); m.scale.y = a.distanceTo(b); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); };
  const X = V(1, 0, 0), Y = V(0, 1, 0), qa = new T.Quaternion(), qb = new T.Quaternion();
  const hold = (p, yaw, cup, liq, lev) => { mug.position.copy(p); qa.setFromAxisAngle(Y, yaw); qb.setFromAxisAngle(X, -cup); mug.quaternion.copy(qa).multiply(qb); liquid.visible = lev > 0.02; liquid.position.y = -0.19 + 0.38 * lev; liquid.rotation.x = clamp(-(liq - cup), -0.7, 0.7); };
  // stains: they stay for a good while
  const MAX = 260, stain = new T.InstancedMesh(new T.CircleGeometry(1, 12).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x1c0f07, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), MAX); stain.count = 0; stain.frustumCulled = false; stain.renderOrder = 1; c.scene.add(stain); let ns = 0; const mx = new T.Matrix4();
  const wet = (p, r) => { mx.makeScale(r, 1, r * (0.6 + Math.random() * 0.5)).setPosition(p.x, p.y + 0.03, p.z); stain.setMatrixAt(ns % MAX, mx); ns++; stain.count = Math.min(MAX, ns); stain.instanceMatrix.needsUpdate = true; }; me.stains = () => stain.count;
  const drops = [], dg = new T.SphereGeometry(1, 6, 5), dm = new T.MeshBasicMaterial({ color: 0x3a2010 });
  const spill = (p, v, n) => { for (let i = 0; i < n; i++) { const m = new T.Mesh(dg, dm); m.scale.setScalar(0.05 + Math.random() * 0.09); m.position.copy(p); c.scene.add(m); drops.push({ m, v: V(v.x * 0.6 + (Math.random() - 0.5) * 5, v.y * 0.5 + Math.random() * 4, v.z * 0.6 + (Math.random() - 0.5) * 5) }); } };
  E.extra.push((dt) => { for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.v.y -= 21 * dt; d.m.position.addScaledVector(d.v, dt); const g = ph.ground(d.m.position.x, d.m.position.y + 0.6, d.m.position.z); if (d.m.position.y < g || d.m.position.y < -9) { if (g > -6) { wet(V(d.m.position.x, g, d.m.position.z), d.m.scale.x * (1.6 + Math.random() * 2.2)); if (Math.random() < 0.2) snd().play('soft', 0.12, d.m.position); } c.scene.remove(d.m); drops.splice(i, 1); } } });

  E.extra.push(() => me.think?.());
  A.coffee = { once: true, *run(m, { plan }) {
    const place = you.want; me.busy = true; ticket(); let best = plan; const E2 = plan ? null : new Planner(me.tests, (E.time * 997) | 0);
    me.think = E2 && (() => { if (!best?.ok) best = E2.work(E.manual ? 4 : 8); }); // (he starts on it on the way over)
    if (M.places.desk.at.distanceTo(P.feet) > 1.2) yield* go('desk', { jet: P.feet.distanceTo(M.places.desk.at) > 12 ? true : undefined }); yield* turn(0.5, 0.2);
    // he pours, and thinks about how, with his back to you if he can
    let t = 0; P.act = (a) => ({ face: a % 2.2 < 1.4 ? 'Concentrating' : 'Curious', pose: { pitch: 0.4, paws: [[-0.3, 1.2, 0.85], [0.3, 1.35 + 0.05 * Math.sin(a * 5), 0.85]] } }); mug.visible = true; lid.visible = false; let poured = false;
    while (t < (plan ? 1.2 : 2.6) || (E2 && !best?.ok && t < 9)) { const dt = yield; t += dt; hold(P.out([-0.3, 1.35, 1.05]), P.yaw, 0, 0, Math.min(0.8, t * 0.4)); if (!poured && t > 0.4) { poured = true; snd().play('pour', 1, P.feet); } }
    me.think = null; if (!best.ok && !plan) { mug.visible = false; me.pending = best; const bad = me.tests.find((q) => !passes(best.o, q)); P.lookAt = c.cam.position; P.act = at('Resigned', { paws: [[-0.9, 1.35, 0.45], [0.9, 1.35, 0.45]] }); his(LINES.cant(bad ? W[bad.measure](bad.op, bad.value) : 'getting there')); hint('Go on then'); me.busy = false; yield* wait(1.8); P.lookAt = null; let w = 0; me.answer = (r) => { me.sending = false; me.nextR = r; }; while (w < 9 && !me.nextR) w += yield; me.answer = null; const n = me.nextR; me.nextR = null; if (!n) { his(line('silence')); yield* wait(0.8); return M.start('coffee', { plan: me.pending }); } { const k = reply(n); if (k) return M.start(k.act, k.args ?? {}); } return; }
    const p = best.p, tr = [], o = fly(p, tr); lid.visible = !!p.lid; const did = []; if (p.lid) { did.push('finds a lid'); snd().play('tin', 0.4, P.feet); } if (p.grip === 'swing') did.push('rigs a swing tray'); if (p.how === 'wire') did.push('strings a cable'); if (o.poured < 75) did.push(`pours ${o.poured.toFixed(0)}% of a mug`); if (did.length) add(did.join(', '), 'fact'); yield* wait(p.lid || p.grip === 'swing' ? 0.9 : 0.3, at('Satisfied', { paws: [[-0.4, 1.0, 0.5], [0.35, 1.5, 0.85]] }));
    const end = SPOT(), start = P.feet.clone(); let i = 0, T0 = 0, lost = 0, seen = you.want; const pud = o.puddles.slice(), last = tr.at(-1), dur = last[0];
    let path, L; if (p.how === 'walk') { yield* M.down(); const r = E.nav.route(P.feet, end) ?? [P.feet.clone(), end]; r[0] = P.feet.clone(); r[r.length - 1] = end.clone(); path = new T.CatmullRomCurve3(r, false, 'chordal', 0.1); } else if (p.how === 'fly') { const pts = E.nav.fly(start, end); me.stage = null;
      if (p.loops) { // (the loops are for you: across the middle of your view, wherever you are sitting)
        const { eye, look } = you.sight(), side = V().crossVectors(look, V(0, 1, 0)).normalize(), C = eye.clone().addScaledVector(look, 12.5); if (start.clone().sub(C).dot(side) > 0) side.negate();
        me.stage = C; pts.splice(-1, 0, ...[-6, 0, 4.5].map((k) => { const q = C.clone().addScaledVector(side, k); q.y = Math.max(C.y - 1.9, ph.ground(q.x, C.y + 1, q.z) + 0.3); return q; })); }
      path = new T.CatmullRomCurve3(pts, false, 'centripetal', 0.5); } else { path = new T.LineCurve3(start.clone().add(V(0, 3.1, 0)), end.clone().add(V(0, 2.5, 0))); cable.visible = true; }
    L = path.getLength?.() ?? 1; let uS = 0.77; if (me.stage) { let bd = 1e9; const w = V(); for (let k = 0; k <= 200; k++) { path.getPointAt(k / 200, w); const d = Math.hypot(w.x - me.stage.x, w.z - me.stage.z) ; if (d < bd) { bd = d; uS = k / 200; } } } const q = V(), tan = V(), up0 = P.feet.clone(); let prev = P.feet.clone();
    if (p.how === 'fly') { P.jet = true; yield* wait(0.45, at('Delighted', { paws: [[-0.45, 1.6, 0.6], [0.35, 1.5, 0.85]] })); snd().play('fizz', 1, P.feet); }
    P.act = p.how === 'walk' ? () => ({ face: 'Concentrating', pose: { lean: 0.06, pitch: 0.12, paws: [[-0.24, 1.36, 0.95], [0.24, 1.36, 0.95]], feet: [[-0.26, 0.12 + Math.max(0, 0.17 * Math.sin(P.step * 6.28)), 0.32 * Math.cos(P.step * 6.28)], [0.26, 0.12 + Math.max(0, -0.17 * Math.sin(P.step * 6.28)), -0.32 * Math.cos(P.step * 6.28)]] } }) : p.how === 'fly' ? () => ({ face: lost > 0.1 ? 'Panic' : o.loops ? 'Delighted' : 'Concentrating', pose: { lean: 0.4, pitch: -0.2, paws: [[-0.26, 1.5, 1.0], [0.26, 1.5, 1.0]], feet: [[-0.26, 0.02, -0.4], [0.26, 0.14, -0.2]] } }) : at('Satisfied', { paws: [[-0.5, 1.4, 0.7], [0.5, 1.4, 0.7]] });
    say('coffee', { p, o });
    while (T0 < dur) { const dt = yield; T0 += dt; while (i < tr.length - 1 && tr[i + 1][0] <= T0) i++; const [, x, loopY, body, cup, liq, lev, v, ang] = tr[i], mid = 0.45, z = clamp(x / 13.6, 0, 1), u = p.loops && p.how === 'fly' ? (z < mid ? (z / mid) * uS : uS + ((z - mid) / (1 - mid)) * (1 - uS)) : z; // (the loops where you are, not out in the hall)
      path.getPointAt(u, q); path.getTangentAt(u, tan); const yaw = Math.atan2(tan.x, tan.z);
      let hand; if (p.how === 'wire') { hand = q.clone().add(V(0, -0.62, 0)); strut(cable, path.v1, path.v2); arm.visible = true; strut(arm, q, hand.clone().add(V(0, 0.25, 0))); P.yaw += Math.atan2(Math.sin(yaw - P.yaw), Math.cos(yaw - P.yaw)) * Math.min(1, dt * 5); }
      else { P.feet.copy(q); if (p.how === 'fly') { P.feet.y += loopY / 0.3 * Math.min(0.8, 4.4 / Math.max(0.1, (2 * p.loop) / 0.3)); P.thrust = 0.35 + clamp(v / 9, 0, 0.65); P.pitchBody = ang ? -ang : 0.3 * clamp(v / 7, 0, 1) - body * 0.3; } else { P.step += P.feet.distanceTo(prev) / 1.35; P.pitchBody = 0; const g = ph.ground(q.x, q.y + 1.2, q.z); P.feet.y = g; } prev.copy(P.feet); P.yaw += Math.atan2(Math.sin(yaw - P.yaw), Math.cos(yaw - P.yaw)) * Math.min(1, dt * (p.how === 'fly' ? 6 : 9)); hand = P.out([0.02, 1.5, 1.12]); if (p.grip === 'swing') { const dn = V(0, -1, 0).applyAxisAngle(V(Math.cos(yaw), 0, -Math.sin(yaw)), -cup); arm.visible = true; const b = hand.clone().addScaledVector(dn, 0.75); strut(arm, hand, b); hand = b; } }
      hold(hand, yaw, cup, liq, lev); while (pud.length && pud[0][0] <= T0) { lost += pud.shift()[1]; me.acc = (me.acc ?? 0) + (lost - (me.lost0 ?? 0)); me.lost0 = lost; if (me.acc > 0.012) { spill(hand, P.vel, Math.min(5, 1 + Math.round(me.acc * 40))); me.acc = 0; } } }
    me.stage = null; me.acc = 0; me.lost0 = 0; P.pitchBody = 0; P.thrust = 0; P.tilt = 0; arm.visible = false; const lev = o.delivered / 100;
    if (p.how === 'wire') { hold(end.clone().add(V(0, 1.6, 0)), 0, 0, 0, lev); snd().play('ding', 0.6, end); cable.visible = false; } else { if (p.how === 'fly') { P.feet.copy(end); snd().play('soft', 0.7, end); } yield* turn(eyeYaw(), 0.2); P.lookAt = c.cam.position; P.act = at(lev < 0.12 ? 'Satisfied' : 'Delighted', { paws: [[-0.4, 1.0, 0.5], [0.42, 1.62, 1.12]] }); let w = 0; while (w < 1.5) { w += yield; hold(P.out([0.42, 1.62, 1.32]), P.yaw, 0, 0, lev); } P.jet = false; }
    // he puts it where you can reach it, and there it stays
    const put = V(end.x - 1.9, end.y, end.z + (you.turned() || end.z > 6 ? 0.9 : 0.1)); put.y = ph.ground(put.x, end.y + 1.5, put.z); hold(put.clone().add(V(0, 0.23, 0)), 0.4, 0, 0, lev); snd().play('clay', 0.6, put); me.last = { ...o }; if (o.delivered > 12) E.hello?.takes(me.tests); ticket(o); me.busy = false;
    his(o.delivered < 12 ? line('drained') : o.delivered < 45 && o.spilled > 8 ? line('little') : o.spilled > 8 ? line('some') : o.loops ? line('loops') : o.poured < 75 ? line('short') : line('fine')); if (seen !== you.want) his(line('moved'));
    add(`${o.delivered.toFixed(0)}% of a mug arrived, ${o.spilled < 0.5 ? 'none' : o.spilled.toFixed(0) + '%'} on the floor, ${o.time.toFixed(1)} s, ${o.temperature.toFixed(0)}°C`, 'fact');
    hint(pick(o.spilled > 5 ? ['Again, but do not spill it', 'Could you not wear it this time?'] : o.poured < 75 ? ['A FULL mug.', 'That is half a cup, Patch'] : o.lid ? ['No lid. That is cheating'] : o.wire || o.gadget ? ['No gadgets. No cables.'] : o.flew && !o.loops ? ['Three loops. No lid. Not a drop.'] : !o.flew ? ['Same again, but hurry'] : ['Without the jetpack?', 'Quietly this time']));
    if (p.how !== 'wire') { snd().speak('proud', 0.9, P.feet); P.act = at('Satisfied', { paws: [[0.26, 1.42, 0.62], [-0.24, 1.34, 0.7]] }); yield* wait(1.8); P.lookAt = null; if (Math.random() < 0.5 && place === 3) { M.left = null; return M.start(pick(['beside', 'fire'])); } if (P.feet.distanceTo(M.places.bed.at) > 14) { yield* jet(M.places.bed.at.clone()); M.on = 'bed'; } }
  }, leave() { mug.visible = me.last ? mug.visible : false; arm.visible = false; cable.visible = false; me.busy = false; me.think = null; me.answer = null; me.stage = null; me.acc = 0; me.lost0 = 0; if (P.mode !== 'self' && mug.visible) { spill(mug.position.clone(), P.vel, 9); mug.visible = false; } } };

  // ---- the first time his spring goes missing, he has a question about it
  E.extra.push(() => {
    if (me.askedOnce || !me.met || M.cur?.name === 'coffee' || P.mode !== 'self' || E.carry.holding) return;
    if (E.invent.fetched >= 1 && !E.invent.flight && E.invent.state === 'idle' && M.cur?.name !== 'fetch') { me.askedOnce = true; me.asked = 'spring'; his(LINES.spring[0]); me.suggest('Me? Never', 'Guilty'); } });
  return me;
}
