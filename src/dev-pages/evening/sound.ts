// @ts-nocheck
// Everything one hears that is not the weather or the fire: all made here, nothing recorded.
import { createWorldSound } from '../../workshop/view/world/sound/index.ts';
export function sound(E) {
  let A = null, out, noise, verb, jet, on = false;
  const world = createWorldSound(E.c.house.sound);
  const me = { world, log: [], get on() { return on; } };
  const buf = (secs, f) => { const b = A.createBuffer(1, A.sampleRate * secs, A.sampleRate), d = b.getChannelData(0); f(d, A.sampleRate); return b; };
  me.graph = (ctx) => {
    A = ctx;
    out = A.createGain(); out.gain.value = 0.8;
    const comp = A.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; out.connect(comp).connect(A.destination);
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1;
    noise = buf(1.5, (d) => { for (let i = 0; i < d.length; i++) d[i] = rnd(); });
    const ir = buf(1.5, (d, sr) => { for (let i = 0; i < d.length; i++) d[i] = rnd() * Math.exp((-4.2 * i) / sr) * 0.5; });
    verb = A.createConvolver(); verb.buffer = ir; const vg = A.createGain(); vg.gain.value = 0.22; verb.connect(vg).connect(out);
    const js = A.createBufferSource(), jf = A.createBiquadFilter(), jg = A.createGain(), jp = A.createStereoPanner(); js.buffer = noise; js.loop = true; jf.type = 'bandpass'; jf.Q.value = 0.7; jf.frequency.value = 300; jg.gain.value = 0;
    js.connect(jf).connect(jg).connect(jp).connect(out); js.start(); jet = { g: jg, f: jf, p: jp };
  };
  me.start = () => { if (!A) me.graph(new AudioContext()); A.resume(); on = true; world.setOn(true); };
  me.toggle = () => { if (!on) me.start(); else { on = false; world.setOn(false); A?.suspend(); } return on; };
  /** Where a sound is: left or right in the picture, near or far, and dull when it is in another room. */
  const where = (p) => { if (p?.dull) return p; if (!p) return { g: 1, pan: 0, dull: 20000 }; const cam = E.c.cam.position, d = cam.distanceTo(p), s = E.you.project(p), far = E.zone(p) !== E.you.want; return { g: (far ? 0.42 : 1) * Math.min(1, 9 / Math.max(7, d)), pan: Math.max(-0.8, Math.min(0.8, s.z < 1 ? (s.x / innerWidth) * 1.6 - 0.8 : 0)), dull: far ? 900 : 16000 }; };
  const chan = (p, wet = 0.5) => { const w = where(p), g = A.createGain(), pn = A.createStereoPanner(), f = A.createBiquadFilter(); g.gain.value = w.g; pn.pan.value = w.pan; f.type = 'lowpass'; f.frequency.value = w.dull; g.connect(f).connect(pn).connect(out); const s = A.createGain(); s.gain.value = wet; pn.connect(s).connect(verb); return g; };
  const tone = (c, t, f0, f1, d, v, type = 'sine') => { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0002, t + d); o.connect(g).connect(c); o.start(t); o.stop(t + d + 0.02); return o; };
  const hiss = (c, t, f, q, d, v, type = 'bandpass', at = 0.002) => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(0.0002, t + d); s.connect(b).connect(g).connect(c); s.start(t, Math.random()); s.stop(t + d + 0.02); };
  const J = (x, k = 0.08) => x * (1 + (Math.random() - 0.5) * 2 * k);
  const S = {
    wood: (c, t, v) => { tone(c, t, J(210), 90, 0.11, v * 0.5, 'triangle'); hiss(c, t, 900, 1.2, 0.05, v * 0.5); },
    thud: (c, t, v) => { tone(c, t, J(120), 48, 0.17, v * 0.8); hiss(c, t, 420, 0.8, 0.08, v * 0.5); },
    soft: (c, t, v) => { tone(c, t, J(95), 50, 0.14, v * 0.5); hiss(c, t, 700, 0.5, 0.16, v * 0.3, 'lowpass', 0.01); },
    book: (c, t, v) => { tone(c, t, J(150), 70, 0.09, v * 0.5); hiss(c, t, 1800, 0.7, 0.05, v * 0.45); },
    coin: (c, t, v) => { const f = J(3400, 0.25); tone(c, t, f, f, 0.4, v * 0.16); tone(c, t, f * 1.51, f * 1.51, 0.28, v * 0.1); tone(c, t, f * 2.32, f * 2.3, 0.16, v * 0.07); hiss(c, t, 6000, 2, 0.02, v * 0.2); },
    clay: (c, t, v) => { const f = J(1250, 0.12); tone(c, t, f, f, 0.18, v * 0.22, 'triangle'); tone(c, t, f * 2.7, f * 2.7, 0.1, v * 0.1); hiss(c, t, 3000, 1.5, 0.03, v * 0.25); },
    tok: (c, t, v) => { tone(c, t, J(620), 400, 0.06, v * 0.4, 'triangle'); hiss(c, t, 2400, 2, 0.02, v * 0.3); },
    tin: (c, t, v) => { const f = J(520, 0.1); for (const [k, a] of [[1, 0.2], [2.41, 0.12], [3.9, 0.08], [5.2, 0.05]]) tone(c, t, f * k, f * k * 0.99, 0.5 / k + 0.12, v * a, 'triangle'); hiss(c, t, 2500, 1, 0.05, v * 0.3); },
    spring: (c, t, v) => { const o = tone(c, t, J(300), 300, 0.7, v * 0.24, 'triangle'), l = A.createOscillator(), g = A.createGain(); l.frequency.setValueAtTime(24, t); l.frequency.linearRampToValueAtTime(9, t + 0.6); g.gain.setValueAtTime(170, t); g.gain.linearRampToValueAtTime(10, t + 0.65); l.connect(g).connect(o.frequency); l.start(t); l.stop(t + 0.72); },
    glass: (c, t, v) => { const f = J(1900); tone(c, t, f, f, 0.7, v * 0.12); tone(c, t, f * 1.62, f * 1.62, 0.4, v * 0.06); },
    creak: (c, t, v) => { const o = tone(c, t, 190, 260, 0.28, v * 0.1, 'sawtooth'); o.frequency.setValueCurveAtTime([190, 230, 205, 262, 240], t, 0.27); },
    step: (c, t, v) => { hiss(c, t, J(1500, 0.3), 1.4, 0.025, v * 0.18); tone(c, t, J(240), 140, 0.03, v * 0.1); },
    hammer: (c, t, v) => { tone(c, t, J(880, 0.05), 860, 0.2, v * 0.24, 'triangle'); tone(c, t, 2380, 2360, 0.12, v * 0.1); hiss(c, t, 3000, 1, 0.03, v * 0.5); },
    zip: (c, t, v) => { for (let i = 0; i < 16; i++) hiss(c, t + i * 0.028, 2600 + i * 110, 5, 0.018, v * 0.3); },
    snap: (c, t, v) => { for (let i = 0; i < 10; i++) hiss(c, t + i * 0.012, 4200 - i * 180, 4, 0.012, v * 0.3); S.tok(c, t + 0.13, v); },
    screw: (c, t, v) => { for (let i = 0; i < 4; i++) hiss(c, t + i * 0.055, 3300, 7, 0.02, v * 0.18); },
    whoosh: (c, t, v) => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(300, t); b.frequency.exponentialRampToValueAtTime(1500, t + 0.14); b.frequency.exponentialRampToValueAtTime(260, t + 0.42); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.4, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0003, t + 0.45); s.connect(b).connect(g).connect(c); s.start(t); s.stop(t + 0.5); },
    pop: (c, t, v) => { tone(c, t, 260, 900, 0.07, v * 0.35); },
    ding: (c, t, v) => { for (const [k, a] of [[1, 0.3], [2.76, 0.12], [5.4, 0.05]]) tone(c, t, 1180 * k, 1180 * k, 1.1 / k + 0.1, v * a); },
    splat: (c, t, v) => { hiss(c, t, 500, 0.5, 0.2, v * 0.9, 'lowpass', 0.004); tone(c, t, 130, 60, 0.16, v * 0.7); },
    pour: (c, t, v) => { for (let i = 0; i < 26; i++) tone(c, t + i * 0.045, J(500 + i * 24, 0.25), 900 + i * 20, 0.035, v * 0.05); hiss(c, t, 1600, 0.8, 1.2, v * 0.07, 'bandpass', 0.2); },
    fizz: (c, t, v) => { hiss(c, t, 5200, 0.6, 0.5, v * 0.12, 'highpass', 0.05); },
    buzz: (c, t, v) => { for (const k of [0, 0.26]) { const o = tone(c, t + k, 154, 152, 0.19, v * 0.25, 'square'); hiss(c, t + k, 320, 3, 0.18, v * 0.2); } },
    ring: (c, t, v) => { for (let i = 0; i < 12; i++) { tone(c, t + i * 0.05, i % 2 ? 1320 : 1660, i % 2 ? 1320 : 1660, 0.06, v * 0.12, 'triangle'); } },
    send: (c, t, v) => { tone(c, t, 620, 940, 0.07, v * 0.12); },
    got: (c, t, v) => { tone(c, t, 880, 880, 0.07, v * 0.1); tone(c, t + 0.08, 660, 660, 0.09, v * 0.1); },
  };
  // his voice: short, throaty, never a cry
  const voice = (c, t, notes, v) => { for (const [dt0, f0, f1, d, a = 1] of notes) { const o = A.createOscillator(), o2 = A.createOscillator(), g = A.createGain(), b = A.createBiquadFilter(), b2 = A.createBiquadFilter(), am = A.createGain(), l = A.createOscillator(), lg = A.createGain(); const T0 = t + dt0; o.type = 'sawtooth'; o2.type = 'triangle'; for (const [q, k] of [[o, 1], [o2, 0.5]]) { q.frequency.setValueAtTime(f0 * k, T0); q.frequency.exponentialRampToValueAtTime(f1 * k, T0 + d); } b.type = 'bandpass'; b.frequency.setValueAtTime(900, T0); b.frequency.linearRampToValueAtTime(1500, T0 + d * 0.5); b.Q.value = 2.2; b2.type = 'lowpass'; b2.frequency.value = 2600; l.frequency.value = 33; lg.gain.value = 0.35; am.gain.value = 0.65; l.connect(lg).connect(am.gain); g.gain.setValueAtTime(0.0001, T0); g.gain.linearRampToValueAtTime(v * a * 0.34, T0 + 0.018); g.gain.exponentialRampToValueAtTime(0.0003, T0 + d); o.connect(b); o2.connect(b); b.connect(am).connect(b2).connect(g).connect(c); for (const q of [o, o2, l]) { q.start(T0); q.stop(T0 + d + 0.03); } } };
  const N = {
    huh: () => [[0, J(330), 470, 0.13]], hm: () => [[0, J(240), 205, 0.2, 0.7]], grumble: () => [[0, 210, 170, 0.14, 0.8], [0.15, 190, 215, 0.1, 0.8], [0.27, 205, 150, 0.2, 0.8]], chitter: () => Array.from({ length: 5 }, (_, i) => [i * 0.075, J(520, 0.12), J(430, 0.12), 0.055, 0.8]),
    laugh: () => Array.from({ length: 5 }, (_, i) => [i * 0.115, J(480 - i * 22), J(620 - i * 30), 0.085, 1 - i * 0.12]), whee: () => [[0, 420, 900, 0.34], [0.33, 900, 640, 0.3, 0.8]], oh: () => [[0, 520, 330, 0.16]], proud: () => [[0, 380, 520, 0.1], [0.12, 520, 700, 0.17]], yawn: () => [[0, 300, 520, 0.42, 0.7], [0.4, 520, 210, 0.6, 0.6]], snore: () => [[0, 95, 120, 0.7, 0.35], [1.0, 170, 120, 0.5, 0.12]], hup: () => [[0, 300, 420, 0.09, 0.8]], ahem: () => [[0, 260, 200, 0.09], [0.13, 280, 190, 0.13]],
  };
  // a soft upright, a little tired
  me.piano = (m, v = 0.5, p = null, when = 0) => { if (!me.ready()) return; const t = A.currentTime + when, f = 440 * 2 ** ((m - 69) / 12), c = chan(p, 0.9); me.note('piano', { m, v }, p, when); for (const [k, a, dec] of [[1, 1, 2.6], [2.001, 0.42, 1.7], [3.004, 0.2, 1.1], [4.01, 0.1, 0.7], [5.02, 0.05, 0.4]]) { const o = A.createOscillator(), g = A.createGain(); o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.value = f * k * (1 + (Math.random() - 0.5) * 0.0016); const d = dec * Math.min(1.5, 330 / f + 0.45); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * a * 0.26, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0002, t + d); o.connect(g).connect(c); o.start(t); o.stop(t + d + 0.05); } hiss(c, t, 1100, 0.8, 0.03, v * 0.08); };
  me.ready = () => on && A && (A.state === 'running' || me.offline);
  me.note = (n, d, p, when) => { if (me.record) me.record.push({ t: E.time + (when ?? 0), n, d, p: p ? where(p) : null }); };
  me.play = (n, v = 1, p = null, when = 0) => { me.note(n, { v }, p, when); if (!me.ready() || v < 0.02) return; S[n]?.(chan(p), A.currentTime + 0.002 + when, Math.min(1.4, v)); };
  me.speak = (n, v = 1, p = null) => { if (E.time - (me.said ?? -9) < 0.22) return; me.said = E.time; me.note('voice:' + n, { v }, p, 0); if (!me.ready()) return; voice(chan(p, 0.35), A.currentTime + 0.002, N[n]?.() ?? N.huh(), v); };
  /** The film's sound: the notes of a stretch of time played again, by the same instruments, into a buffer. */
  me.render = async (notes, jets, secs) => {
    const keep = [A, out, noise, verb, jet, on], ctx = new OfflineAudioContext(2, Math.ceil(48000 * secs), 48000); me.offline = true; on = true; me.graph(ctx);
    for (const n of notes) { if (n.n === 'piano') me.piano(n.d.m, n.d.v, n.p, n.t); else if (n.n.startsWith('voice:')) voice(chan(n.p, 0.35), n.t + 0.002, N[n.n.slice(6)]?.() ?? N.huh(), n.d.v); else me.play(n.n, n.d.v, n.p, n.t); }
    for (const j of jets) { jet.g.gain.setTargetAtTime(j.g, j.t, 0.06); jet.f.frequency.setTargetAtTime(j.f, j.t, 0.06); jet.p.pan.setTargetAtTime(j.pan, j.t, 0.05); }
    const b = await ctx.startRendering(); me.offline = false; [A, out, noise, verb, jet, on] = keep; return b; };
  me.jetNow = () => { const P = E.patch, th = P.jet ? P.thrust : 0, w = where(P.pos()); return { g: th * 0.3 * w.g, f: (210 + P.vel.length() * 32) * (w.dull < 1000 ? 0.6 : 1), pan: w.pan }; };
  me.update = (dt, sky) => {
    if (!on) return; const c = E.c.cam; world.update(dt, sky, c.position.toArray(), E.c.facing.toArray());
    const P = E.patch, th = P.jet ? P.thrust : 0, w = where(P.pos()); jet.g.gain.setTargetAtTime(th * 0.3 * w.g, A.currentTime, 0.06); jet.f.frequency.setTargetAtTime((210 + P.vel.length() * 32) * (w.dull < 1000 ? 0.6 : 1), A.currentTime, 0.06); jet.p.pan.setTargetAtTime(w.pan, A.currentTime, 0.05);
  };
  return me;
}
