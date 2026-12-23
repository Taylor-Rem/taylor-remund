// @ts-nocheck
// How the spring flies, and how a machine to catch it is found. Pure and repeatable: his search, his test and your
// throw all run this. A problem is some throws; an answer is a handful of parts; nothing here knows a right answer.
export const G = 23, DT = 1 / 120, R = 0.3, TMAX = 6;
export const TIN = { x: 2.042, y: 0.62, z: 1.138, r: 0.62 };
export const BIN = { spring: 3, plank: 3, belt: 2, fan: 2 };
export const SIZE = { spring: [0.85, 0.09, 0.85], plank: [1.35, 0.06, 0.7], belt: [1.3, 0.12, 0.62], fan: [0.6, 0.1, 0.6] };
/** A part's own axes from its facing: n is out of its face, u along it, w across. */
export function axes(p) { const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch), cy = Math.cos(p.yaw), sy = Math.sin(p.yaw); const n = [sy * sp, cp, cy * sp], u = [sy * cp, -sp, cy * cp]; return { n, u, w: [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]] }; }
export const solidOf = (b) => { if (b.min) { const c = [0, 1, 2].map((i) => (b.min[i] + b.max[i]) / 2), h = [0, 1, 2].map((i) => (b.max[i] - b.min[i]) / 2); return { c, h, m: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], r: Math.hypot(...h) + R, e: b.bouncy ?? (b.soft ? 0.5 : 0.42), f: 0.12, flat: true }; } const s = Math.sin(b.yaw), k = Math.cos(b.yaw); return { c: b.c, h: b.half, m: [[k, 0, -s], [0, 1, 0], [s, 0, k]], r: Math.hypot(...b.half) + R, e: b.bouncy ?? (b.soft ? 0.5 : 0.42), f: 0.12 }; };
export function build(parts) { return parts.map((p) => { const a = axes(p), h = SIZE[p.k]; return { p, k: p.k, c: [p.x, p.y, p.z], h: [h[0], h[1], h[2]], m: [a.u, a.n, a.w], n: a.n, u: a.u, r: Math.hypot(...h) + R, e: p.k === 'plank' ? 0.25 : 0.1, f: p.k === 'plank' ? 0.02 : 0.1 }; }); }
/** One flight, a step at a time, so that the room can show it and the search can hurry it. */
export class Flight {
  constructor(world, parts, c) { this.w = world; this.parts = parts; this.x = c.x; this.y = c.y; this.z = c.z; this.vx = c.vx; this.vy = c.vy; this.vz = c.vz; this.t = 0; this.best = 1e9; this.still = 0; this.done = false; this.ok = false; this.hits = 0; this.last = null; this.near = null; }
  step() {
    this.t += DT; let { x, y, z, vx, vy, vz } = this;
    for (const s of this.parts) if (s.k === 'fan') { const dx = x - s.c[0], dy = y - s.c[1], dz = z - s.c[2], a = dx * s.n[0] + dy * s.n[1] + dz * s.n[2]; if (a > 0 && a < 5.5) { const q = Math.hypot(dx - a * s.n[0], dy - a * s.n[1], dz - a * s.n[2]); if (q < 0.95) { const f = s.p.p * (1 - a / 6.5) * DT; vx += s.n[0] * f; vy += s.n[1] * f; vz += s.n[2] * f; if (this.last !== s) { this.last = s; this.hits++; this.hit = s; } } } }
    vy -= G * DT; x += vx * DT; y += vy * DT; z += vz * DT;
    for (let pass = 0; pass < 2; pass++) for (const s of pass ? this.parts : this.w) {
      const dx = x - s.c[0], dy = y - s.c[1], dz = z - s.c[2]; if (s.flat) { if (Math.abs(dx) > s.h[0] + R || Math.abs(dy) > s.h[1] + R || Math.abs(dz) > s.h[2] + R) continue; } else if (dx * dx + dy * dy + dz * dz > s.r * s.r) continue;
      const m = s.m, a = dx * m[0][0] + dy * m[0][1] + dz * m[0][2], b = dx * m[1][0] + dy * m[1][1] + dz * m[1][2], c = dx * m[2][0] + dy * m[2][1] + dz * m[2][2], h = s.h;
      const ca = a < -h[0] ? -h[0] : a > h[0] ? h[0] : a, cb = b < -h[1] ? -h[1] : b > h[1] ? h[1] : b, cc = c < -h[2] ? -h[2] : c > h[2] ? h[2] : c;
      let na = a - ca, nb = b - cb, nc = c - cc, d = Math.hypot(na, nb, nc), push;
      if (d >= R) continue;
      if (d < 1e-6) { const pa = h[0] - Math.abs(a), pb = h[1] - Math.abs(b), pc = h[2] - Math.abs(c); na = nb = nc = 0; if (pb <= pa && pb <= pc) { nb = Math.sign(b) || 1; push = pb + R; } else if (pa <= pc) { na = Math.sign(a) || 1; push = pa + R; } else { nc = Math.sign(c) || 1; push = pc + R; } } else { na /= d; nb /= d; nc /= d; push = R - d; }
      const nx = na * m[0][0] + nb * m[1][0] + nc * m[2][0], ny = na * m[0][1] + nb * m[1][1] + nc * m[2][1], nz = na * m[0][2] + nb * m[1][2] + nc * m[2][2];
      x += nx * push; y += ny * push; z += nz * push; const vn = vx * nx + vy * ny + vz * nz; if (vn >= 0) continue;
      let tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz; if (vn < -2.2) this.knock = { s, v: -vn, at: [x, y, z] };
      if (s.k === 'spring' && nb > 0.7) { const p = s.p.p; vx = s.n[0] * p + tx * 0.22; vy = s.n[1] * p + ty * 0.22; vz = s.n[2] * p + tz * 0.22; }
      else { if (s.k === 'belt') { const v = s.p.p; tx += (s.u[0] * v - tx) * 0.2; ty += (s.u[1] * v - ty) * 0.2; tz += (s.u[2] * v - tz) * 0.2; } else { const q = 1 - Math.min(1, s.f * Math.min(1, -vn / 1.6 + 0.06)); tx *= q; ty *= q; tz *= q; } const o = vn < -1 ? -vn * s.e : 0; vx = tx + nx * o; vy = ty + ny * o; vz = tz + nz * o; }
      if (s.p && this.last !== s) { this.last = s; this.hits++; this.hit = s; }
    }
    this.x = x; this.y = y; this.z = z; this.vx = vx; this.vy = vy; this.vz = vz;
    const dh = Math.hypot(x - TIN.x, z - TIN.z); if (dh < TIN.r - 0.16 && y < TIN.y && y > TIN.y - 0.75) { this.ok = this.done = true; this.best = 0; return; }
    const e = vy < 0 && y > TIN.y - 0.3 ? dh + Math.max(0, y - TIN.y - 1) * 0.16 : dh * 0.8 + Math.max(0, TIN.y - y) * 1.1 + 1.6; if (e < this.best) this.best = e;
    if (vx * vx + vy * vy + vz * vz < 0.12) { if (++this.still > 36) this.done = true; } else this.still = 0;
    if (this.t > TMAX || y < -9) this.done = true;
  }
  run(trace) { let i = 0; while (!this.done) { this.step(); if (trace && i++ % 4 === 0) trace.push(this.x, this.y, this.z); } return this; }
}
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const J = [[0, 1, 0], [0.05, 1.015, 0.12], [-0.05, 0.985, -0.12]]; // no hand repeats itself exactly
const jit = (c, k) => ({ x: c.x + J[k][0], y: c.y, z: c.z - J[k][0], vx: c.vx * J[k][1] + J[k][2], vy: c.vy * J[k][1], vz: c.vz * J[k][1] - J[k][2] });
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
export class Search {
  constructor(world, cases, parts, seed, legal) { this.w = world; this.c = cases; this.r = rng(seed); this.legal = legal; this.tried = 0; this.pop = [this.score([]), ...(parts.length ? [this.score(parts.map((p) => ({ ...p })))] : [])].sort((a, b) => a.J - b.J); }
  score(P) {
    this.tried++; const m = build(P); let q = 0, fail = [], hits = 0; const kinds = new Set(P.map((p) => p.k));
    for (const k in BIN) { const n = P.filter((p) => p.k === k).length; if (n > BIN[k]) q += 60 * (n - BIN[k]); }
    for (let i = 0; i < this.c.length; i++) { let bad = 0; for (let k = 0; k < 3; k++) { const f = new Flight(this.w, m, jit(this.c[i], k)).run(); if (!f.ok) { bad = 1; q += Math.min(24, f.best) + (k ? 4 : 8); if (k === 0 && f.best > 9) { q += 6 * (2 - k); break; } } else hits += f.hits; } if (bad) fail.push(i); }
    // an answer first; then, other things being equal, the one with more going on
    return { P, J: q + P.length * 0.35 - (q ? 0 : Math.min(4, hits / this.c.length) * 0.55 + kinds.size * 0.7), ok: q === 0, fail };
  }
  propose() {
    const r = this.r, m = this.pop[(r() ** 2 * this.pop.length) | 0], P = m.P.map((p) => ({ ...p })), n = P.length, z = r(); let ch;
    if ((z < 0.46 || !n) && n < 7) {
      const f = m.fail.length ? m.fail[(r() * m.fail.length) | 0] : (r() * this.c.length) | 0, tr = []; new Flight(this.w, build(P), this.c[f]).run(tr); const N = tr.length / 3; if (N < 4) return null; const i = Math.min(N - 2, 2 + ((r() ** 1.35 * (N - 2)) | 0)), x = tr[3 * i], y = tr[3 * i + 1], zz = tr[3 * i + 2];
      const ks = Object.keys(BIN).filter((k) => P.filter((p) => p.k === k).length < BIN[k]); if (!ks.length) return null; const k = r() < 0.5 && ks.includes('spring') ? 'spring' : ks[(r() * ks.length) | 0]; const dx = TIN.x - x, dz = TIN.z - zz, yaw = Math.atan2(dx, dz) + (r() - 0.5) * 0.3, dh = Math.hypot(dx, dz);
      if (k === 'spring') { const up = Math.max(0.8, TIN.y + 0.9 - y + 0.6 + r() * 4), vy = Math.sqrt(2 * G * up), D = vy * vy - 2 * G * (TIN.y + 0.1 - y), T = (vy + Math.sqrt(Math.max(0, D))) / G, vh = dh / T; ch = { k, x, y: y - 0.42, z: zz, yaw, pitch: Math.atan2(vh, vy), p: cl(Math.hypot(vh, vy), 6, 27) }; }
      else if (k === 'plank') ch = { k, x, y: y - 0.4, z: zz, yaw, pitch: 0.12 + r() * 0.75, p: 0 };
      else if (k === 'belt') ch = { k, x, y: y - 0.45, z: zz, yaw, pitch: (r() - 0.6) * 0.4, p: 4 + r() * 8 };
      else { const v = Math.atan2(TIN.y + 3 - y, dh); ch = { k, x: x - Math.sin(yaw) * 0.9, y: y - 0.7, z: zz - Math.cos(yaw) * 0.9, yaw, pitch: cl(Math.PI / 2 - v * r(), 0.1, 1.5), p: 26 + r() * 60 }; }
      P.push(ch);
    } else if (z < 0.56) P.splice((r() * n) | 0, 1);
    else { ch = P[(r() * n) | 0]; const s = r() < 0.5 ? 1 : 0.2, g = () => (r() + r() + r() - 1.5) * s; ch.x += g() * 1.6; ch.y += g() * 1.4; ch.z += g() * 1.6; ch.yaw += g() * 0.6; ch.pitch = cl(ch.pitch + g() * 0.5, -0.4, 1.55); if (ch.k === 'spring') ch.p = cl(ch.p + g() * 6, 5, 28); if (ch.k === 'belt') ch.p += g() * 5; if (ch.k === 'fan') ch.p = cl(ch.p + g() * 30, 15, 100); }
    if (ch && !this.legal(ch, P, this.c)) return null;
    return P;
  }
  work(ms) {
    const t0 = performance.now(); while (performance.now() - t0 < ms) { const P = this.propose(); if (!P) continue; const b = (this.last = this.score(P)), w = this.pop.at(-1); if (this.pop.length < 26) this.pop.push(b); else if (b.J < w.J) this.pop[this.pop.length - 1] = b; else continue; this.pop.sort((a, b) => a.J - b.J); }
    return this.pop[0];
  }
  get best() { return this.pop[0]; }
}
