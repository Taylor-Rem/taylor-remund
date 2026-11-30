// Plan L2: the workstation's view keeps all its transient state in one record (view/stations/workstation-show.ts), and
// it is cut in one place. These hold what the plan's Lifecycle asks of it: a trip plays and ends where the simulation
// put the thing; a cut ends every show at once (a trip ends where it was going, so an undo's changes after it are
// trips back from there); a cut followed by a frame drawn with `snap` (a reset) draws exactly what a fresh view draws.
import { describe, expect, test } from 'vitest';
import { WS_FEEL, WorkstationShow, tripAt } from '../../../src/workshop/view/stations/workstation-show.ts';
import type { Pose } from '../../../src/workshop/sim/types.ts';

const P = (x: number, y = 1, z = -0.5): Pose => ({ p: [x, y, z], q: [0, 0, 0, 1] });
const MONTHS = 4;

/** What a show draws for a set of tokens at their targets this frame (and its trays and flags). */
function frame(s: WorkstationShow, targets: Record<string, Pose>, now: number, snap: boolean, flagsUp: boolean[], trays: number): unknown {
  if (snap) s.trays = { at: trays, from: trays, to: trays, t0: 0, dur: 0 };
  else if (s.trays.to !== trays) s.traysTo(trays, now, 0, WS_FEEL.trays);
  const out = {
    trays: s.traysAt(now),
    tokens: Object.fromEntries(Object.entries(targets).map(([id, t]) => [id, s.token(id, t, now, snap).p])),
    flags: flagsUp.map((u, m) => s.flag(m, u, 1 / 60, snap)),
    flights: s.flights.size,
    crate: s.crate,
    homes: s.homes.length,
  };
  s.frameDone();
  return out;
}

describe('the trip', () => {
  test('starts where it was, ends where the simulation has it, arcs between, and is over after its time', () => {
    const trip = { from: P(0), t0: 1, dur: 0.5, h: 0.2 };
    expect(tripAt(trip, P(1), 0.9)).toEqual(P(0));
    const mid = tripAt(trip, P(1), 1.25)!;
    expect(mid.p[0]).toBeCloseTo(0.5, 5);
    expect(mid.p[1]).toBeCloseTo(1 + 0.2, 5);
    expect(tripAt(trip, P(1), 1.5)).toBeNull();
  });
});

describe('a token in the machine', () => {
  test('first seen, it is drawn where it is; a new place is a hop from where it was drawn, ending there', () => {
    const s = new WorkstationShow(MONTHS);
    expect(s.token('a', P(0), 0, false).p).toEqual([0, 1, -0.5]);
    expect(s.flights.size).toBe(0);
    // dealt into a cup: a hop
    const d1 = s.token('a', P(1), 1, false);
    expect(d1.p).toEqual([0, 1, -0.5]);
    expect(s.flights.size).toBe(1);
    const d2 = s.token('a', P(1), 1 + WS_FEEL.hop / 2, false);
    expect(d2.p[0]).toBeGreaterThan(0.2);
    expect(d2.p[0]).toBeLessThan(0.8);
    expect(d2.p[1]).toBeGreaterThan(1);
    expect(s.token('a', P(1), 3, false).p).toEqual([1, 1, -0.5]);
    expect(s.flights.size).toBe(0);
  });

  test('moved again mid-hop: the new hop starts from where it is drawn, not from where it was going', () => {
    const s = new WorkstationShow(MONTHS);
    s.token('a', P(0), 0, false);
    s.token('a', P(1), 1, false);
    const mid = s.token('a', P(1), 1 + WS_FEEL.hop / 2, false);
    s.token('a', P(2), 1 + WS_FEEL.hop / 2, false);
    expect(s.flights.get('a')!.from.p).toEqual(mid.p);
  });

  test('with snap (reduced motion, a reset) it is drawn where the state says, with no trip', () => {
    const s = new WorkstationShow(MONTHS);
    s.token('a', P(0), 0, false);
    expect(s.token('a', P(1), 1, true).p).toEqual([1, 1, -0.5]);
    expect(s.flights.size).toBe(0);
  });
});

describe('THE cut (the plan\'s Lifecycle)', () => {
  test('every show in progress ends at once: trips where they were going, the train where it was going, no crate trip, nothing flying home', () => {
    const s = new WorkstationShow(MONTHS);
    s.token('a', P(0), 0, false);
    s.token('a', P(1), 1, false);
    s.traysTo(1, 1, 0, 1);
    s.traysAt(1.2);
    s.crate = { id: 'crate-1', trip: { from: P(0, 2), t0: 1, dur: 1, h: 0 } };
    s.homes.push({ id: 'b', tier: 0, from: P(0), to: [0, 0, 0], t0: 1 });
    s.lever = 1;
    s.cut();
    expect(s.flights.size).toBe(0);
    expect(s.drawn.get('a')!.p).toEqual([1, 1, -0.5]);
    expect(s.traysAt(1.21)).toBe(1);
    expect(s.crate).toBeNull();
    expect(s.homes).toHaveLength(0);
    expect(s.lever).toBe(-Infinity);
    // an undo's change after the cut: a hop back from where the cut left it (the motion run backwards)
    s.token('a', P(0), 1.21, false);
    expect(s.flights.get('a')!.from.p).toEqual([1, 1, -0.5]);
  });

  test('the flags are put where the state says on the frame after a cut, then swing on their springs again', () => {
    const s = new WorkstationShow(MONTHS);
    // (a new show puts its flags where the state says on its first frame, as after a cut)
    s.flag(0, false, 1 / 60, false);
    s.frameDone();
    for (let i = 0; i < 10; i++) s.flag(0, true, 1 / 60, false);
    const swinging = s.flags[0]!.a;
    expect(Math.abs(swinging)).toBeGreaterThan(0.01);
    s.cut();
    expect(s.flag(0, true, 1 / 60, false)).toBe(0);
    s.frameDone();
    expect(s.flag(1, true, 1 / 60, false)).toBeGreaterThan(WS_FEEL.flagDown);
    expect(s.flag(1, true, 1 / 60, false)).toBeLessThan(0);
  });

  test('a reset in the middle of a repair (a cut, then a frame drawn with snap) draws what a fresh view draws', () => {
    // the state after the reset: the crate out of the machine, every token in it (not drawn), every flag down
    const after = { flagsUp: [false, false, false, false], trays: 0 };
    const fresh = new WorkstationShow(MONTHS);
    const a = frame(fresh, {}, 50, true, after.flagsUp, after.trays);
    // a show in the middle of a repair: the train out, tokens hopping, a flag swinging, the crate's trip, a token flying home
    const s = new WorkstationShow(MONTHS);
    frame(s, { a: P(0), b: P(0.3) }, 0, false, [true, true, true, true], 1);
    frame(s, { a: P(1), b: P(1.3) }, 1, false, [false, true, true, true], 1);
    s.crate = { id: 'crate-1', trip: { from: P(0, 2), t0: 1, dur: 1, h: 0 } };
    s.homes.push({ id: 'c', tier: 0, from: P(0), to: [0, 0, 0], t0: 1 });
    frame(s, { a: P(1), b: P(1.3) }, 1.05, false, [false, true, true, true], 1);
    expect(s.busy(1.05)).toBe(true);
    // the reset: cut, then drawn with snap; the tokens are in the crate (not drawn: released)
    s.cut();
    s.release('a', null);
    s.release('b', null);
    const b = frame(s, {}, 50, true, after.flagsUp, after.trays);
    expect(b).toEqual(a);
    expect(s.busy(50)).toBe(false);
  });
});

describe('the flag', () => {
  test('up, it settles and rests still (it may be up a long while): no swing left after a second', () => {
    const s = new WorkstationShow(MONTHS);
    s.flag(0, false, 1 / 60, false);
    s.frameDone();
    let a = 0;
    const seen: number[] = [];
    for (let i = 0; i < 120; i++) {
      a = s.flag(0, true, 1 / 60, false);
      if (i >= 60) seen.push(a);
    }
    expect(Math.abs(a)).toBeLessThan(1e-3);
    expect(Math.max(...seen) - Math.min(...seen)).toBeLessThan(0.01);
  });
});
