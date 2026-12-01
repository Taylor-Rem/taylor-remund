// Plan L5: what the tests of Fetch at the stack watch. The crate in his hands meeting a crate that stands on the bench
// (judged by the same footings his rule uses, `crew/fetch-swing.ts`, from the bodies' real poses), and crates knocked off
// the stack: one that came to rest there and later lies off it without a hand or his having carried it in between.
import { footingOf, gapAcross, meet } from '../../src/workshop/sim/crew/fetch-swing.ts';
import type { Footing } from '../../src/workshop/sim/crew/fetch-swing.ts';
import { HZ } from '../../src/workshop/sim/clock.ts';
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Id, Vec3 } from '../../src/workshop/sim/types.ts';

/** A footing shrunk by `tol` all round (a touch closer than that is not a meeting: the engine's own skin). */
const shrunk = (f: Footing, tol: number): Footing => ({ ...f, hx: f.hx - tol, hz: f.hz - tol, lo: f.lo + tol, hi: f.hi - tol });

/**
 * The free parts the crate in Fetch's hands is in now (deeper than `tol`, across and in height): every part his rule
 * covers (fix round 1, review 5 item 3: not crates only), less his load (a part across his crate with its bottom at or
 * above its top, less 0.06: resting on it, as the rule reads it).
 */
export function carriedMeets(w: World, tol = 0.003): Id[] {
  const c = w.crew('fetch')?.carrying;
  if (!c || w.mode(c) !== 'crew') return [];
  const m = w.motion(c);
  const h = w.halfExtents(c);
  if (!m || !h) return [];
  const whole = footingOf(m.pose, h);
  const mine = shrunk(whole, tol);
  const out: Id[] = [];
  for (const p of w.parts()) {
    if (p.id === c || p.id === 'fetch' || w.mode(p.id) !== 'free') continue;
    const o = w.motion(p.id)!;
    const oh = w.halfExtents(p.id);
    if (!oh) continue;
    const f = footingOf(o.pose, oh);
    if (gapAcross(whole, f) < 0 && f.lo >= whole.hi - 0.06) continue; // his load
    if (meet(mine, shrunk(f, tol))) out.push(p.id);
  }
  return out;
}

/**
 * Watches the stack: every crate that comes to rest on it, and whether it later lies off it (beyond the stack's radius by
 * 0.1) without having been in Fetch's hands or a visitor's since (`knocked`); and how far each crate resting there moved
 * while nobody handled it (`moved`: the most, from where it came to rest).
 */
export function stackWatch(w: World, scene: SceneDesc): { step(): void; knocked: string[]; moved: Map<Id, number> } {
  const rounds = scene.runner.rounds!;
  const [sx, sz] = rounds.stack;
  const rest = new Map<Id, Vec3>();
  const knocked: string[] = [];
  const moved = new Map<Id, number>();
  const off = (p: Vec3): number => Math.hypot(p[0] - sx, p[2] - sz);
  return {
    knocked,
    moved,
    step() {
      for (const p of w.parts()) {
        if (p.kind !== 'crate') continue;
        const m = w.motion(p.id);
        if (!m) continue;
        if (m.mode !== 'free') {
          rest.delete(p.id); // handled (his hands, a hand, a machine) or gone: its next rest starts afresh
          continue;
        }
        const r = rest.get(p.id);
        if (!r) {
          if (!m.awake && off(m.pose.p) <= rounds.stackRadius) rest.set(p.id, m.pose.p);
          continue;
        }
        moved.set(p.id, Math.max(moved.get(p.id) ?? 0, Math.hypot(m.pose.p[0] - r[0], m.pose.p[1] - r[1], m.pose.p[2] - r[2])));
        if (off(m.pose.p) > rounds.stackRadius + 0.1) {
          knocked.push(`${p.id} at ${(w.step / HZ).toFixed(2)} s to (${m.pose.p.map((v) => v.toFixed(2)).join(', ')})`);
          rest.delete(p.id);
        }
      }
    },
  };
}
