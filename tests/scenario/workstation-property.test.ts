// Plan L1, acceptance (2): L7 as a seeded property over random sessions of hands (WORK_PROPERTY sessions, default 300;
// WORK_PROPERTY_FROM the first seed). Each session docks the ledger (its first deal and bounce), then a random hand does
// whatever it likes to the board (tokens into any cup, the bounced cup, the funnel, the bench, thrown, held across a
// repair; repairs from any month, left running or not; the lever pulled back), then every token is brought back onto the
// machine through the funnel, and the lever is pulled at month one. The board must then equal the right answer for the
// payments that have bounced. Sessions run thirty to a world, "Reset the workshop" between them.
import { describe, expect, test } from 'vitest';
import { wsWorld, ws, fx, isRight, until, placeAt, cupPoint, bouncedPoint, toCup, toBounced, toFunnel, toBench, lever, runOut, W, CRATE, TOKENS } from './workstation-helpers.ts';
import { rng } from '../../src/workshop/sim/rng.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Tape } from './line-helpers.ts';

const SESSIONS = Number(process.env.WORK_PROPERTY ?? 300);
const FROM = Number(process.env.WORK_PROPERTY_FROM ?? 0);
const PER_WORLD = 30;
const SEEN = { sessions: 0, actions: 0, cup: 0, bounced: 0, funnel: 0, bench: 0, thrown: 0, held: 0, levers: 0, undos: 0, wrongBefore: 0 };

/** Bring every token back onto the machine: those on the bench through the funnel, those in the air or the chute once they land. */
function gather(w: World, t: Tape, s: number): void {
  if (w.holding()) {
    w.dispatch({ type: 'place', at: W.funnelMouth });
    t.run(3);
  }
  for (let round = 0; round < 40; round++) {
    const out = fx(w)!.payments.map((p, i) => ({ p, i })).filter(({ p }) => p.place === 'loose' || p.place === 'hand');
    if (out.length === 0) return;
    for (const { i } of out) {
      const m = w.mode(TOKENS[i]!);
      if (m === 'free' || m === 'machine') toFunnel(w, t, i);
    }
    t.run(20);
  }
  throw new Error(`session ${s}: tokens still off the machine: ${JSON.stringify(fx(w)!.payments.map((p) => p.place))}`);
}

describe('L7 as a property: after the lever at month one with every token on the machine, the board is right, whatever was done', () => {
  test(`${SESSIONS} random sessions`, async () => {
    let s = FROM;
    while (s < FROM + SESSIONS) {
      const { w, t } = await wsWorld(`ws-prop-${s}`);
      for (let k = 0; k < PER_WORLD && s < FROM + SESSIONS; k++, s++) {
        const r = rng(`ws-prop-session-${s}`);
        placeAt(w, t, CRATE, W.chuck, 1);
        expect(until(t, w, () => ws(w).crate === CRATE && ws(w).run === null, 600), `session ${s}: docked and dealt`).toBe(true);
        const n = 4 + r.int(14);
        for (let a = 0; a < n; a++) {
          SEEN.actions++;
          const i = r.int(TOKENS.length);
          const roll = r.int(100);
          const m = w.mode(TOKENS[i]!);
          const takeable = m === 'free' || m === 'machine';
          if (roll < 28 && takeable) {
            toCup(w, t, i, r.int(4), r.int(3));
            SEEN.cup++;
          } else if (roll < 38 && takeable) {
            toBounced(w, t, i);
            SEEN.bounced++;
          } else if (roll < 48 && takeable) {
            toFunnel(w, t, i);
            SEEN.funnel++;
          } else if (roll < 58 && takeable) {
            toBench(w, t, i, a);
            SEEN.bench++;
          } else if (roll < 66 && takeable) {
            // thrown gently off the bed, toward the visitor
            w.dispatch({ type: 'grab', id: TOKENS[i]!, grip: w.motion(TOKENS[i]!)!.pose.p });
            t.run(3);
            w.dispatch({ type: 'release', velocity: [r.next() * 2 - 1, 1 + r.next(), 0.5 + r.next() * 1.5] });
            SEEN.thrown++;
          } else if (roll < 74 && takeable) {
            // held across a moment (a repair may be dealing), then let go over some cup or the bounced cup
            w.dispatch({ type: 'grab', id: TOKENS[i]!, grip: w.motion(TOKENS[i]!)!.pose.p });
            t.run(1 + r.int(40));
            w.dispatch({ type: 'place', at: r.next() < 0.2 ? bouncedPoint() : cupPoint(r.int(4), r.int(3)) });
            SEEN.held++;
          } else if (roll < 88) {
            lever(w, t, r.int(4));
            SEEN.levers++;
          } else {
            // the lever pulled back (never the docking itself: the session ends at the machine)
            const top = w.undoStack().at(-1);
            if (top && top.subject !== CRATE) {
              w.dispatch({ type: 'undo' });
              SEEN.undos++;
            }
          }
          t.run(1 + r.int(25));
        }
        runOut(w, t);
        gather(w, t, s);
        runOut(w, t);
        expect(fx(w)!.payments.every((p) => p.place === 'cup' || p.place === 'bounced' || p.place === 'stock'), `session ${s}: every token on the machine`).toBe(true);
        if (!isRight(w)) SEEN.wrongBefore++;
        lever(w, t, 0);
        expect(runOut(w, t), `session ${s}: the repair ends`).toBe(true);
        expect(isRight(w), `session ${s}: the board equals the right answer (${JSON.stringify(fx(w)!.payments.map((p) => [p.place, p.cup, p.bounced]))})`).toBe(true);
        SEEN.sessions++;
        w.dispatch({ type: 'reset' });
        t.run(5);
      }
      w.dispose();
    }
    process.stderr.write(`\nL7 property covered: ${JSON.stringify(SEEN)}\n`);
    expect(SEEN.sessions).toBe(SESSIONS);
  }, 60 * 60_000);
});
