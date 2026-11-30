import { describe, expect, test } from 'vitest';
import { wsWorld, ws, fx, dockLedger, TOKENS, cupOf, isRight, lever, runOut, flagged, bounced, until } from './workstation-helpers.ts';

describe('smoke', () => {
  test('dock, first deal, lever at month one', async () => {
    const { w, t } = await wsWorld('ws-smoke');
    dockLedger(w, t);
    process.stderr.write(`\n${JSON.stringify(fx(w)!.payments.map((p) => [p.place, p.cup, p.bounced]))}\n`);
    process.stderr.write(`${JSON.stringify(fx(w)!.months)}\n`);
    expect(TOKENS.every((_, i) => cupOf(w, i) !== null)).toBe(true);
    expect(bounced(w, 3)).toBe(true);
    lever(w, t, 0);
    expect(ws(w).run).not.toBeNull();
    expect(runOut(w, t)).toBe(true);
    until(t, w, () => [0, 1, 2, 3].every((m) => !flagged(w, m)), 200);
    process.stderr.write(`${JSON.stringify(fx(w)!.payments.map((p) => [p.place, p.cup, p.bounced]))}\n`);
    process.stderr.write(`${JSON.stringify(fx(w)!.months)}\n`);
    expect(isRight(w)).toBe(true);
    w.dispose();
  }, 60_000);
});
