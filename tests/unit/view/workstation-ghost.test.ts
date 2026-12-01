// Plan L3, H2 (and review 3 item 1): the ghost the view draws and the catch the simulation makes are ONE rule. The view's
// `ghostDestination` must answer exactly what the simulation's `destination` answers, on the same claims, at every held
// point: random boards (cups claimed by tokens in cups, and by a token lifted out by a hand) and random points over and
// around the bed. A view with a rule of its own (a taken-cup check of its own, reaches of its own) fails here.
import { describe, expect, test } from 'vitest';
import { ghostDestination } from '../../../src/workshop/view/workstation/views.ts';
import { destination, boardOfView, ledgerLayout, bedGeometry, LEDGER_FIXTURE_SPEC, WORKSTATION, LEDGER_FIXTURE } from '../../../src/workshop/sim/index.ts';
import type { LedgerFixtureView } from '../../../src/workshop/sim/types.ts';
import { rng } from '../../../src/workshop/sim/rng.ts';

const L = ledgerLayout(LEDGER_FIXTURE_SPEC);
const G = bedGeometry(WORKSTATION.bed);

function randomView(r: ReturnType<typeof rng>): LedgerFixtureView {
  const taken = new Set<string>();
  const payments = LEDGER_FIXTURE.tokens.map((part, i) => {
    const roll = r.int(4);
    let claim: { month: number; rank: number } | null = null;
    if (roll < 2) {
      const month = r.int(4), rank = r.int(3);
      if (!taken.has(`${month}${rank}`)) {
        taken.add(`${month}${rank}`);
        claim = { month, rank };
      }
    }
    // roll 2: lifted out by a hand (its body not in the cup, its claim kept)
    const place = claim ? (roll === 1 ? 'hand' : 'cup') : roll === 3 ? 'stock' : 'loose';
    return { part, tier: 0, month: 0, general: false, bounced: false, place, cup: place === 'cup' ? claim : null, claim };
  });
  return { kind: 'ledger-fixture', id: LEDGER_FIXTURE.id, months: [0, 1, 2, 3].map(() => ({ flagged: false, right: false })), payments, run: null };
}

describe('the ghost and the catch are one rule (plan L3, H2)', () => {
  test('at 4,000 random held points over random boards, the view answers exactly what the simulation answers', () => {
    const r = rng('ghost-rule');
    let cups = 0, bounced = 0, home = 0;
    for (let k = 0; k < 4000; k++) {
      const fx = randomView(r);
      const i = r.int(LEDGER_FIXTURE.tokens.length);
      const p = G.bed(-0.2 + r.next() * 2.2, -0.2 + r.next() * 1.0, -0.1 + r.next() * 0.8).p;
      const want = destination(L, boardOfView(fx.payments), i, G.toBed(p));
      expect(ghostDestination(fx, LEDGER_FIXTURE.tokens[i]!, p)).toEqual(want);
      if (want.at === 'cup') cups++;
      else if (want.at === 'bounced') bounced++;
      else home++;
    }
    // every answer reached many times
    expect(Math.min(cups, bounced, home)).toBeGreaterThan(100);
  });

  test('a cup claimed by a token a hand has lifted out is not offered to another (the claim, not the body)', () => {
    const fx = randomView(rng('ghost-claim'));
    const lifted = { ...fx, payments: fx.payments.map((p, i) => (i === 0 ? { ...p, place: 'hand', cup: null, claim: { month: 0, rank: 0 } } : { ...p, place: 'stock', cup: null, claim: null })) };
    const p = G.bed(LEDGER_FIXTURE.trays[0]!, LEDGER_FIXTURE.ranks[0]!, 0.1).p;
    expect(ghostDestination(lifted, LEDGER_FIXTURE.tokens[5]!, p)).toEqual({ at: 'cup', month: 0, rank: 1 });
    // and its own claim does not count against it
    expect(ghostDestination(lifted, LEDGER_FIXTURE.tokens[0]!, p)).toEqual({ at: 'cup', month: 0, rank: 0 });
  });
});
