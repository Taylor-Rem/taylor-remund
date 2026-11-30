// Helpers for plan L1's scenarios (the workstation and the ledger fixture, behind `withWorkstation`).
import { expect } from 'vitest';
import { benchWorld, tape, BENCH, type Tape } from './line-helpers.ts';
import { withWorkstation, WORKSTATION, LEDGER_FIXTURE } from '../../src/workshop/sim/scenes/bench.ts';
import { ledgerIds, BOUNCED } from '../../src/workshop/sim/machines/ledger-fixture.ts';
import { CARRIAGE } from '../../src/workshop/sim/machines/workstation.ts';
import { payments, rightAnswer, type LedgerPlace, type TokenState } from '../../src/workshop/sim/machines/shared/ledger-rail.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Id, LedgerFixtureView, Location, Vec3, WorkstationView } from '../../src/workshop/sim/types.ts';
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';

export { WORKSTATION, LEDGER_FIXTURE, CARRIAGE, BOUNCED };
export const W = WORKSTATION;
export const F = LEDGER_FIXTURE;
export const IDS = ledgerIds(F.id);
export const PS = payments();
export const CRATE = F.crate;
export const TOKENS = F.tokens;

/** The quiet bench (no Fetch rounds) with the workstation: the scenarios' scene. */
export const WS_SCENE: SceneDesc = withWorkstation(BENCH);

export async function wsWorld(seed: number | string, scene: SceneDesc = WS_SCENE): Promise<{ w: World; t: Tape }> {
  const w = await benchWorld(seed, { scene });
  const t = tape(w);
  t.run(10);
  return { w, t };
}

export const ws = (w: World): WorkstationView => w.machine(W.unit) as WorkstationView;
export const fx = (w: World): LedgerFixtureView | null => (ws(w).fixture as LedgerFixtureView | null) ?? null;
export const loc = (w: World, id: Id): Location => w.part(id)!.location;
export const bounced = (w: World, i: number): boolean => w.setting(TOKENS[i]!, BOUNCED) === true;
/** A month's flag (transient: the fixture's view; down with no fixture out). */
export const flagged = (w: World, m: number): boolean => fx(w)?.months[m]?.flagged === true;
/** Every flag down (or no fixture out). */
export const allDown = (w: World): boolean => [0, 1, 2, 3].every((m) => !flagged(w, m));
export const carriage = (w: World): number => w.setting(W.unit, CARRIAGE) as number;

/** A token's ledger place from its durable location (null: off the ledger's places). */
export function placeOf(l: Location): LedgerPlace | null {
  if (l.at !== 'in') return null;
  if (l.mouth === IDS.stock) return { at: 'stock' };
  if (l.mouth === IDS.bounced) return { at: 'bounced' };
  const m = /-cup-(\d+)-(\d+)$/.exec(l.mouth);
  return m && l.mouth.startsWith(F.id) ? { at: 'cup', month: Number(m[1]), rank: Number(m[2]) } : null;
}
export const cupOf = (w: World, i: number): { month: number; rank: number } | null => {
  const p = placeOf(loc(w, TOKENS[i]!));
  return p?.at === 'cup' ? { month: p.month, rank: p.rank } : null;
};
/** The board as the rules see it, read from the world. */
export function board(w: World): TokenState[] {
  return TOKENS.map((id) => ({ place: placeOf(loc(w, id)), here: w.mode(id) === 'machine' }));
}
/** Every token where the right answer says (on the machine). */
export function isRight(w: World): boolean {
  const right = rightAnswer(PS, TOKENS.map((_, i) => bounced(w, i)));
  return TOKENS.every((id, i) => {
    const p = placeOf(loc(w, id));
    const r = right[i]!;
    if (w.mode(id) !== 'machine' || !p) return false;
    return r === 'bounced' ? p.at === 'bounced' : p.at === 'cup' && p.month === r.month && p.rank === r.rank;
  });
}

/** Run until `pred` or `max` steps; returns whether it held. */
export function until(t: Tape, w: World, pred: () => boolean, max: number): boolean {
  void w; // (the world the predicate reads: named at the call for the reader)
  for (let i = 0; i < max; i++) {
    if (pred()) return true;
    t.run(1);
  }
  return pred();
}

/** The visitor takes a part and sets it at a mouth or a spot (tap-then-tap), then the world runs `after` steps. */
export function placeAt(w: World, t: Tape, id: Id, at: Id | Vec3, after = 2): void {
  const m = w.motion(id);
  if (!m) throw new Error(`no part ${id}`);
  w.dispatch({ type: 'grab', id, grip: m.pose.p });
  t.run(1);
  w.dispatch({ type: 'place', at });
  t.run(after);
}

/** Dock the ledger's crate: tap-then-tap into the chuck, and run until its first deal (L9) has finished and its checks are done. */
export function dockLedger(w: World, t: Tape, settle = true): void {
  placeAt(w, t, CRATE, W.chuck, 1);
  expect(until(t, w, () => ws(w).crate === CRATE, 120), 'the ledger crate docks').toBe(true);
  if (settle) expect(until(t, w, () => ws(w).run === null && [0, 1, 2, 3].every((m) => !flagged(w, m)) && fx(w) !== null && fx(w)!.payments.some((p) => p.bounced), 900), 'the first deal and its bounce and checks are over').toBe(true);
}

/** Where on the bed a cup is (world): a token let go at its point is caught there. */
export function cupPoint(month: number, rank: number): Vec3 {
  const t = W.bed.tilt;
  const s = F.ranks[rank]!;
  const x = F.trays[month]!;
  const out = 0.06;
  return [x, W.bed.origin[1] + out * Math.cos(t) - s * Math.sin(t), W.bed.origin[2] + out * Math.sin(t) + s * Math.cos(t)];
}
export function bouncedPoint(): Vec3 {
  const t = W.bed.tilt;
  const { x, s } = F.bounced;
  const out = 0.06;
  return [x, W.bed.origin[1] + out * Math.cos(t) - s * Math.sin(t), W.bed.origin[2] + out * Math.sin(t) + s * Math.cos(t)];
}
/** A clear spot on the open bench, in front of the machine (a token left on the bench). */
export const BENCH_SPOT = (k = 0): Vec3 => [-4.2 + 0.25 * (k % 6), 0, 1.2 + 0.25 * Math.floor(k / 6)];

/** Set a token in a cup by hand (tap-then-tap at the cup's point), and give the catch a few steps. */
export function toCup(w: World, t: Tape, i: number, month: number, rank: number): void {
  placeAt(w, t, TOKENS[i]!, cupPoint(month, rank), 3);
}
export function toBounced(w: World, t: Tape, i: number): void {
  placeAt(w, t, TOKENS[i]!, bouncedPoint(), 3);
}
export function toFunnel(w: World, t: Tape, i: number): void {
  placeAt(w, t, TOKENS[i]!, W.funnelMouth, 3);
}
export function toBench(w: World, t: Tape, i: number, k = 0): void {
  placeAt(w, t, TOKENS[i]!, BENCH_SPOT(k), 2);
}
export function press(w: World, t: Tape, id: Id, n = 1): void {
  w.dispatch({ type: 'press', id });
  t.run(n);
}
export function lever(w: World, t: Tape, month: number): void {
  const v = ws(w);
  const n = Math.max(1, v.stops);
  if (carriage(w) !== month) {
    w.dispatch({ type: 'turn', id: W.handwheel, value: n > 1 ? month / (n - 1) : 0 });
    t.run(1);
  }
  press(w, t, W.lever);
}
/** Run until the run going now has ended. */
export function runOut(w: World, t: Tape, max = 900): boolean {
  return until(t, w, () => ws(w).run === null, max);
}
