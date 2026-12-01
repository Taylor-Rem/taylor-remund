// Plan L1: the ledger fixture's pure rules (sim/machines/shared/ledger-rail.ts), each alone: the rail, the right answer
// (L2), a month's reading (L5), the repair a beat at a time (L6, L7, L8), and the lifecycles' tables. Plan L7 (2026-12-01):
// two arrangements. These first blocks are the LANES' (plan L1 as built: every tier earmarked), unchanged in what they
// expect; the MIX's own (earmarked and general money) follow, by hand-written expectation.
import { describe, expect, test } from 'vitest';
import { LEDGER_LANES, LEDGER_MIX, MONTHS, RANKS, bounceMonths, RUN_NEXT, RUN_PHASES, TOKEN_MOVES, TOKEN_PLACES, boardRight, monthRight, nextMove, payments, repairAll, rightAnswer, validRail, type LedgerPlace, type TokenState } from '../../../src/workshop/sim/machines/shared/ledger-rail.ts';
import { rng } from '../../../src/workshop/sim/rng.ts';

const PS = payments(LEDGER_LANES);
const none = PS.map(() => false);
const at = (month: number, rank: number): LedgerPlace => ({ at: 'cup', month, rank });
/** The board as the right answer has it (every token there). */
const rightBoard = (bounced: readonly boolean[]): TokenState[] => rightAnswer(PS, bounced).map((r) => ({ place: r === 'bounced' ? { at: 'bounced' } : at(r.month, r.rank), here: true }));
const stockBoard = (): TokenState[] => PS.map(() => ({ place: { at: 'stock' }, here: true }));

describe('L1 the rail: nine payments in four months, three tiers, fewer than the twelve cups', () => {
  test('the rail is well formed; a payment has a fixed place, a tier and a month', () => {
    expect(validRail(LEDGER_LANES)).toBe(true);
    expect(PS.every((p) => !p.general)).toBe(true);
    expect(PS).toHaveLength(9);
    expect(PS.length).toBeLessThan(MONTHS * RANKS);
    expect(PS.map((p) => p.tier)).toEqual([0, 1, 2, 0, 1, 2, 0, 1, 0]);
    expect(PS.map((p) => p.month)).toEqual([0, 0, 0, 1, 1, 1, 2, 2, 3]);
    expect(PS.map((p) => p.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
  test('a rail with a tier twice in a month, a gap in a tier, or as many payments as cups is refused', () => {
    const lanes = (rail: number[][]) => ({ rail, general: [] });
    expect(validRail(lanes([[0, 0], [1], [], []]))).toBe(false);
    expect(validRail(lanes([[0], [], [0], []]))).toBe(false);
    expect(validRail(lanes([[0, 1, 2], [0, 1, 2], [0, 1, 2], [0, 1, 2]]))).toBe(false);
    expect(validRail(lanes([[0], [0], [0]]))).toBe(false);
  });
});

describe('L2 the right answer is a pure function of the rail and of which payments bounced', () => {
  test('nothing bounced: each payment in its own month, in its tier\'s rank', () => {
    expect(rightAnswer(PS, none)).toEqual(PS.map((p) => ({ month: p.month, rank: p.tier })));
  });
  test('a bounce: the payment to the bounced cup, every later payment of its tier one month earlier, the last cup empty', () => {
    const b = none.map((_, i) => i === 3);
    const r = rightAnswer(PS, b);
    expect(r[3]).toBe('bounced');
    expect(r[0]).toEqual({ month: 0, rank: 0 });
    expect(r[6]).toEqual({ month: 1, rank: 0 });
    expect(r[8]).toEqual({ month: 2, rank: 0 });
    // the other tiers are untouched
    for (const i of [1, 2, 4, 5, 7]) expect(r[i]).toEqual({ month: PS[i]!.month, rank: PS[i]!.tier });
  });
  test('the same inputs, the same answer (pure)', () => {
    const b = none.map((_, i) => i === 1 || i === 6);
    expect(rightAnswer(PS, b)).toEqual(rightAnswer(PS, [...b]));
  });
});

describe('L5 a month reads right when its cups hold exactly what the right answer puts there', () => {
  test('the right board reads right in every month; a token out of its cup makes its month wrong, and no other', () => {
    const b = rightBoard(none);
    for (let m = 0; m < MONTHS; m++) expect(monthRight(PS, none, b, m)).toBe(true);
    const lifted = b.map((t, i) => (i === 4 ? { ...t, here: false } : t)); // in a hand: its place still recorded
    expect(monthRight(PS, none, lifted, 1)).toBe(false);
    expect(monthRight(PS, none, lifted, 0)).toBe(true);
  });
  test('a bounced payment still in its cup makes its month wrong, and the later months of its tier', () => {
    const dealt = rightBoard(none);
    const b = none.map((_, i) => i === 3);
    expect(monthRight(PS, b, dealt, 0)).toBe(true);
    expect(monthRight(PS, b, dealt, 1)).toBe(false);
    expect(monthRight(PS, b, dealt, 2)).toBe(false);
    expect(monthRight(PS, b, dealt, 3)).toBe(false);
    expect(boardRight(PS, b, rightBoard(b))).toBe(true);
  });
});

describe('L6 the repair, a beat at a time', () => {
  test('from month two after a bounce in month two: month one is left as it is; months two to four come right', () => {
    const b = none.map((_, i) => i === 3);
    const after = repairAll(PS, b, rightBoard(none), 1);
    expect(boardRight(PS, b, after)).toBe(true);
  });
  test('a wipe moves only the month\'s cups to stock; a deal pulls a payment back from a later month', () => {
    const b = none.map((_, i) => i === 3);
    const board = rightBoard(none);
    const w = nextMove(PS, b, board, 1, 'wiping');
    expect(w).toEqual({ token: 3, from: at(1, 0), to: { at: 'stock' } });
    // with month two's cups empty, the deal routes payment 3 to the bounced cup and brings payment 6 back from month three
    const wiped = board.map((t) => (t.place?.at === 'cup' && t.place.month === 1 ? { place: { at: 'stock' } as LedgerPlace, here: true } : t));
    const moves = [];
    let cur = wiped;
    for (let k = 0; k < 10; k++) {
      const mv = nextMove(PS, b, cur, 1, 'dealing');
      if (!mv) break;
      moves.push(mv);
      cur = cur.map((t, i) => (i === mv.token ? { place: mv.to, here: true } : t));
    }
    expect(moves.map((m) => m.token)).toEqual([3, 4, 5, 6]);
    expect(moves.find((m) => m.token === 6)).toEqual({ token: 6, from: at(2, 0), to: at(1, 0) });
    expect(moves.find((m) => m.token === 3)?.to).toEqual({ at: 'bounced' });
  });
  test('a cup it is told to leave alone is neither wiped nor dealt into; a token it may not move is skipped', () => {
    const board = rightBoard(none);
    expect(nextMove(PS, none, board, 0, 'wiping', new Set(['0-0']))).toEqual({ token: 1, from: at(0, 1), to: { at: 'stock' } });
    expect(nextMove(PS, none, stockBoard(), 0, 'dealing', new Set(['0-0']))?.token).toBe(1);
    expect(nextMove(PS, none, stockBoard(), 0, 'dealing', new Set(), new Set([0]))?.token).toBe(1);
  });
  test('L8 it conjures nothing: a payment not on the machine is not dealt and its cup stays empty', () => {
    const board: TokenState[] = stockBoard().map((t, i) => (i === 4 ? { place: null, here: false } : t));
    const after = repairAll(PS, none, board, 0);
    expect(after[4]).toEqual({ place: null, here: false });
    expect(after.some((t) => t.place?.at === 'cup' && t.place.month === 1 && t.place.rank === 1)).toBe(false);
    expect(monthRight(PS, none, after, 1)).toBe(false);
    for (const m of [0, 2, 3]) expect(monthRight(PS, none, after, m)).toBe(true);
  });
  test('a cup claimed by a token a hand has lifted out is not dealt into (it is still that token\'s)', () => {
    const board = rightBoard(none).map((t, i) => (i === 0 ? { ...t, here: false } : i === 3 ? { place: { at: 'stock' } as LedgerPlace, here: true } : t));
    // payment 0 lifted out of (0, 0): the deal of month one leaves (0, 0) alone, and (1, 0) gets payment 3 back
    const after = repairAll(PS, none, board, 0);
    expect(after[0]).toEqual(board[0]);
    expect(after[3]).toEqual({ place: at(1, 0), here: true });
  });
});

describe('L7 the repair from month one with every token on the machine gives the right answer, whatever the board (pure model)', () => {
  test('2,000 random boards and bounces', () => {
    const r = rng('ledger-rail-l7');
    for (let n = 0; n < 2000; n++) {
      const bounced = PS.map(() => r.next() < 0.2);
      // every token somewhere on the machine: in stock, the bounced cup (only a bounced one), or any free cup
      const free = new Set<string>();
      for (let m = 0; m < MONTHS; m++) for (let k = 0; k < RANKS; k++) free.add(`${m}-${k}`);
      const board: TokenState[] = PS.map((p) => {
        const roll = r.next();
        if (roll < 0.25) return { place: { at: 'stock' }, here: true };
        if (roll < 0.35 && bounced[p.index]) return { place: { at: 'bounced' }, here: true };
        const cups = [...free];
        if (cups.length === 0) return { place: { at: 'stock' }, here: true };
        const c = r.pick(cups);
        free.delete(c);
        const [m, k] = c.split('-').map(Number) as [number, number];
        return { place: at(m, k), here: true };
      });
      const after = repairAll(PS, bounced, board, 0);
      expect(boardRight(PS, bounced, after), `board ${n}: ${JSON.stringify(board.map((t) => t.place))} bounced ${JSON.stringify(bounced)}`).toBe(true);
    }
  });
});

// ───────────────────────── plan L7: the mix (earmarked money and general money) ─────────────────────────

const MX = payments(LEDGER_MIX);
const noneM = MX.map(() => false);
/** The right answer, written short: `mr` a cup (month m, rank r), `B` the bounced cup. */
const short = (bounced: readonly boolean[]): string[] => rightAnswer(MX, bounced).map((r) => (r === 'bounced' ? 'B' : `${r.month}${r.rank}`));
const rightBoardM = (bounced: readonly boolean[]): TokenState[] => rightAnswer(MX, bounced).map((r) => ({ place: r === 'bounced' ? { at: 'bounced' } : at(r.month, r.rank), here: true }));
const only = (i: number): boolean[] => MX.map((_, k) => k === i);

describe('plan L7 the mix: the rail and validRail restated', () => {
  test('nine payments: the rent pool every month, credits in months one and three, general money in months one to three; only tier 2 is general', () => {
    expect(validRail(LEDGER_MIX)).toBe(true);
    expect(MX.map((p) => p.tier)).toEqual([0, 1, 2, 0, 2, 0, 1, 2, 0]);
    expect(MX.map((p) => p.month)).toEqual([0, 0, 0, 1, 1, 2, 2, 2, 3]);
    expect(MX.map((p) => p.general)).toEqual([false, false, true, false, true, false, false, true, false]);
  });
  test('refused: a month out of tier order, a tier twice, as many payments as cups, an earmarked payment a fresh deal puts outside its own month, a general tier out of range', () => {
    const mix = (rail: number[][], general = [2]) => ({ rail, general });
    expect(validRail(mix([[2, 0], [0], [0], [0]]))).toBe(false);
    expect(validRail(mix([[0, 0], [0], [0], [0]]))).toBe(false);
    expect(validRail(mix([[0, 1, 2], [0, 1, 2], [0, 1, 2], [0, 1, 2]]))).toBe(false);
    // the second credit, received in month three, would be dealt into month two's credit cup with nothing bounced
    expect(validRail(mix([[0, 1], [0], [0, 1], [0]]))).toBe(false);
    expect(validRail(mix([[0, 1, 2], [0, 2], [0, 1, 2], [0]], [3]))).toBe(false);
    expect(validRail(mix([[0, 1, 2], [0, 2], [0, 1, 2]]))).toBe(false);
  });
});

describe('plan L7 the mix: the right answer, by hand', () => {
  test('nothing bounced: each earmarked payment in its own month and row; month two\'s general money pays month two\'s credit charge (there is no credit that month), and month three\'s general money pays month two\'s general charge', () => {
    expect(short(noneM)).toEqual(['00', '01', '02', '10', '11', '20', '21', '12', '30']);
  });
  test('each single payment bounced', () => {
    // the rent of month one: month one's general money (2) covers it; month two's general (4) then pays month one's general charge
    expect(short(only(0))).toEqual(['B', '01', '00', '10', '02', '20', '11', '12', '30']);
    // a credit of month one: general money covers the hole (2 into the credit's row), the rest of the general money moves up after it
    expect(short(only(1))).toEqual(['00', 'B', '01', '10', '02', '20', '11', '12', '30']);
    expect(short(only(2))).toEqual(['00', '01', 'B', '10', '02', '20', '11', '12', '30']);
    // the rent of month two (the first bounce): month two's general money (4) covers it; month three's credit (6) moves back a month into its own row
    expect(short(only(3))).toEqual(['00', '01', '02', 'B', '10', '20', '11', '12', '30']);
    expect(short(only(4))).toEqual(['00', '01', '02', '10', 'B', '20', '11', '12', '30']);
    // the rent of month three: no general money after it in that month; month four's rent (8) moves back into its row
    expect(short(only(5))).toEqual(['00', '01', '02', '10', '11', 'B', '21', '12', '20']);
    expect(short(only(6))).toEqual(['00', '01', '02', '10', '11', '20', 'B', '12', '30']);
    expect(short(only(7))).toEqual(['00', '01', '02', '10', '11', '20', '21', 'B', '30']);
    expect(short(only(8))).toEqual(['00', '01', '02', '10', '11', '20', '21', '12', 'B']);
  });
  test('earmarked money never leaves its row; general money never pays a charge before it is due', () => {
    for (let set = 0; set < 1 << MX.length; set++) {
      const b = MX.map((_, k) => (set & (1 << k)) !== 0);
      rightAnswer(MX, b).forEach((r, k) => {
        const p = MX[k]!;
        if (r === 'bounced') return expect(b[k]).toBe(true);
        if (!p.general) expect(r.rank).toBe(p.tier);
        expect(r.month).toBeLessThanOrEqual(p.month);
      });
    }
  });
  test('a bounce raises the flags of the months it changes: month three\'s general payment, which pays month two\'s charge, raises month two\'s too', () => {
    expect(bounceMonths(MX, noneM, 7)).toEqual([1, 2, 3]);
    expect(bounceMonths(MX, noneM, 3)).toEqual([1, 2, 3]);
    expect(bounceMonths(MX, noneM, 8)).toEqual([3]);
    // the lanes: its own month on, always
    PS.forEach((p) => expect(bounceMonths(PS, none, p.index)).toEqual([0, 1, 2, 3].filter((m) => m >= p.month)));
  });
});

describe('plan L7 the mix: the repair', () => {
  test('a month is dealt earmarked money first, then general: after the rent of month two bounces, month two\'s deal is 3 to the bounced cup, 6 back from month three into its row, then 4 and 7 into the holes', () => {
    const b = only(3);
    const dealt = rightBoardM(noneM);
    const wiped = dealt.map((t) => (t.place?.at === 'cup' && t.place.month === 1 ? { place: { at: 'stock' } as LedgerPlace, here: true } : t));
    const moves = [];
    let cur = wiped;
    for (let k = 0; k < 10; k++) {
      const mv = nextMove(MX, b, cur, 1, 'dealing');
      if (!mv) break;
      moves.push(mv);
      cur = cur.map((t, i) => (i === mv.token ? { place: mv.to, here: true } : t));
    }
    expect(moves).toEqual([
      { token: 3, from: { at: 'stock' }, to: { at: 'bounced' } },
      { token: 6, from: at(2, 1), to: at(1, 1) },
      { token: 4, from: { at: 'stock' }, to: at(1, 0) },
      { token: 7, from: { at: 'stock' }, to: at(1, 2) },
    ]);
    expect(boardRight(MX, b, repairAll(MX, b, dealt, 1))).toBe(true);
  });
  test('a credit bounced by hand, repaired from month one: general money on the credit\'s row', () => {
    const b = only(1);
    const after = repairAll(MX, b, rightBoardM(noneM).map((t, i) => (i === 1 ? { place: { at: 'bounced' } as LedgerPlace, here: true } : t)), 0);
    expect(boardRight(MX, b, after)).toBe(true);
    expect(after[2]!.place).toEqual(at(0, 1));
    expect(MX[2]!.general).toBe(true);
  });
  test('L8 in the mix: a general payment in a hand is not dealt; its hole stays empty, and no other money is conjured into it', () => {
    const board: TokenState[] = MX.map((_, i) => (i === 4 ? { place: null, here: false } : { place: { at: 'stock' }, here: true }));
    const after = repairAll(MX, noneM, board, 0);
    expect(after[4]).toEqual({ place: null, here: false });
    expect(after.some((t) => t.place?.at === 'cup' && t.place.month === 1 && t.place.rank === 1)).toBe(false);
    expect(monthRight(MX, noneM, after, 1)).toBe(false);
  });
  test('L7 for the mix: 2,000 random boards and bounces, repaired from month one, are right', () => {
    const r = rng('ledger-rail-l7-mix');
    for (let n = 0; n < 2000; n++) {
      const bounced = MX.map(() => r.next() < 0.2);
      const free = new Set<string>();
      for (let m = 0; m < MONTHS; m++) for (let k = 0; k < RANKS; k++) free.add(`${m}-${k}`);
      const board: TokenState[] = MX.map((p) => {
        const roll = r.next();
        if (roll < 0.25) return { place: { at: 'stock' }, here: true };
        if (roll < 0.35 && bounced[p.index]) return { place: { at: 'bounced' }, here: true };
        const cups = [...free];
        if (cups.length === 0) return { place: { at: 'stock' }, here: true };
        const c = r.pick(cups);
        free.delete(c);
        const [m, k] = c.split('-').map(Number) as [number, number];
        return { place: at(m, k), here: true };
      });
      const after = repairAll(MX, bounced, board, 0);
      expect(boardRight(MX, bounced, after), `board ${n}: ${JSON.stringify(board.map((t) => t.place))} bounced ${JSON.stringify(bounced)}`).toBe(true);
    }
  });
});

describe('the lifecycles\' tables (plan Lifecycle)', () => {
  test('Run: wiping → dealing → wiping | bouncing | done; bouncing → done; done is the end', () => {
    expect(RUN_PHASES).toEqual(['wiping', 'dealing', 'bouncing', 'done']);
    expect(RUN_NEXT.wiping).toEqual(['dealing']);
    expect(RUN_NEXT.dealing).toEqual(['wiping', 'bouncing', 'done']);
    expect(RUN_NEXT.bouncing).toEqual(['done']);
    expect(RUN_NEXT.done).toEqual([]);
  });
  test('Token: six places; nothing moves a token out of a hand, out of the bounced cup, or while it is away', () => {
    expect(TOKEN_PLACES).toEqual(['cup', 'bounced', 'stock', 'hand', 'loose', 'away']);
    expect(TOKEN_MOVES.hand).toEqual([]);
    expect(TOKEN_MOVES.away).toEqual([]);
    expect(TOKEN_MOVES.bounced).toEqual([]);
    expect(TOKEN_MOVES.loose).toEqual(['cup', 'bounced', 'stock']);
  });
});
