// @ts-nocheck
// Coming in. The first time, he is at work and has not heard the door; then he has; then he telephones somebody standing
// ten feet away. After that he knows you. What is remembered (how often you came, when, and how you take your coffee)
// stays in this browser and goes nowhere.
import { LINES, say as line } from './words.ts';
const KEY = 'patch-knows-you';
export function hello(E) {
  const { patch: P, mind: M, c, you, phone: ph, V, W } = E, A = M.acts, { wait, face: turn, at, eyeYaw } = M, snd = () => E.sound;
  const read = () => { try { const d = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return d?.v === 1 ? d : null; } catch { return null; } };
  const old = E.q.has('fresh') ? null : read(), me = { visits: (old?.n ?? 0) + 1, gone: old ? Date.now() - old.last : 0, usual: Array.isArray(old?.usual) ? old.usual : null, begun: false, tries: 0, last: 0 };
  if (E.q.has('visit')) { me.visits = Number(E.q.get('visit')) || 1; me.gone ||= 26 * 3600e3; } // (to see how he treats a regular)
  E.hello = me;
  const save = () => { if (E.q.has('fresh') || E.q.has('visit')) return; try { localStorage.setItem(KEY, JSON.stringify({ v: 1, n: me.visits, last: Date.now(), usual: me.usual })); } catch {} };
  me.forget = () => { try { localStorage.removeItem(KEY); } catch {} };
  me.takes = (tests) => { me.usual = tests.map(({ measure, op, value }) => ({ measure, op, value })); save(); };

  // ---- before you: bent over the bench, tongue out
  const BENT = (a) => { const k = Math.sin(a * 5.5); return { face: 'Concentrating', pose: { lean: 0.42, crouch: 0.35, pitch: 0.42, turn: 0.3, paws: [[0.12, 1.12, 0.92], [0.55, 1.28 + 0.03 * k, 0.86 + 0.02 * k]] } }; };
  const SPOT = W(0.4, 8.2, 0.2);
  A.atwork = { once: true, *run() { M.on = 'bed'; P.poke = true; M.tool('driver'); P.act = BENT; P.lookAt = SPOT; let t = 0; for (;;) { t += yield; if (t > 1.5) { t = 0; if (E.inside) snd()?.play('screw', 0.4, P.feet); } } }, leave() { P.poke = false; } };
  if (me.visits < 3) M.start('atwork');
  // one comes in close to him, and the room opens out as he picks up the telephone; whoever wants to look elsewhere does
  let close = me.visits < 3; const ease = () => { if (!close) return; close = false; E.lean = null; you.zoomTo = 1; };
  if (close) { you.zoomTo = you.zoom = 2.35; you.focusK = 1; you.focusW = 0.94; (you.focusAt = P.head()).y -= 0.55; }
  E.on('hold', ease); E.on('grab', ease); me.wide = ease;
  E.extra.push(() => { if (!close) return; if (you.hasLooked || you.want !== 1 || you.walk || P.mode !== 'self' || you.zoomTo !== 2.35) return ease(); const p = P.head(); p.y -= 0.55; E.lean = { p, w: 0.94 }; });
  const PHONE = (f, o = {}) => at(f, { paws: [[-0.12, 1.46, 0.8], [0.26, 1.6, 0.84]], pitch: 0.3, ...o });
  function* dig(prop) { P.lookAt = null; P.act = (a) => ({ face: 'Concentrating', pose: { pitch: 0.42, turn: 0.3, roll: 0.1, paws: [[-0.45, 1.05, 0.5], [0.2 + 0.05 * Math.sin(a * 13), 1.16 + 0.07 * Math.sin(a * 17), 0.34]] } }); yield* wait(0.75); if (prop) { M.tool(prop); snd()?.play(prop === 'phone' ? 'tok' : 'coin', 0.3, P.feet); } }
  /** With his nose: it is the only finger he has that the glass believes in. */
  function* tap(n = 2) { for (let i = 0; i < n; i++) { P.act = PHONE('Concentrating', { pitch: 0.72, lean: 0.1 }); yield* wait(0.17); snd()?.play('tok', 0.22, P.feet); P.act = PHONE('Concentrating', { pitch: 0.34 }); yield* wait(i === n - 1 ? 0.35 : 0.26); } }
  const first = (tests) => { ph.met = true; me.last = E.time; };
  A.intro = { once: true, *run(m, { back }) {
    me.tries++; me.last = E.time; const here = M.seen(P.feet);
    if (!back) {
      if (here) {
        P.poke = true; P.lookAt = SPOT; yield* wait(0.35, at('Concentrating', { lean: 0.42, crouch: 0.35, pitch: 0.42, turn: 0.3, paws: [[0.12, 1.12, 0.92], [0.55, 1.28, 0.86]] })); // (his paws stop first)
        P.lookAt = c.cam.position; yield* wait(1.7); P.poke = false; snd()?.play('tok', 0.12, P.feet); yield* wait(0.55); // (and then he remembers his tongue)
        M.tool(null); P.act = at('Suspicious', { paws: [[-0.45, 1.0, 0.5], [0.45, 1.0, 0.5]] }); yield* turn(eyeYaw(), 0.35); yield* wait(1.5);
        yield* dig('nut'); P.act = PHONE('Curious'); yield* wait(0.65); M.tool(null); // (not that)
      }
      yield* dig('phone'); P.act = PHONE('Rest'); yield* wait(0.45); yield* tap(2); if (here) P.lookAt = c.cam.position; P.act = PHONE('Curious', { pitch: 0.05 }); yield* wait(0.7);
      me.last = E.time; me.wide(); ph.ringing(); yield* wait(1.5); if (!E.carry.holding) ph.show(true, true); yield* wait(0.35); first(); save(); ph.his(LINES.first[0]); me.half = true; yield* wait(1.35); rest();
      return M.start('call', { st: 'intro', r: null, wait: 24 });
    }
    // somebody he knows: he does not stop for it
    if (here) { P.lookAt = c.cam.position; yield* wait(0.7); if (P.poke) yield* wait(0.5); P.act = at('Content', { paws: [[-0.4, 1.0, 0.5], [0.5, 2.05, 0.5]] }); yield* wait(0.8); P.lookAt = SPOT; P.poke = false; }
    M.tool(null); yield* dig('phone'); yield* tap(2); first(); me.wide(); const h = me.gone / 3600e3, g = LINES.back; ph.ringing(); yield* wait(0.8);
    ph.his(h < 0.4 ? line2(g.soon) : h < 20 ? line2(g.today) : h < 44 ? line2(g.yesterday) : g.days(Math.round(h / 24))); ph.suggest(me.usual ? 'The usual' : 'Bring me a coffee.'); save(); yield* wait(1.2, PHONE('Rest')); M.tool(null); P.lookAt = null;
  }, leave() { P.poke = false; M.tool(null); rest(); } };
  // (picked up between the two halves of it, he finishes the sentence from your hand)
  const rest = () => { if (!me.half) return; me.half = false; if (ph.sent) return; ph.his(LINES.first[1]); ph.suggest('Bring me a coffee.'); };
  const line2 = (l) => l[Math.floor(Math.random() * l.length)];

  E.extra.push(() => {
    if (E.inside && ph.sent && !ph.met) { first(); save(); ease(); } // (you wrote first: then there is nothing to introduce)
    if (!E.inside || ph.met || me.off) return; const n = M.cur?.name, since = E.time - (E.enteredAt ?? 0);
    if (!me.begun) { if (since < (me.visits < 3 ? 2.6 : me.when ??= 16 + Math.random() * 14)) return; me.begun = true; if (P.mode === 'self' && !M.asleep) M.ask('intro', { back: me.visits > 1 }, true, 'hello'); return; }
    // picked up in the middle of it, he tries again when he has the use of his paws
    if (P.mode !== 'self' || E.carry.holding || M.asleep || ph.sending || E.time - me.last < 16 || ['intro', 'coffee', 'call', 'recover', 'invent', 'fetch', 'mine', 'revenge', 'again'].includes(n)) return;
    M.ask('intro', { back: me.visits > 1 }, true, 'hello');
  });
  return me;
}
