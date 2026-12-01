// Plan L5: Fetch takes from the stack, and sets onto it, without touching what stands there (crew/fetch.ts, `liftClear`:
// the crate in his hands never swings into a part standing on the bench; where a turn or a run would carry it into one,
// he lifts it over first).
// (2) The review's "one move" on the bench as it ships: the hand moves the pad's spare crate off the pad once, at 11 s, and
//     does nothing else; for 150 s. Before plan L5, at 32 s, carrying crate-2 back to the stack round the corner of his
//     tape, the crate in his hands swept crate-1 off it, to (1.93, 0.47, 0.56) by his tape.
// (3) A soak (STACK_SOAK sessions per bench, default 40; STACK_SOAK_FROM the first seed) on the bench as it ships and on
//     the workstation's: in play, a hand takes the crate off the chute's pad at random moments (so he takes from the stack,
//     carries back to it and sets onto it, in every order), for STACK_SOAK_SECONDS (default 120) each. The crate in his
//     hands is never in a crate standing on the bench; how many takes from the stack and set-downs onto it were seen, and
//     the most he lifted a crate (over the carry pose), are printed.
import { describe, expect, test } from 'vitest';
import { FULL_BENCH } from './line-helpers.ts';
import { wsWorld } from './workstation-helpers.ts';
import { startPlay } from './fetch-helpers.ts';
import { carriedMeets, stackWatch } from './stack-clear-helpers.ts';
import { withWorkstation } from '../../src/workshop/sim/scenes/bench.ts';
import { HZ, steps } from '../../src/workshop/sim/clock.ts';
import { lanePath } from '../../src/workshop/sim/path.ts';
import { FETCH_TUNING } from '../../src/workshop/sim/crew/fetch.ts';
import { rng } from '../../src/workshop/sim/rng.ts';
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Id } from '../../src/workshop/sim/types.ts';

const SESSIONS = Number(process.env.STACK_SOAK ?? 40);
const FROM = Number(process.env.STACK_SOAK_FROM ?? 1);
const SECONDS = Number(process.env.STACK_SOAK_SECONDS ?? 120);
const CREW = withWorkstation(FULL_BENCH);

interface Seen { takes: number; setDowns: number; touches: string[]; knocked: string[]; onTape: string[]; lift: number; feeds: number; after: string[] }

/**
 * Play on `scene` for `seconds`, `hand(k)` asked each step whether to take the pad's crate off it now (k: how many it has
 * moved). What the crate in his hands met, what was knocked off the stack, what came to rest on his tape, takes from the
 * stack and set-downs on it. `poke`, asked each step, may act on the world (a reset, an undo): true when it did; every
 * take (from anywhere) and feed after that is kept (`after`).
 */
async function play(scene: SceneDesc, seed: string, seconds: number, hand: (w: World, k: number) => boolean, poke?: (w: World) => boolean): Promise<Seen & { untaken: Record<Id, number> }> {
  const { w, t } = await wsWorld(seed, scene);
  startPlay(w);
  const rounds = scene.runner.rounds!;
  const [sx, sz] = rounds.stack;
  const pad = rounds.pad!;
  const k1 = scene.crewScale ?? 1;
  const path = lanePath(scene.runner.lane.points, FETCH_TUNING.cornerRadius * k1);
  const fetchHalf = scene.parts.find((p) => p.id === 'fetch')!.half!;
  const onStack = (id: Id): boolean => Math.hypot(w.motion(id)!.pose.p[0] - sx, w.motion(id)!.pose.p[2] - sz) <= rounds.stackRadius;
  // the stack's crates at the start: the ones he never takes never move more than a jostle
  const start = [...w.parts()].filter((p) => p.kind === 'crate' && w.mode(p.id) === 'free' && onStack(p.id)).map((p) => [p.id, w.motion(p.id)!.pose.p] as const);
  const taken = new Set<Id>();
  const untaken: Record<Id, number> = {};
  const seen: Seen = { takes: 0, setDowns: 0, touches: [], knocked: [], onTape: [], lift: 0, feeds: 0, after: [] };
  let poked = false;
  const watch = stackWatch(w, scene);
  const lying = new Map<Id, number>();
  let was: Id | null = null;
  let k = 0;
  let touching = new Set<Id>();
  for (let i = 0; i < steps(seconds); i++) {
    if (poke && !poked && poke(w)) {
      poked = true;
      seen.after.push(`${(w.step / HZ).toFixed(2)} ${w.crew('fetch')!.state}`);
    }
    for (const e of t.run(1)) if (e.type === 'taken-in' && e.mouth === rounds.mouth) {
      seen.feeds++;
      if (poked) seen.after.push(`${(w.step / HZ).toFixed(2)} fed`);
    }
    const f = w.crew('fetch')!;
    // a take from the stack: a crate came into his hands from its rest there; a set-down: one left them onto it
    if (f.carrying && f.carrying !== was) {
      taken.add(f.carrying);
      const l = w.part(f.carrying)?.location;
      if (l?.at === 'rest' && Math.hypot(l.pose.p[0] - sx, l.pose.p[2] - sz) <= rounds.stackRadius + 0.05) seen.takes++;
      if (poked) seen.after.push(`${(w.step / HZ).toFixed(2)} took ${f.carrying}`);
    }
    if (was && f.carrying !== was && f.state === 'place' && w.mode(was) === 'free' && onStack(was)) seen.setDowns++;
    was = f.carrying;
    // the crate in his hands in a crate standing on the bench: each meeting counted once, from its first step
    const now = new Set(carriedMeets(w));
    for (const id of now) if (!touching.has(id)) seen.touches.push(`${seed} ${(w.step / HZ).toFixed(2)} s: ${f.carrying} in ${id} (${f.state})`);
    touching = now;
    watch.step();
    // how far he lifted the crate in his hands over the carry pose (rolling or standing with it: not taking or setting down)
    if (f.carrying && (f.state === 'roll' || f.state === 'idle' || f.state === 'skid')) seen.lift = Math.max(seen.lift, w.motion(f.carrying)!.pose.p[1] - FETCH_TUNING.handHeight * k1);
    for (const [id, p0] of start) {
      if (taken.has(id) || w.mode(id) !== 'free') continue;
      const p = w.motion(id)!.pose.p;
      untaken[id] = Math.max(untaken[id] ?? 0, Math.round(Math.hypot(p[0] - p0[0], p[1] - p0[1], p[2] - p0[2]) * 1000) / 1000);
    }
    // the hand: the crate on the pad (lying still there) to the open bench far right, never the stack's
    if (!w.holding() && hand(w, k)) {
      for (const p of w.parts()) {
        const m = w.motion(p.id)!;
        if (p.kind !== 'crate' || m.mode !== 'free' || m.awake || Math.hypot(m.pose.p[0] - pad[0], m.pose.p[2] - pad[1]) > 0.6) continue;
        w.dispatch({ type: 'grab', id: p.id, grip: m.pose.p });
        t.run(1);
        w.dispatch({ type: 'place', at: [5.2 - 0.6 * (k % 3), 0, 2.0 + 0.6 * (Math.floor(k / 3) % 2)] });
        k++;
        t.run(2);
        break;
      }
    }
    // a crate lying still on his tape (its middle inside his footprint of it) for more than a second
    for (const p of w.parts()) {
      const m = w.motion(p.id)!;
      const still = p.kind === 'crate' && m.mode === 'free' && !m.awake && p.location.at === 'rest';
      const [px, pz] = path.at(path.nearest(m.pose.p[0], m.pose.p[2]));
      const there = still && Math.hypot(m.pose.p[0] - px, m.pose.p[2] - pz) < Math.hypot(fetchHalf[0], fetchHalf[2]);
      lying.set(p.id, there ? (lying.get(p.id) ?? 0) + 1 : 0);
      if ((lying.get(p.id) ?? 0) === steps(1) + 1) seen.onTape.push(`${seed} ${p.id} (${m.pose.p.map((v) => v.toFixed(2)).join(', ')})`);
    }
  }
  seen.knocked = watch.knocked.map((s) => `${seed} ${s}`);
  w.dispose();
  return { ...seen, untaken };
}

describe('plan L5: the crate in Fetch\'s hands never touches what stands on the stack', () => {
  test('(2) the review\'s "one move" on the bench as it ships: the pad\'s spare moved off once at 11 s, 150 s of play', async () => {
    const r = await play(FULL_BENCH, 'rv-stack', 150, (w, k) => k === 0 && w.step >= steps(11));
    process.stderr.write(`\nplan L5, one move: ${JSON.stringify(r)}\n`);
    expect(r.takes, 'he took from the stack').toBeGreaterThan(0);
    expect(r.setDowns, 'he carried one back to the stack and set it on it').toBeGreaterThan(0);
    expect(r.touches).toEqual([]);
    // (a crate set down on the stack's bottom one lands 0.005 over its seat: a jostle at most; measured 0)
    for (const [id, d] of Object.entries(r.untaken)) expect(d, `${id} (never taken) moved on the stack`).toBeLessThan(0.02);
    expect(r.knocked).toEqual([]);
    expect(r.onTape).toEqual([]);
  }, 300_000);

  test(`(3) ${SESSIONS} sessions a bench, a hand taking the pad's crate at random moments: his crate never in one standing there`, async () => {
    const lines: string[] = [];
    const totals: [string, Seen][] = [];
    for (const [name, scene] of [['the bench as it ships', FULL_BENCH], ['the workstation\'s bench', CREW]] as const) {
      const all: Seen = { takes: 0, setDowns: 0, touches: [], knocked: [], onTape: [], lift: 0, feeds: 0, after: [] };
      for (let s = FROM; s < FROM + SESSIONS; s++) {
        const r0 = rng(`l5-stack-hand-${s}`);
        // now and then (each session its own eagerness: a look at the pad every 0.3 to 6 s on average, from 5 s on) the hand
        // takes whatever lies still on the pad, with a quiet spell of 15 s somewhere in the session
        const every = r0.range(0.3, 6);
        const quiet = r0.range(20, 80);
        const r = await play(scene, `l5-stack-${s}`, SECONDS, (w) => w.step > steps(5) && !(w.step > steps(quiet) && w.step < steps(quiet + 15)) && r0.chance(1 / (every * HZ)));
        all.takes += r.takes;
        all.setDowns += r.setDowns;
        all.feeds += r.feeds;
        all.lift = Math.max(all.lift, r.lift);
        all.touches.push(...r.touches);
        all.knocked.push(...r.knocked);
        all.onTape.push(...r.onTape);
      }
      lines.push(`plan L5 soak, ${name}: ${SESSIONS} sessions of ${SECONDS} s: ${all.takes} takes from the stack, ${all.setDowns} set-downs on it, ${all.feeds} feeds; the crate in his hands in a part standing on the bench ${all.touches.length} times; knocked off the stack ${all.knocked.length}; at rest on his tape ${all.onTape.length}; the most he lifted a crate ${all.lift.toFixed(3)}`);
      lines.push(`  ${JSON.stringify({ touches: all.touches.slice(0, 5), knocked: all.knocked.slice(0, 5), onTape: all.onTape.slice(0, 5) })}`);
      totals.push([name, all]);
    }
    process.stderr.write(`\n${lines.join('\n')}\n`);
    for (const [name, all] of totals) {
      expect(all.takes, `${name}: he took from the stack`).toBeGreaterThan(0);
      expect(all.setDowns, `${name}: he set onto the stack`).toBeGreaterThan(0);
      expect(all.touches, `${name}: the crate in his hands in a part standing on the bench`).toEqual([]);
    }
  }, 1_800_000);

  // The Lifecycle check: "Reset the workshop" or UNDO pulled while he holds a crate lifted over the stack (as he turns
  // about after a take, rounds the corner past it, or turns to set one on it): he is left on his round: the hand leaves the
  // pad alone from then on, and he takes a crate and feeds the belt again; and the crate in his hands still never meets one
  // standing there.
  const lifted = (w: World): boolean => {
    const f = w.crew('fetch')!;
    const c = f.carrying;
    const k1 = w.scene.crewScale ?? 1;
    // (his own lift: rolling, standing, or turning to set it down; not the set-down's own reach out over the seat)
    const carry = f.state === 'roll' || f.state === 'idle' || (f.state === 'place' && f.stateTime < FETCH_TUNING.place.turn);
    return !!c && w.mode(c) === 'crew' && carry && w.motion(c)!.pose.p[1] > FETCH_TUNING.handHeight * k1 + 0.1;
  };
  for (const [name, scene] of [['the bench as it ships', FULL_BENCH], ['the workstation\'s bench', CREW]] as const)
    for (const [how, when] of [['reset', 1], ['undo', 1], ['reset', 2], ['undo', 2]] as const)
      test(`${name}: ${how === 'reset' ? '"Reset the workshop"' : 'UNDO'} the ${when === 1 ? 'first' : 'second'} time he lifts a crate over the stack: on his round after`, async () => {
        let n = 0;
        let was = false;
        let at = -1;
        // (the bench as it ships: the review's one move, so he carries back to the stack; the workstation's: every pad crate
        // from 5 s to 20 s, so he takes from the stack and later carries one back to it)
        const hand = scene === FULL_BENCH ? (w: World, k: number) => at < 0 && k === 0 && w.step >= steps(11) : (w: World) => at < 0 && w.step > steps(5) && w.step < steps(20);
        const r = await play(scene, 'rv-stack', 120, hand, (w) => {
          const now = lifted(w);
          if (now && !was) n++;
          was = now;
          if (!now || n !== when) return false;
          at = w.step;
          w.dispatch({ type: how });
          return true;
        });
        process.stderr.write(`\nplan L5, ${name}, ${how} at ${(at / HZ).toFixed(2)} s: ${JSON.stringify(r)}\n`);
        expect(at, 'he lifted a crate over the stack').toBeGreaterThan(0);
        expect(r.touches).toEqual([]);
        // (after a reset on the bench as it ships, crate-4 is put back on his tape, his body pushes it into the stack's large
        // crate (to x 2.72, 0.51 off the stack's middle: before plan L5 too) and the crate he then sets on the stack, untouched
        // by his hands, lands half on it and tips it off: not the rule's; an UNDO leaves the stack whole)
        if (how === 'undo' || scene !== FULL_BENCH) expect(r.knocked).toEqual([]);
        expect(r.after.filter((a) => a.includes(' took ')).length, 'a take after it').toBeGreaterThan(0);
        expect(r.after.filter((a) => a.endsWith(' fed')).length, 'a feed after it').toBeGreaterThan(0);
      }, 300_000);
});
