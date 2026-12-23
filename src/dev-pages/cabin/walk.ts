// @ts-nocheck
// An experiment, off until asked for: getting up and walking about, to compare with the chairs. One is a person of
// ordinary height; the stairs and the steps are walked, the walls and the furniture are not walked through.
import { F, FB, LOFT } from './cabin.ts';
import { zoneOf } from './hand.ts';
const EYE = 5.2, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function walking(E) {
  const { you, ph, V } = E, v = V(), key = {};
  const free = (x, y, z, dx, dz) => { const d = Math.hypot(dx, dz) || 1; for (const h of [1.7, 3.6]) { const hit = ph.cast([x, y + h, z], [dx / d, 0, dz / d], 1.0 + d); if (hit) return false; } return true; };
  const me = {
    on: () => !!you.walk,
    set(on) { if (on === !!you.walk) return; if (!on) return you.go(you.want); const c = you.eye(), z = you.want, f = z === 0 ? LOFT : z === 3 ? FB : F, at = E.nav.openAt(V(c.x, f, c.z)); you.walk = { p: V(at.x, at.y + EYE, at.z), yaw: you.yaw, pitch: 0 }; you.trip = 1; you.looked = you.clock; you.focus = null; you.zoomTo = 1; v.set(0, 0, 0); },
  };
  you.step = (dt) => {
    const w = you.walk, fwd = (key.w ? 1 : 0) - (key.s ? 1 : 0), side = (key.d ? 1 : 0) - (key.a ? 1 : 0), n = Math.hypot(fwd, side) || 1, sp = key.shift ? 13 : 7.5, sx = Math.sin(w.yaw), cx = Math.cos(w.yaw), k = 1 - Math.exp(-9 * dt);
    v.x += (((sx * fwd + cx * side) / n) * sp - v.x) * k; v.z += (((-cx * fwd + sx * side) / n) * sp - v.z) * k;
    if (Math.hypot(v.x, v.z) > 0.05) for (const [dx, dz] of [[v.x * dt, 0], [0, v.z * dt]]) { const y = w.p.y - EYE; if (Math.abs(dx) + Math.abs(dz) < 1e-5 || !free(w.p.x, y, w.p.z, dx, dz)) continue; const x = w.p.x + dx, z = w.p.z + dz, g = ph.ground(x, y + 1.7, z); if (Math.abs(g - y) > 1.25) continue; w.p.x = x; w.p.z = z; w.floor = g; }
    w.p.y += ((w.floor ?? w.p.y - EYE) + EYE - w.p.y) * (1 - Math.exp(-10 * dt));
    const z = zoneOf(w.p); if (z !== you.want) you.want = z; you.u += clamp(you.want - you.u, -dt * 1.4, dt * 1.4);
  };
  const set = (e, on) => { if (e.key === 'Shift') key.shift = on; if (!you.walk || e.target?.closest?.('input:not([type=checkbox]), textarea')) { if (!on) key[e.key.toLowerCase()] = false; return; } const k = { w: 'w', a: 'a', s: 's', d: 'd' }[e.key.toLowerCase()]; if (k) { key[k] = on; e.preventDefault(); } };
  addEventListener('keydown', (e) => set(e, true), true); addEventListener('keyup', (e) => set(e, false), true); addEventListener('blur', () => { for (const k in key) key[k] = false; });
  me.key = key; E.walk = me; return me;
}
