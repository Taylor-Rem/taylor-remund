// Plan L7, X3: earmarked money and general money told apart by eye, and only by what the simulation says (each payment's
// tier and `general`): an earmarked coin wears its row's ring, the earmarked rows' cups their colour; general money and
// the general row are plain; the lanes (no general money) show none of it.
import { describe, expect, test } from 'vitest';
import { ringedRows, tokenLooks } from '../../../src/workshop/view/workstation/views.ts';
import { LEDGER_LANES, LEDGER_MIX, payments } from '../../../src/workshop/sim/machines/shared/ledger-rail.ts';

describe('plan L7 the earmark, drawn from the simulation', () => {
  test('the mix: rent and credits ringed in their rows\' colours, general money plain; both earmarked rows\' cups coloured', () => {
    const ps = payments(LEDGER_MIX);
    expect(tokenLooks(ps)).toEqual(ps.map((p) => ({ tier: p.tier, mark: p.tier === 2 ? null : p.tier })));
    expect(tokenLooks(ps).map((l) => l.mark)).toEqual([0, 1, null, 0, null, 0, 1, null, 0]);
    expect(ringedRows(ps)).toEqual([true, true]);
  });
  test('the lanes: every tier earmarked, none general: nothing is told apart, nothing ringed (drawn as before)', () => {
    const ps = payments(LEDGER_LANES);
    expect(tokenLooks(ps).every((l) => l.mark === null)).toBe(true);
    expect(tokenLooks(ps).map((l) => l.tier)).toEqual([0, 1, 2, 0, 1, 2, 0, 1, 0]);
    expect(ringedRows(ps)).toEqual([false, false]);
  });
  test('a row no earmarked money pays is not coloured', () => {
    const ps = payments({ rail: [[0, 2], [0, 2], [0], [0]], general: [2] });
    expect(ringedRows(ps)).toEqual([true, false]);
  });
});
