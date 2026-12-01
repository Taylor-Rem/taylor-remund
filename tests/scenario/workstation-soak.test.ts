// Plan L1, acceptance (3): the workstation and the ledger under a random hand (WORK_SOAK sessions, default 4;
// WORK_SOAK_FROM the first seed). The crate docked, ejected, docked again; tokens into cups, the bounced cup, the funnel,
// onto the bench, thrown, held across a repair; the lever at any month, pressed while running; the handwheel; a second
// crate into the chuck and the funnel; UNDO at any moment; now and then "Reset the workshop".
// At every step: every token is in exactly one place (a cup, the bounced cup, stock, a hand, loose on the bench, away with
// its crate) and its durable place, its body and the dock agree on it; no cup holds two; a token in the bounced cup has
// bounced; the docked crate is in the machine's hands. At the end the lever is pulled until the stack is empty, and every
// field of the machine and the fixture (each token's place and bounce, the carriage, the crate's place) is back at its
// start, unless the crew or the system wrote it since (counted, and printed: never undoable by design). And no month's
// flag (transient since fix round 1) is ever stuck: a second after the bench goes quiet, and after the stack is empty,
// every flag is down.
import { describe, expect, test } from 'vitest';
import { wsWorld, ws, fx, loc, placeOf, until, placeAt, cupPoint, bouncedPoint, toCup, toBounced, toFunnel, toBench, press, lever, runOut, allDown, W, CRATE, TOKENS, BOUNCED, CARRIAGE, WS_SCENE } from './workstation-helpers.ts';
import { CRATE_EDGE } from '../../src/workshop/sim/parts.ts';
import { FULL_BENCH } from './line-helpers.ts';
import { onBelt } from './workstation-belt-helpers.ts';
import { withWorkstation } from '../../src/workshop/sim/scenes/bench.ts';
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';
import { rng } from '../../src/workshop/sim/rng.ts';
import { steps } from '../../src/workshop/sim/clock.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Value, Writer } from '../../src/workshop/sim/types.ts';

const SESSIONS = Number(process.env.WORK_SOAK ?? 4);
const FROM = Number(process.env.WORK_SOAK_FROM ?? 1);
/**
 * The quiet bench with the workstation, crate-2 starting on the open bench instead of on the ledger's crate: taking the
 * stack's bottom crate drops the one on it into its place (as the system), and an undo putting it back then finds its
 * place taken and the physics moves it (§ E5 rule 9 as built): the stack's, not the machine's, and it hid the machine's.
 */
const SOAK_SCENE: SceneDesc = { ...WS_SCENE, id: `${WS_SCENE.id}+soak`, parts: WS_SCENE.parts.map((p) => (p.id === 'crate-2' ? { ...p, pose: { p: [-5.6, CRATE_EDGE.M / 2, 1.6], q: [0, 0, 0, 1] } } : p)) };
const KEPT: Record<string, number> = {};
type Seen = { sessions: number; steps: number; docked: number; ejected: number; cup: number; bounced: number; funnel: number; bench: number; thrown: number; held: number; levers: number; wheel: number; second: number; undos: number; resets: number; keptBySystem: number; repairsWaited: number; repairsFinished: number; homed: number; quietChecks: number };
const fresh = (): Seen => ({ sessions: 0, steps: 0, docked: 0, ejected: 0, cup: 0, bounced: 0, funnel: 0, bench: 0, thrown: 0, held: 0, levers: 0, wheel: 0, second: 0, undos: 0, resets: 0, keptBySystem: 0, repairsWaited: 0, repairsFinished: 0, homed: 0, quietChecks: 0 });
const SEEN = fresh();

/** The fields the soak returns to their start: the fixture's, the machine's, the crate's. */
const FIELDS: readonly (readonly [string, string])[] = [
  ...TOKENS.flatMap((id) => [[id, 'location'], [id, BOUNCED]] as const),
  [W.unit, CARRIAGE],
  [CRATE, 'location'],
];
const read = (w: World): Map<string, { value: Value; writer: Writer }> => {
  const all = new Map(w.durable().map((d) => [`${d.target}.${d.field}`, { value: d.value, writer: d.writer }]));
  return new Map(FIELDS.map(([t, f]) => [`${t}.${f}`, all.get(`${t}.${f}`)!]));
};

function invariants(w: World, s: number, lingering: Map<string, number>): void {
  const where = `session ${s} step ${w.step}`;
  const v = ws(w);
  const f = fx(w);
  const docked = v.crate === CRATE;
  const cups = new Set<string>();
  for (let i = 0; i < TOKENS.length; i++) {
    const id = TOKENS[i]!;
    const mode = w.mode(id);
    const p = placeOf(loc(w, id));
    const place = f ? f.payments[i]!.place : mode === 'gone' && p ? 'away' : mode === 'held' ? 'hand' : 'loose';
    // its body, its durable place and the dock agree on its one place
    if (place === 'hand' && mode !== 'held') throw new Error(`${where}: ${id} in a hand while ${mode}`);
    if (mode === 'held' && place !== 'hand') throw new Error(`${where}: ${id} held but its place is ${place}`);
    if (place === 'cup' || place === 'bounced' || place === 'stock') {
      if (mode !== 'machine' || p?.at !== place || !docked || !f) throw new Error(`${where}: ${id} in ${place} but ${mode}, recorded ${JSON.stringify(p)}, docked ${docked}`);
      if (place === 'cup' && p.at === 'cup') {
        const k = `${p.month}-${p.rank}`;
        if (cups.has(k)) throw new Error(`${where}: two tokens in cup ${k}`);
        cups.add(k);
      }
      if (place === 'bounced' && w.setting(id, BOUNCED) !== true) throw new Error(`${where}: ${id} in the bounced cup and not bounced`);
    }
    if (place === 'away' && (mode !== 'gone' || !p || f !== null)) throw new Error(`${where}: ${id} away but ${mode}, ${JSON.stringify(p)}, fixture out ${f !== null}`);
    if (mode === 'gone' && p && f !== null) throw new Error(`${where}: ${id} out of the world while its fixture is out (recorded ${JSON.stringify(p)})`);
    // nothing lost: a token lying still on the bench is recorded there, not in a place it left
    const m = w.motion(id);
    const still = mode === 'free' && m && !m.awake && w.holding()?.id !== id;
    const k = `${id}`;
    if (still && p) {
      const n = (lingering.get(k) ?? 0) + 1;
      lingering.set(k, n);
      if (n > steps(1)) throw new Error(`${where}: ${id} lies still on the bench, its place still recorded as ${JSON.stringify(p)}`);
    } else lingering.delete(k);
  }
  // the docked crate is in the machine's hands (an undo that docks it again while a hand holds it waits for the hand)
  if (docked && w.mode(CRATE) !== 'machine' && w.mode(CRATE) !== 'held') {
    const n = (lingering.get('crate') ?? 0) + 1;
    lingering.set('crate', n);
    if (n > steps(1)) throw new Error(`${where}: ${CRATE} docked by its place but ${w.mode(CRATE)}`);
  } else lingering.delete('crate');
}

/**
 * Fix round 1, item 9: the same soak on the bench with the crew on their rounds (WORK_SOAK_CREW sessions, default 3;
 * run at 20 for the round's report): Fetch feeding the belt from the stack (the ledger's crate is the stack's bottom
 * one: he may carry it off and ship it), Revert healing, Patch at the board. Their writes are never the lever's to take
 * back (counted as kept, as before).
 */
const CREW_SESSIONS = Number(process.env.WORK_SOAK_CREW ?? 3);
const CREW_BASE: SceneDesc = withWorkstation(FULL_BENCH);
// (the review of fix round 1) crate-2 off the stack here too: on the stack, 19 sessions in 20 ended with the ledger
// crate's own place written by the system (the stack's rule 9, as above), which this soak's back-to-start check
// excuses, so it could not see whether the crate got back. Off the stack it is 9 in 20 (the crew's own carrying of it).
const CREW_SCENE: SceneDesc = { ...CREW_BASE, id: `${CREW_BASE.id}+soak`, parts: CREW_BASE.parts.map((p) => (p.id === 'crate-2' ? { ...p, pose: { p: [-5.6, CRATE_EDGE.M / 2, 1.6], q: [0, 0, 0, 1] } } : p)) };

async function soak(label: string, scene: SceneDesc, sessions: number, from: number, SEEN: Seen, KEPT: Record<string, number>): Promise<void> {
    for (let s = from; s < from + sessions; s++) {
      const { w, t } = await wsWorld(`${label}-${s}`, scene);
      const r = rng(`ws-soak-${s}`);
      const start = read(w);
      const lingering = new Map<string, number>();
      // (plan L4, acceptance 8) crates the machine set down (an eject's on the collar, the funnel's rejects) and no hand has
      // taken since: none of them is ever on the belt (only a visitor or Fetch puts a crate there)
      const setByMachine = new Set<string>();
      const run = (n: number): void => {
        for (let i = 0; i < n; i++) {
          // (review 3 item 7) every repair that runs to its end, and (plan L3) every token that came home, counted
          for (const e of t.run(1)) {
            if (e.type === 'workstation.run' && e.phase === 'finished') SEEN.repairsFinished++;
            else if (e.type === 'ledger.homed') SEEN.homed++;
            else if (e.type === 'workstation.undocked' && e.how === 'eject') setByMachine.add(e.crate);
            else if (e.type === 'workstation.aside' && w.part(e.part)?.kind === 'crate') setByMachine.add(e.part);
            else if (e.type === 'part.grabbed') setByMachine.delete(e.id);
            else if (e.type === 'reset') setByMachine.clear();
          }
          SEEN.steps++;
          try {
            for (const id of setByMachine) {
              const p = w.motion(id)?.pose.p;
              if (p && w.mode(id) === 'free' && onBelt(p[0], p[2]) && p[1] < 1.2) throw new Error(`session ${s} step ${w.step}: ${id}, set down by the machine, is on the belt at ${p.map((x) => x.toFixed(2))}`);
            }
            invariants(w, s, lingering);
          } catch (e) {
            // WORK_SOAK_WHY=1: the tokens' and the dock's recent history, to read the failure
            if (process.env.WORK_SOAK_WHY === '1') {
              const tok = new Set<string>([...TOKENS, CRATE]);
              const say = (x: (typeof t.events)[number]): string => {
                const e = x.e;
                if (e.type === 'effect') return `effect ${e.effect.cause} ${e.effect.target}.${e.effect.field} ${JSON.stringify(e.effect.before)} -> ${JSON.stringify(e.effect.after)}`;
                if (e.type === 'undone') return `undone ${e.txn} ${e.action} ${JSON.stringify(e.restores.map((r) => [r.target, r.field, r.to]))} cancelled ${JSON.stringify(e.cancelled)}`;
                return JSON.stringify(e);
              };
              const lines = t.events.filter((x) => (x.e.type === 'effect' && tok.has(x.e.effect.target)) || x.e.type === 'undone' || x.e.type === 'reset' || x.e.type.startsWith('workstation') || x.e.type === 'part.grabbed' || x.e.type === 'part.released');
              process.stderr.write(`\n${lines.slice(-60).map((x) => `${x.step} ${say(x)}`).join('\n')}\n`);
            }
            throw e;
          }
        }
      };
      run(5);
      const actions = 10 + r.int(10);
      for (let a = 0; a < actions; a++) {
        const roll = r.int(100);
        const docked = ws(w).crate === CRATE;
        const i = r.int(TOKENS.length);
        const m = w.mode(TOKENS[i]!);
        const takeable = !w.holding() && (m === 'free' || m === 'machine');
        if (!docked && roll < 40 && !w.holding() && w.mode(CRATE) === 'free') {
          placeAt(w, t, CRATE, W.chuck, 0);
          SEEN.docked++;
        } else if (roll < 22 && takeable) {
          toCup(w, t, i, r.int(4), r.int(3));
          SEEN.cup++;
        } else if (roll < 30 && takeable) {
          toBounced(w, t, i);
          SEEN.bounced++;
        } else if (roll < 37 && takeable) {
          toFunnel(w, t, i);
          SEEN.funnel++;
        } else if (roll < 43 && takeable) {
          toBench(w, t, i, a);
          SEEN.bench++;
        } else if (roll < 49 && takeable) {
          w.dispatch({ type: 'grab', id: TOKENS[i]!, grip: w.motion(TOKENS[i]!)!.pose.p });
          run(3);
          w.dispatch({ type: 'release', velocity: [r.next() * 4 - 2, 1 + r.next() * 2, r.next() * 2] });
          SEEN.thrown++;
        } else if (roll < 55 && takeable) {
          w.dispatch({ type: 'grab', id: TOKENS[i]!, grip: w.motion(TOKENS[i]!)!.pose.p });
          run(1 + r.int(60));
          // (the undo lever is allowed while the hand holds something)
          if (r.next() < 0.3) w.dispatch({ type: 'undo' });
          run(1);
          if (w.holding()) w.dispatch({ type: 'place', at: r.next() < 0.2 ? bouncedPoint() : r.next() < 0.2 ? W.funnelMouth : cupPoint(r.int(4), r.int(3)) });
          SEEN.held++;
        } else if (roll < 68) {
          lever(w, t, r.int(4));
          SEEN.levers++;
          // (review 3 item 7: with beats of 0.2 s a repair outlasts the gap between actions: a third of the pulls are
          // waited out, so the late months and the first deal's bounce are reached)
          if (r.next() < 0.35) {
            SEEN.repairsWaited++;
            for (let k = 0; k < 900 && ws(w).run !== null; k++) run(1);
          }
        } else if (roll < 72) {
          w.dispatch({ type: 'turn', id: W.handwheel, value: r.next() });
          SEEN.wheel++;
        } else if (roll < 77) {
          press(w, t, W.eject, 1);
          SEEN.ejected++;
        } else if (roll < 80 && !w.holding() && w.mode('crate-3') === 'free') {
          placeAt(w, t, 'crate-3', r.next() < 0.5 ? W.chuck : W.funnelMouth, 0);
          SEEN.second++;
        } else if (roll < 96) {
          w.dispatch({ type: 'undo' });
          SEEN.undos++;
        } else if (roll < 99) {
          w.dispatch({ type: 'reset' });
          SEEN.resets++;
        } else {
          // a hand on the docked crate: refused (eject is the way out)
          if (!w.holding()) w.dispatch({ type: 'grab', id: CRATE, grip: w.motion(CRATE)!.pose.p });
        }
        run(1 + r.int(steps(1.2)));
      }
      if (w.holding()) w.dispatch({ type: 'release', velocity: [0, 0, 0] });
      run(steps(2));
      // (fix round 1, item 1) no flag is stuck: with no run going and nothing in the hand, every flag is down within a second
      runOut(w, t, 900);
      run(steps(1));
      if (!allDown(w)) expect.fail(`session ${s} step ${w.step}: a month's flag still up a second after the bench went quiet: ${JSON.stringify(fx(w)?.months)}`);
      // (plan L3, H1, acceptance 3) docked, and the bench quiet two seconds more: no token lies loose anywhere (at rest off the
      // fixture's places); one riding the belt, shipped or down the chute is another machine's until it lands
      if (ws(w).crate === CRATE) {
        run(steps(2));
        SEEN.quietChecks++;
        const lying = TOKENS.filter((id) => w.mode(id) === 'free' && w.part(id)!.location.at === 'rest');
        if (lying.length > 0) expect.fail(`session ${s} step ${w.step}: docked and quiet, yet loose: ${lying.join(' ')}`);
      }
      // the lever until nothing is left (a run going is cancelled by the pull of its own transaction)
      for (let pulls = 0; pulls < 200 && w.undoStack().length > 0; pulls++) {
        w.dispatch({ type: 'undo' });
        run(1 + r.int(4));
      }
      run(steps(3));
      until(t, w, () => w.undoStack().length === 0, steps(3));
      const end = read(w);
      for (const [k, a] of start) {
        const b = end.get(k)!;
        if (JSON.stringify(a.value) === JSON.stringify(b.value)) continue;
        // written by the crew or the system since: not the lever's to take back (§ E5 rule 8), counted
        if (b.writer === 'system' || b.writer === 'crew') {
          SEEN.keptBySystem++;
          KEPT[k.replace(/-\d+\./, '-n.')] = (KEPT[k.replace(/-\d+\./, '-n.')] ?? 0) + 1;
          if (process.env.WORK_SOAK_WHY === '1') {
            const fx2 = t.events.filter((x) => (x.e.type === 'effect' && x.e.effect.target === k.split('.')[0] && x.e.effect.field === 'location') || x.e.type === 'undone' || x.e.type === 'workstation.aside' || x.e.type === 'reset');
            process.stderr.write(`session ${s} ${k}:\n${fx2.slice(-8).map((x) => `  ${x.step} ${x.e.type === 'effect' ? `effect ${x.e.effect.cause} ${(x.e.effect.before as { at: string }).at}->${(x.e.effect.after as { at: string }).at}` : x.e.type === 'workstation.aside' ? `aside ${x.e.part} ${x.e.wanted}` : x.e.type}`).join('\n')}\n`);
          }
          continue;
        }
        expect.fail(`session ${s}: ${k} is ${JSON.stringify(b.value)} (writer ${b.writer}) after the lever emptied the stack; it began ${JSON.stringify(a.value)}`);
      }
      // and after it all, every flag down within a second
      run(steps(1));
      if (!allDown(w)) expect.fail(`session ${s}: a month's flag still up after the lever emptied the stack`);
      SEEN.sessions++;
      w.dispose();
    }
}

describe('the workstation under a random hand', () => {
  test(`${SESSIONS} sessions: every token in exactly one place at every step; the lever back to the start at the end`, async () => {
    await soak('ws-soak', SOAK_SCENE, SESSIONS, FROM, SEEN, KEPT);
    process.stderr.write(`\nworkstation soak covered: ${JSON.stringify(SEEN)}\nkept by the crew or the system: ${JSON.stringify(KEPT)}\n`);
  }, 60 * 60_000);

  test(`${CREW_SESSIONS} sessions with the crew on their rounds: the same invariants`, async () => {
    const seen = fresh();
    const kept: Record<string, number> = {};
    await soak('ws-soak-crew', CREW_SCENE, CREW_SESSIONS, Number(process.env.WORK_SOAK_CREW_FROM ?? 1), seen, kept);
    process.stderr.write(`\nworkstation soak with the crew covered: ${JSON.stringify(seen)}\nkept by the crew or the system: ${JSON.stringify(kept)}\n`);
  }, 60 * 60_000);
});
