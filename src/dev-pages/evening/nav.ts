// @ts-nocheck
// How he gets about: three floors with a grid each, the stair and the steps between them, and the air for the jetpack.
import * as T from 'three';
import { F, FB, LOFT, STAIR, STAIR_X0, LOFT_X } from './cabin.ts';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const CELL = 0.7;
export function navigation(ph) {
  const make = (id, x0, x1, z0, z1, y) => {
    const nx = Math.round((x1 - x0) / CELL) + 1, nz = Math.round((z1 - z0) / CELL) + 1, open = new Uint8Array(nx * nz);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const x = x0 + i * CELL, z = z0 + k * CELL; let ok = 1;
      for (const [a, b] of [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]]) { const g = ph.ground(x + a, y + 2.6, z + b); if (Math.abs(g - y) > 0.12) { ok = 0; break; } }
      open[i * nz + k] = ok;
    }
    return { id, x0, z0, nx, nz, y, open };
  };
  const floors = [make('hall', -25.3, 29.3, -4.2, 41.3, F), make('bay', 32.4, 47.4, 10, 33.4, FB), make('loft', -25.3, LOFT_X - 0.7, -4.2, 41.3, LOFT)];
  const [hall, bay, loft] = floors;
  const at = (f, x, z) => [Math.round((x - f.x0) / CELL), Math.round((z - f.z0) / CELL)];
  const free = (f, i, k) => i >= 0 && k >= 0 && i < f.nx && k < f.nz && f.open[i * f.nz + k];
  const point = (f, i, k) => V(f.x0 + i * CELL, f.y, f.z0 + k * CELL);
  /** The floor under a place, and the nearest open spot on it. */
  const floorOf = (p) => (p.x > 29.6 ? bay : p.x < LOFT_X && p.y > LOFT - 1.5 ? loft : hall);
  const nearest = (f, x, z) => { const [a, b] = at(f, x, z); if (free(f, a, b)) return [a, b]; for (let r = 1; r < 40; r++) { let best = null, bd = 1e9; for (let i = a - r; i <= a + r; i++) for (let k = b - r; k <= b + r; k++) if (Math.max(Math.abs(i - a), Math.abs(k - b)) === r && free(f, i, k)) { const d = Math.hypot(i - a, k - b); if (d < bd) { bd = d; best = [i, k]; } } if (best) return best; } return null; };
  function walk(f, from, to) {
    const s = nearest(f, from.x, from.z), e = nearest(f, to.x, to.z); if (!s || !e) return null;
    const key = (i, k) => i * f.nz + k, g = new Float32Array(f.nx * f.nz).fill(1e9), came = new Int32Array(f.nx * f.nz).fill(-1), done = new Uint8Array(f.nx * f.nz);
    const heap = [[0, key(...s)]]; g[key(...s)] = 0;
    const push = (n) => { heap.push(n); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const a = heap[0], b = heap.pop(); if (heap.length) { heap[0] = b; let i = 0; for (;;) { let l = 2 * i + 1; if (l >= heap.length) break; if (l + 1 < heap.length && heap[l + 1][0] < heap[l][0]) l++; if (heap[i][0] <= heap[l][0]) break; [heap[i], heap[l]] = [heap[l], heap[i]]; i = l; } } return a; };
    const goal = key(...e);
    while (heap.length) {
      const [, n] = pop(); if (done[n]) continue; done[n] = 1; if (n === goal) break;
      const i = Math.floor(n / f.nz), k = n % f.nz;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (a || b) { if (!free(f, i + a, k + b) || (a && b && (!free(f, i + a, k) || !free(f, i, k + b)))) continue; const m = key(i + a, k + b), c = g[n] + Math.hypot(a, b); if (c < g[m]) { g[m] = c; came[m] = n; push([c + Math.hypot(i + a - e[0], k + b - e[1]), m]); } }
    }
    if (!done[goal]) return null;
    const cells = []; for (let n = goal; n >= 0; n = came[n]) cells.push([Math.floor(n / f.nz), n % f.nz]); cells.reverse();
    const line = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2.5); for (let i = 1; i < n; i++) if (!free(f, Math.round(a[0] + ((b[0] - a[0]) * i) / n), Math.round(a[1] + ((b[1] - a[1]) * i) / n))) return false; return true; };
    const keep = [cells[0]]; let i = 0; while (i < cells.length - 1) { let j = cells.length - 1; while (j > i + 1 && !line(cells[i], cells[j])) j--; keep.push(cells[j]); i = j; }
    return keep.map((q) => point(f, ...q));
  }
  const STEP = [V(29.2, F, 21.5), V(32.6, FB, 21.5)], ST = [V(STAIR_X0 + 1.9, F, 39.4), V(LOFT_X - 0.9, LOFT, 39.4)];
  /** The way on foot: points to run through, with the stair and the steps in it; null if there is none. */
  function route(from, to) {
    const a = floorOf(from), b = floorOf(to), out = [];
    const add = (f, p, q) => { const w = walk(f, p, q); if (!w) return false; out.push(...w); return true; };
    const link = { 'hall>bay': STEP, 'bay>hall': [...STEP].reverse(), 'hall>loft': ST, 'loft>hall': [...ST].reverse() };
    const seq = a === b ? [] : a === hall || b === hall ? [`${a.id}>${b.id}`] : [`${a.id}>hall`, `hall>${b.id}`];
    let f = a, p = from;
    for (const l of seq) { const [x, y] = link[l]; if (!add(f, p, x)) return null; out.push(x.clone(), y.clone()); p = y; f = floors.find((q) => q.id === l.split('>')[1]); }
    return add(f, p, to) ? out : null;
  }
  const openAt = (p) => { const f = floorOf(p), c = nearest(f, p.x, p.z); return c ? point(f, ...c) : V(12, F, 22); };
  const onFloor = (p) => { const f = floorOf(p); return Math.abs(p.y - f.y) < 0.35; };
  // the air: a few places one can always fly between
  const AIR = { bench: V(0, 4.2, 7.5), hall: V(14, 5.0, 22), door: V(30.6, 1.2, 22), bay: V(39.5, -0.4, 20.5), high: V(1, 11, 24), loft: V(-9.6, 15.6, 27), nook: V(-19, 15.4, 31) };
  const LINK = { bench: ['hall', 'high'], hall: ['bench', 'door', 'high'], door: ['hall', 'bay'], bay: ['door'], high: ['bench', 'hall', 'loft'], loft: ['high', 'nook'], nook: ['loft'] };
  function fly(from, to) {
    const near = (p) => Object.keys(AIR).filter((k) => (p.x > 29.6) === (k === 'bay') || k === 'door').sort((a, b) => AIR[a].distanceTo(p) - AIR[b].distanceTo(p))[0];
    const okay = (p) => (p.x > 30 ? 'bay' : p.y > LOFT - 2 && p.x < LOFT_X ? 'nook' : near(p));
    const s = okay(from), e = okay(to), q = [[s]], seen = new Set([s]); let way = [s];
    while (q.length) { const w = q.shift(), n = w.at(-1); if (n === e) { way = w; break; } for (const m of LINK[n]) if (!seen.has(m)) { seen.add(m); q.push([...w, m]); } }
    const pts = way.map((k) => AIR[k].clone());
    // no doubling back at either end
    while (pts.length > 1 && from.distanceTo(pts[1]) < pts[0].distanceTo(pts[1]) && Math.sign(from.x - 30.5) === Math.sign(pts[1].x - 30.5)) pts.shift();
    while (pts.length > 1 && to.distanceTo(pts.at(-2)) < pts.at(-1).distanceTo(pts.at(-2)) && Math.sign(to.x - 30.5) === Math.sign(pts.at(-2).x - 30.5)) pts.pop();
    return [from.clone(), from.clone().add(V(0, 1.6, 0)), ...pts, to.clone().add(V(0, 1.8, 0)), to.clone()];
  }
  return { route, openAt, onFloor, fly, floorOf, floors, AIR };
}
