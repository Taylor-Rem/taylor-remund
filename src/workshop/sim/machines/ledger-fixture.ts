/**
 * Plan L1 (behind `withWorkstation`, off): the ledger as a fixture of the workstation (the seam: shared/fixture.ts; the
 * machine: workstation.ts; its pure rules, and what it stands for and nothing more: shared/ledger-rail.ts). It arrives
 * in the ledger's crate and comes out onto the bed when the crate docks. Simulation only: nothing here is drawn.
 *
 * Its rules (plan L1 to L9), each a test in tests/scenario/workstation.test.ts:
 * - L1 The tokens are loose parts (kind `tool`), one a payment, each with a fixed place in the true order (the rail)
 *   and a tier. Four months of cups in three ranks, and the bounced cup (any number); nine payments, twelve cups.
 * - L2 The right answer is `rightAnswer` (pure, shared/ledger-rail.ts), of the spec's arrangement (plan L7: the mix by
 *   default, earmarked and general money; the lanes, every tier earmarked).
 * - L3 A cup holds one token in the machine's custody. A hand may take any token (out of a cup, the bounced cup, the
 *   rail) and let it go: over an empty cup it is caught there; over the bounced cup it is caught there and its payment is
 *   bounced, durably; in the funnel (the machine's) it goes back to stock, its own place on the rail; anywhere else it is
 *   a loose part on the bench. A cup claimed by a token (even one a hand has lifted out and not yet let go) takes no other.
 * - L4 A hand's change to a month raises that month's flag at once (lifting a token out of one of its cups raises it
 *   as the hand takes it, and it stays up while the token is in the hand); a bounce raises the flag of every month from
 *   the earliest whose right answer it changes (its own, in the lanes; in the mix it may be older) to the last
 *   (`bounceMonths`). The flag is transient (the plan's Lifecycle, amended after review 2): nothing durable is written for it.
 * - L5 A moment later (`LEDGER_FIXTURE_TUNING.check`) the month is checked: its flag comes down, and it reads right or
 *   wrong (`monthRight`, read from the board: the view shows the reading of a month whose flag is down).
 * - L6 The lever at month m: for each month from m to the last, in turn, the month is wiped to stock and dealt again
 *   from the rail, a beat a token, the earmarked money first and then the general; bounced payments go to their cup. One transaction (the lever's): one pull of UNDO
 *   takes the whole repair back; UNDO during it stops it.
 * - L7 After the lever at month one with every token on the machine, the board equals the right answer.
 * - L8 It conjures nothing: a token in a hand or on the bench is not dealt; its cup stays empty, its month wrong.
 * - L9 The first docking (the board as it starts: every token in stock, nothing bounced) deals the board, a run under
 *   the docking's transaction, and then one payment bounces (`firstBounce`): its token stays in its cup, bounced.
 *
 * Its durable fields (each with one writer, below): each token's `location` (the world's field; written here only by
 * `moveToken`, and by the world when a hand lets a token go on the bench), and each payment's `bounced` (on the token's
 * id; `bounceChange`). Nothing else.
 *
 * No token is ever lost for good. Wherever the bench takes one (riding the belt, shipped and sent back up the chute,
 * thrown off the edge and back up the chute, pushed along by the crew: Fetch and Revert handle crates only), it comes
 * back to the bench as a loose part the visitor can carry to the funnel. And eject brings every one of the fixture's
 * tokens back into its crate wherever it is: at once, those loose on the bench, in the air or down the chute; the rest
 * as soon as they come to rest on the bench while the crate is away (one in the hand when it is let go, one riding the
 * belt or shipped when it comes back), each charged to whatever left it there while that is on the stack, else the
 * system's.
 *
 * The lifecycles it keeps (the plan's Lifecycle section):
 * - Token: exactly one of `cup`, `bounced`, `stock`, `hand`, `loose`, `away` (`where`: read from the token's durable
 *   location and its body). `moveToken` is the one writer of a token's place and refuses an illegal move by name
 *   (`TOKEN_MOVES`, shared/ledger-rail.ts).
 * - Month: `clean → flagged → clean` (`MONTH_NEXT`), TRANSIENT (amended after review 2: as a durable field an undo
 *   could bring it back up with no check pending, for good). Up while a run is working on the month or has it still to
 *   do, while a token lifted out of one of its cups is in the hand, and for a moment (`check`) after any change to it: a
 *   hand's, a bounce, a deal, an undo's or a reset's restore of any of its tokens or bounces, a cancelled run. `touch`
 *   is the one writer of that moment; a moment always runs out, so a flag cannot stick. No commit writes it, UNDO does
 *   not restore it, and the Button's bracket freezes it (the moments resume where they were when the rung ends).
 * - Payment: `bounced` false to true only (`bounceChange` never writes false); back only by UNDO or reset.
 * - Run: `running(month, wiping | dealing)` (`RUN_PHASES`, `RUN_NEXT` in shared/ledger-rail.ts; `setPhase` refuses an
 *   illegal step by name). A run never overwrites what a newer action wrote: a cup a newer action changed since the run
 *   began is left alone (`skipCups`), and a token the history will not let it move (rule 7) is skipped (`skipTokens`).
 */
import type { Cause, Id, LedgerFixtureView, Location, Pose, Restore, SimEvent, StationId, Vec3 } from '../types.ts';
import type { CommitResult, LostReason, SimContext } from '../context.ts';
import type { Change } from '../history.ts';
import type { Effect } from '../types.ts';
import { steps } from '../clock.ts';
import { admits, isTxn, type Fixture, type FixtureFactory, type FixtureHost, type FixtureRun } from './shared/fixture.ts';
import { LEDGER_MIX, MONTHS, RANKS, RUN_NEXT, TOKEN_MOVES, bounceMonths, cupKey, destination, monthRight, nextMove, occupied, payments, validRail, type Destination, type LedgerArrangement, type LedgerLayout, type LedgerPlace, type Payment, type RunPhase, type TokenPlace, type TokenState } from './shared/ledger-rail.ts';

/** A payment's durable bounce, on its token's id. */
export const BOUNCED = 'bounced';

/** Tune here. Seconds, units, units per second. */
export const LEDGER_FIXTURE_TUNING = {
  /** A month is checked this long after its flag was raised (L5). */
  check: 0.8,
  /** (L3, H2) A token let go no further below or above the bed's face than this counts as over a tray (`destination`). */
  over: [-0.05, 0.5] as const,
  /** ...and is caught only if let go no faster than this (thrown harder, it flies, lands and comes home: H1). */
  catchSpeed: 4,
  /** (L3, H1) A token at rest off the fixture's places goes home this long after it came to rest. */
  home: 0.6,
} as const;

/** The month's flag's states (transient), declared once with their legal transitions (plan Lifecycle "Month", amended). */
export const MONTH_STATES = ['clean', 'flagged'] as const;
export type MonthState = (typeof MONTH_STATES)[number];
/** clean → flagged (a change to the month, a run, a lift); flagged → flagged (another: its moment starts again); flagged → clean (the moment runs out: the check). */
export const MONTH_NEXT: Readonly<Record<MonthState, readonly MonthState[]>> = { clean: ['flagged'], flagged: ['flagged', 'clean'] };

export interface LedgerFixtureSpec {
  /** The fixture's id (its places' and months' ids start with it). */
  readonly id: Id;
  /** The project crate that carries it. */
  readonly crate: Id;
  /** Its tokens: one loose part per payment, in rail order, each `stowedIn` `<id>-stock`. */
  readonly tokens: readonly Id[];
  /** (Plan L7) How the tiers meet: the rail and which tiers are general money (default `LEDGER_MIX`; `LEDGER_LANES` the lanes). */
  readonly arrangement?: LedgerArrangement;
  /** Where its places are on the bed: each month's tray (x), each rank (s), the bounced cup (x, s), and how far off the face a token lies in a cup. */
  readonly trays: readonly number[];
  readonly ranks: readonly number[];
  readonly bounced: { readonly x: number; readonly s: number };
  readonly out: number;
  /** (L3, H2) Half a month tray's width, half the bounced tray's, and the trays' extent down the slope (s): over a tray is anywhere over its board. */
  readonly trayHalf: number;
  readonly bouncedHalf: number;
  readonly trayS: readonly [number, number];
  /** L9: the payment that bounces after the first deal. */
  readonly firstBounce: number;
}

export function ledgerFixture(spec: LedgerFixtureSpec): FixtureFactory {
  return (host) => createLedgerFixture(host, spec);
}

/** (L3, H2) The layout `destination` reads, from a fixture's spec: the catch's and the ghost's one source. */
export function ledgerLayout(spec: LedgerFixtureSpec): LedgerLayout {
  return { trays: spec.trays, trayHalf: spec.trayHalf, ranks: spec.ranks, trayS: spec.trayS, bounced: spec.bounced, bouncedHalf: spec.bouncedHalf, out: LEDGER_FIXTURE_TUNING.over };
}

/** The ids of a ledger fixture's places. */
export const ledgerIds = (id: Id) => ({
  stock: `${id}-stock`,
  bounced: `${id}-bounced`,
  cup: (month: number, rank: number) => `${id}-cup-${month}-${rank}`,
});

export interface LedgerFixture extends Fixture {
  view(): LedgerFixtureView;
  /** Where each token is (exactly one place): for the tests and the view. */
  where(i: number): TokenPlace;
  /** The one writer of a token's place (exported for the lifecycle tests): refused by name, or done. */
  moveToken(i: number, to: LedgerPlace, cause: Cause, commit?: (c: readonly Change[]) => CommitResult): { readonly ok: true } | { readonly ok: false; readonly refused: string };
  /** The one writer of a payment's bounce (exported for the lifecycle tests): the change, or why there is none. */
  bounceChange(i: number, to: boolean): Change | { readonly refused: string };
  /** Is month `m` flagged now (transient)? */
  flagged(m: number): boolean;
  /** (L3, H2) Where token `i` would go if let go at world point `p` now (the one rule, `destination`). */
  destinationAt(i: number, p: Vec3): Destination;
  /** (L3, H1) THE one writer of a token's going home (to stock: back into the crate while it is away, home to the rail while docked); refused by name, or done. */
  goHome(i: number): { readonly ok: true; readonly cause: Cause } | { readonly ok: false; readonly refused: string };
}

export function createLedgerFixture(host: FixtureHost, spec: LedgerFixtureSpec): LedgerFixture {
  const ctx: SimContext = host.ctx;
  const T = LEDGER_FIXTURE_TUNING;
  const arrangement = spec.arrangement ?? LEDGER_MIX;
  if (!validRail(arrangement)) throw new Error(`ledger fixture ${spec.id}: the arrangement is not well formed`);
  const ps: readonly Payment[] = payments(arrangement);
  const tokens = spec.tokens;
  if (tokens.length !== ps.length) throw new Error(`ledger fixture ${spec.id}: ${tokens.length} tokens for ${ps.length} payments`);
  if (spec.trays.length !== MONTHS || spec.ranks.length !== RANKS) throw new Error(`ledger fixture ${spec.id}: ${MONTHS} trays and ${RANKS} ranks`);
  if (!Number.isInteger(spec.firstBounce) || spec.firstBounce < 0 || spec.firstBounce >= ps.length) throw new Error(`ledger fixture ${spec.id}: no payment ${spec.firstBounce}`);
  const ID = ledgerIds(spec.id);
  for (const t of tokens) {
    const p = ctx.scene.parts.find((x) => x.id === t);
    if (!p || p.kind !== 'tool' || p.stowedIn !== ID.stock) throw new Error(`ledger fixture ${spec.id}: ${t} is not a tool of this scene that starts in ${ID.stock}`);
  }
  const index = new Map(tokens.map((t, i) => [t, i]));
  for (const t of tokens) ctx.defineSetting(t, BOUNCED, false, (v) => typeof v === 'boolean');

  // ── places ──
  const placeOf = (l: Location | undefined): LedgerPlace | null => {
    if (!l || l.at !== 'in') return null;
    if (l.mouth === ID.stock) return { at: 'stock' };
    if (l.mouth === ID.bounced) return { at: 'bounced' };
    const m = /^(.*)-cup-(\d+)-(\d+)$/.exec(l.mouth);
    if (!m || m[1] !== spec.id) return null;
    const month = Number(m[2]), rank = Number(m[3]);
    return month < MONTHS && rank < RANKS ? { at: 'cup', month, rank } : null;
  };
  const station: StationId = host.station;
  const locOf = (p: LedgerPlace): Location => ({ at: 'in', station, mouth: p.at === 'stock' ? ID.stock : p.at === 'bounced' ? ID.bounced : ID.cup(p.month, p.rank) });
  const placeId = (p: LedgerPlace | null): Id => (p === null ? 'loose' : p.at === 'cup' ? ID.cup(p.month, p.rank) : p.at === 'stock' ? ID.stock : ID.bounced);
  const loc = (i: number): Location | undefined => ctx.part(tokens[i]!)?.location;
  const bounced = (i: number): boolean => ctx.setting(tokens[i]!, BOUNCED) === true;
  const bouncedAll = (): boolean[] => tokens.map((_, i) => bounced(i));

  /** Tokens in the machine's custody (taken by this fixture). */
  const mine = new Set<Id>();
  const here = (i: number): boolean => mine.has(tokens[i]!) && ctx.mode(tokens[i]!) === 'machine';
  const board = (): TokenState[] => tokens.map((_, i) => ({ place: placeOf(loc(i)), here: here(i) }));

  /** Where token `i` is: exactly one of six (plan Lifecycle "Token"). */
  function where(i: number): TokenPlace {
    const id = tokens[i]!;
    const m = ctx.mode(id);
    const p = placeOf(loc(i));
    if (m === 'held') return 'hand';
    if (m === 'machine' && mine.has(id) && p) return p.at;
    if (m === 'gone' && p) return 'away';
    // on the bench, in the air, down the chute, in another machine, shipped: a loose part
    return 'loose';
  }

  // ── where a token lies in each place ──
  const half = (i: number): number => ctx.halfExtents(tokens[i]!)?.[1] ?? 0.008;
  function poseOf(i: number, p: LedgerPlace): Pose {
    if (p.at === 'cup') return host.bed(spec.trays[p.month]!, spec.ranks[p.rank]!, spec.out);
    if (p.at === 'bounced') {
      // stacked, in rail order, as many as there are
      const k = tokens.filter((_, j) => j < i && placeOf(loc(j))?.at === 'bounced').length;
      return host.bed(spec.bounced.x, spec.bounced.s, spec.out + k * 2 * half(i));
    }
    const r = host.rail(i, tokens.length);
    return { p: [r.p[0], r.p[1] + half(i), r.p[2]], q: r.q };
  }

  /** Put token `i` where its durable place says, in the machine's custody (out), or away in its crate. False: not now (a hand, the crew). */
  function seat(i: number, teleport = true): boolean {
    const id = tokens[i]!;
    const p = placeOf(loc(i));
    if (!p) return true; // a loose part: where it is
    const m = ctx.mode(id);
    if (!host.out()) {
      if (m === 'gone') return true;
      if (m === 'held' || m === 'crew' || (m === 'machine' && !mine.has(id))) return false;
      mine.delete(id);
      ctx.stow(id, ctx.pose(id) ?? poseOf(i, p));
      return true;
    }
    if (m === 'held' || m === 'crew' || (m === 'machine' && !mine.has(id))) return false;
    const at = poseOf(i, p);
    if (m === 'gone' || m === 'chute') ctx.launch(id, at, [0, 0, 0], [0, 0, 0], null);
    if (!mine.has(id) || ctx.mode(id) !== 'machine') {
      if (!ctx.take(id, host.id)) return false;
      mine.add(id);
    }
    ctx.drive(id, at, teleport);
    return true;
  }
  /** Tokens an undo or a reset put back that could not be seated yet (in the crew's hands): seated when they can be. */
  const pending = new Set<number>();

  // ── the one writer of a payment's bounce ──
  function bounceChange(i: number, to: boolean): Change | { readonly refused: string } {
    if (to !== true) return { refused: 'payment.unbounce' }; // false to true only; back only by UNDO or reset
    if (bounced(i)) return { refused: 'payment.bounced' };
    return { target: tokens[i]!, field: BOUNCED, after: true };
  }

  // ── a month's flag: transient (the plan's Lifecycle "Month", amended) ──
  /** Per month, the step its moment runs out (it is up until then). */
  const until: number[] = Array.from({ length: MONTHS }, () => -Infinity);
  /** While a Button rung is bracketed the moments are frozen: the step the rung began (null: not frozen). */
  let frozenAt: number | null = null;
  /** What the flags last showed (for the events that say a flag went up, or came down with its reading). */
  const shown: boolean[] = Array.from({ length: MONTHS }, () => false);
  const now = (): number => frozenAt ?? ctx.clock.step;
  /** THE one writer of a month's flag: a change to the month starts its moment again (clean → flagged, flagged → flagged). */
  function touch(months: readonly number[]): void {
    for (const m of months) if (m >= 0 && m < MONTHS && MONTH_NEXT[monthState(m)].includes('flagged')) until[m] = Math.max(until[m]!, now() + steps(T.check));
  }
  /** Up while a run is working on the month or has it still to do, and until its moment runs out (only while out on the bed). */
  function flagged(m: number): boolean {
    if (!host.out()) return false;
    if (run !== null && m >= run.month) return true;
    return now() < until[m]!;
  }
  const monthState = (m: number): MonthState => (flagged(m) ? 'flagged' : 'clean');
  /** The months a token's place belongs to: a cup's month; the bounced cup is its payment's month. */
  const monthsOf = (i: number, p: LedgerPlace | null): number[] => (p?.at === 'cup' ? [p.month] : p?.at === 'bounced' ? [ps[i]!.month] : []);
  /** Say each flag that went up, and each that came down with its reading (L5), since last said. */
  function sayFlags(): void {
    const b = board();
    const bs = bouncedAll();
    for (let m = 0; m < MONTHS; m++) {
      const f = flagged(m);
      if (f === shown[m]) continue;
      shown[m] = f;
      if (f) ctx.emit({ type: 'ledger.flagged', id: spec.id, month: m });
      else if (host.out()) ctx.emit({ type: 'ledger.checked', id: spec.id, month: m, right: monthRight(ps, bs, b, m) });
    }
  }

  /** The months a hand's move of token `i` from `before` to `after` changes (L4). */
  function touchedMonths(i: number, before: LedgerPlace | null, after: LedgerPlace | null, bouncing: boolean): number[] {
    const out: number[] = [];
    if (before?.at === 'cup') out.push(before.month);
    if (after?.at === 'cup') out.push(after.month);
    const p = ps[i]!;
    if (before?.at === 'bounced' || after?.at === 'bounced') out.push(p.month);
    // (plan L7: in the mix a bounce can change an older month than its own: general money received after it moves)
    if (bouncing) out.push(...bounceMonths(ps, bouncedAll(), i));
    return out;
  }

  /** Effects this fixture committed (the world's own, for a hand letting go, are told apart by not being here). */
  const own = new WeakSet<Effect>();
  const ownCommit = (commit: (c: readonly Change[]) => CommitResult) => (c: readonly Change[]): CommitResult => {
    const r = commit(c);
    for (const e of r.effects) own.add(e);
    return r;
  };

  // ── the one writer of a token's place ──
  function moveToken(i: number, to: LedgerPlace, cause: Cause, commit: (c: readonly Change[]) => CommitResult = (c) => ctx.commit(c, cause)): { readonly ok: true } | { readonly ok: false; readonly refused: string } {
    const from = where(i);
    if (!(TOKEN_MOVES[from] as readonly string[]).includes(to.at)) return { ok: false, refused: `token.${from}-to-${to.at}` };
    // (while its crate is away, only back into it: a loose token gathered to stock, and so away with it)
    if (!host.out() && !(from === 'loose' && to.at === 'stock')) return { ok: false, refused: 'token.away' };
    if (ctx.bracketed) return { ok: false, refused: 'token.bracketed' };
    if (to.at === 'cup' && occupied(board(), to, i)) return { ok: false, refused: 'token.cup-taken' };
    const id = tokens[i]!;
    const changes: Change[] = [{ target: id, field: 'location', after: locOf(to) }];
    if (to.at === 'bounced') {
      const b = bounceChange(i, true);
      if ('target' in b) changes.push(b);
    }
    // the token's place and its bounce belong together: whole or not at all
    if (!admits(ctx, changes, cause)) return { ok: false, refused: 'token.changed-since' };
    const r = ownCommit(commit)(changes);
    if (r.refused.length > 0) return { ok: false, refused: 'token.changed-since' };
    seat(i);
    return { ok: true };
  }

  /** A hand's placing: token `i` (loose) to `to`, under `cause`; its months' flags raised (L3, L4). */
  function handPlace(i: number, to: LedgerPlace, cause: Cause): boolean {
    const before = placeOf(loc(i));
    const bouncing = to.at === 'bounced' && !bounced(i);
    const r = moveToken(i, to, cause);
    if (!r.ok) return false;
    if (bouncing) ctx.emit({ type: 'ledger.bounced', id: spec.id, part: tokens[i]!, by: 'hand' });
    touch(touchedMonths(i, before, to, bouncing));
    return true;
  }

  // ── the run (L6, L9) ──
  let run: LedgerRun | null = null;
  class LedgerRun implements FixtureRun {
    month: number;
    phase: RunPhase = 'wiping';
    readonly from: number;
    readonly skipCups = new Set<string>();
    readonly skipTokens = new Set<number>();
    /** Effects this run committed (anything else that moves a token is a newer action: its cups are left alone). */
    readonly mine = new WeakSet<Effect>();
    readonly bounceAfter: number | null;
    constructor(from: number, bounceAfter: number | null) {
      this.month = from;
      this.from = from;
      this.bounceAfter = bounceAfter;
      // (the run the fixture hears for: a newer action's moves are noted from now)
      run = this;
    }
    cancel(): void {
      if (run !== this) return;
      // (cancelled: the months it was working on, or had still to do, have their moment and come down)
      touch(Array.from({ length: MONTHS - this.month }, (_, k) => this.month + k));
      run = null;
    }
    get state() {
      return { stop: this.from, phase: this.phase };
    }
    /** The one writer of a run's phase: an illegal step is refused by name (a bug: it throws). */
    setPhase(to: RunPhase): void {
      if (!RUN_NEXT[this.phase].includes(to)) throw new Error(`ledger run: ${this.phase} -> ${to} is not a step a run takes`);
      this.phase = to;
    }
    beat(commit: (changes: readonly Change[]) => CommitResult, cause: Cause): 'beat' | 'done' {
      if (run !== this) return 'done'; // cancelled (an undo, an eject, a reset): nothing more
      const c = ownCommit((ch) => {
        const r = commit(ch);
        for (const e of r.effects) this.mine.add(e);
        return r;
      });
      for (let guard = 0; guard < 4 * (tokens.length + MONTHS * RANKS); guard++) {
        if (this.phase === 'done') return this.end();
        if (this.phase === 'bouncing') {
          const i = this.bounceAfter!;
          const b = bounceChange(i, true);
          if ('target' in b && admits(ctx, [b], cause) && c([b]).refused.length === 0) {
            ctx.emit({ type: 'ledger.bounced', id: spec.id, part: tokens[i]!, by: 'deal' });
            touch(touchedMonths(i, null, null, true));
          }
          this.setPhase('done');
          return this.end();
        }
        const mv = nextMove(ps, bouncedAll(), board(), this.month, this.phase, this.skipCups, this.skipTokens);
        if (!mv) {
          if (this.phase === 'wiping') {
            this.setPhase('dealing');
            continue;
          }
          // the month dealt: its moment, then its flag comes down
          touch([this.month]);
          if (this.month + 1 < MONTHS) {
            this.month++;
            this.setPhase('wiping');
            continue;
          }
          this.setPhase(this.bounceAfter !== null ? 'bouncing' : 'done');
          continue;
        }
        const r = moveToken(mv.token, mv.to, cause, c);
        if (!r.ok) {
          // refused by name (a hand has it, a newer action wrote it, the cup was taken): skipped, never thrown
          this.skipTokens.add(mv.token);
          continue;
        }
        ctx.emit({ type: 'workstation.beat', id: host.id, fixture: spec.id, part: tokens[mv.token]!, from: placeId(mv.from), to: placeId(mv.to) });
        return 'beat';
      }
      return 'beat';
    }
    end(): 'done' {
      if (run === this) {
        touch([this.month]);
        run = null;
      }
      return 'done';
    }
  }

  /** The board as it starts: every token in stock, nothing bounced (its first docking deals it, L9). */
  const fresh = (): boolean => tokens.every((_, i) => placeOf(loc(i))?.at === 'stock' && !bounced(i));

  // ── (L3, H2) where a let-go token goes: the one rule, at the moment of release ──
  const layout = ledgerLayout(spec);
  function destinationAt(i: number, p: Vec3): Destination {
    return destination(layout, board(), i, host.toBed(p));
  }
  /** Tokens let go by a hand in the last step: where they were let go, and how fast (`heard`; caught in the next `pre`). */
  const released = new Map<number, { p: Vec3; speed: number }>();

  // ── (L3, H1) a token at rest off the fixture's places goes home: the moment before it does (transient) ──
  /** Per token, the step it came to rest off the fixture's places (it goes home `T.home` later). Transient: cut by a grab, an undo or a reset of it, an eject; frozen in a Button rung. */
  const restSince = new Map<number, number>();
  /** Is token `i` at rest off the fixture's places (free, settled, its durable place a rest on the bench or wherever)? */
  const offAtRest = (i: number): boolean => ctx.mode(tokens[i]!) === 'free' && ctx.settled(tokens[i]!) && loc(i)?.at === 'rest';
  /**
   * THE one writer of a token's going home (H1; the away gathering of fix round 1 is the same act): back to its place in
   * stock, through `moveToken`, charged to the transaction that left it where it lies while that is on the stack (so
   * rule 7 cannot refuse it, and one pull takes back the drop and the homing together), else the system's. Only a token
   * at rest off the fixture's places goes home (`token.not-at-rest` otherwise: in a hand, moving, in another machine's
   * hands, already home); after it, it is in the machine's custody (docked) or in its crate (away).
   */
  function goHome(i: number): { readonly ok: true; readonly cause: Cause } | { readonly ok: false; readonly refused: string } {
    if (!offAtRest(i)) return { ok: false, refused: 'token.not-at-rest' };
    // (the writer may be NEWER than the drop: a rest written again inside a later action's window, the lever's, is
    // charged to it (§ E5 D2). Probed in review 3 and accepted: one pull of that action then takes the drop's place, the
    // homing and its repair back together, the token straight back in its original cup.)
    const w = ctx.writer(tokens[i]!, 'location');
    const cause: Cause = isTxn(w) && ctx.history.stack().some((t) => t.id === w) ? w : 'system';
    const r = moveToken(i, { at: 'stock' }, cause);
    restSince.delete(i);
    if (!r.ok) return r;
    ctx.emit({ type: host.out() ? 'ledger.homed' : 'ledger.gathered', id: spec.id, part: tokens[i]! });
    return { ok: true, cause };
  }

  const fixture: LedgerFixture = {
    id: spec.id,
    crate: spec.crate,
    stops: MONTHS,
    parts: tokens,
    where,
    moveToken,
    bounceChange,
    flagged,
    destinationAt,
    goHome,

    arrive(how) {
      for (let i = 0; i < tokens.length; i++) if (!seat(i)) pending.add(i);
      if (how === 'dock' && fresh()) return new LedgerRun(0, spec.firstBounce);
      return null;
    },

    gather() {
      // its loose tokens (on the bench, in the air, down the chute) go back to stock with it; one in a hand stays there,
      // one in another machine's hands (riding the belt, on the platen) is that machine's
      const out: Change[] = [];
      for (let i = 0; i < tokens.length; i++) {
        const m = ctx.mode(tokens[i]!);
        if (m === 'free' || m === 'chute') out.push({ target: tokens[i]!, field: 'location', after: locOf({ at: 'stock' }) });
      }
      return out;
    },

    depart() {
      if (run) run = null;
      // (H1) away, the away rule takes over: no moment runs on
      released.clear();
      restSince.clear();
      for (let i = 0; i < tokens.length; i++) {
        const id = tokens[i]!;
        const m = ctx.mode(id);
        if (!placeOf(loc(i))) continue;
        if ((m === 'machine' && mine.has(id)) || m === 'free' || m === 'chute') {
          mine.delete(id);
          ctx.stow(id, ctx.pose(id) ?? poseOf(i, { at: 'stock' }));
        }
      }
    },

    feed(part, cause) {
      const i = index.get(part);
      if (i === undefined || where(i) !== 'loose') return false;
      return handPlace(i, { at: 'stock' }, cause);
    },

    run(k): FixtureRun {
      // (the workstation asks only for a stop over one of its trays: `stops`; anything else is a bug)
      if (!Number.isInteger(k) || k < 0 || k >= MONTHS) throw new Error(`ledger fixture ${spec.id}: no tray at stop ${k}`);
      return new LedgerRun(k, null);
    },

    pre() {
      if (ctx.bracketed) return;
      for (const i of [...pending]) {
        if (!placeOf(loc(i))) pending.delete(i);
        else if (seat(i)) pending.delete(i);
      }
      if (!host.out()) {
        released.clear();
        restSince.clear();
        // away: a token of it that comes to rest on the bench goes back into the crate at once (eject brings every one
        // back: one let go from the hand, one back from the belt or the dock, as each lands). The one writer of going home.
        for (let i = 0; i < tokens.length; i++) if (offAtRest(i)) goHome(i);
        sayFlags();
        return;
      }
      // L4: a token lifted out of a cup (or the bounced cup) raises its month's flag as the hand takes it, and keeps it
      // up while it is in the hand (its place is still recorded there until it lands)
      for (let i = 0; i < tokens.length; i++) if (ctx.mode(tokens[i]!) === 'held') touch(monthsOf(i, placeOf(loc(i))));
      // every token in the machine's hands where its place says (the bounced cup's stack moves when one leaves it)
      for (let i = 0; i < tokens.length; i++) {
        const id = tokens[i]!;
        const p = placeOf(loc(i));
        if (p && mine.has(id) && ctx.mode(id) === 'machine') ctx.drive(id, poseOf(i, p));
      }
      // L3 (plan L3, H2): a token a hand let go in the last step goes where the one rule (`destination`) says from where
      // it was let go: a cup, the bounced cup (caught at once), or home (it falls, comes to rest, and goes home: H1).
      // Thrown harder than `catchSpeed`, it flies.
      for (const [i, r] of released) {
        released.delete(i);
        const id = tokens[i]!;
        if (ctx.mode(id) !== 'free' || r.speed > T.catchSpeed) continue;
        const to = destination(layout, board(), i, host.toBed(r.p));
        if (to.at === 'home') continue;
        // only a visitor's action places a token in a cup: a release no visitor made (an undo that drops a held part, the
        // crew's, the system's) is not caught. (Plan L3, review 3: the old guard's other half, "only the visitor's NEWEST
        // action", is gone. It stopped the soak's session 52, a token lying still since an older placing caught into a cup
        // a newer action had emptied, so that undoing the newer put a second token in that cup. That cannot happen now:
        // the catch runs only here, in the step after a hand lets go, inside the release's window, which § E5 D2 charges
        // to the newest action; a token lying still is never caught; `destination` and `moveToken` both refuse a claimed
        // cup. Bring it back if a catch ever runs outside a release's window, with the session-52 test made to fail
        // without it.)
        const cause = ctx.history.chargeMachine(id);
        if (!isTxn(cause)) continue;
        handPlace(i, to, cause);
      }
      // H1: a token at rest off the fixture's places (on the bench, behind or inside the machine, on the dock's pad) goes
      // home to the rail a moment after it came to rest (not in a hand, nor in another machine's hands: theirs until let go)
      const t = now();
      for (let i = 0; i < tokens.length; i++) {
        if (!offAtRest(i)) {
          restSince.delete(i);
          continue;
        }
        const s0 = restSince.get(i);
        if (s0 === undefined) restSince.set(i, t);
        else if (t - s0 >= steps(T.home)) goHome(i);
      }
      sayFlags();
    },

    lost(part: Id, why: LostReason) {
      void why;
      mine.delete(part);
      const i = index.get(part);
      if (i !== undefined) {
        released.delete(i);
        restSince.delete(i);
      }
    },

    restored(restores: readonly Restore[], all: boolean) {
      for (let i = 0; i < tokens.length; i++) {
        const named = restores.some((r) => r.target === tokens[i] && r.field === 'location');
        if (!all && !named) continue;
        // (H1: an undo or a reset of it cuts its moment; if it is left at rest off the fixture, its moment starts again)
        restSince.delete(i);
        released.delete(i);
        if (seat(i)) pending.delete(i);
        else pending.add(i);
      }
      // an undo's or a reset's restore of a token or a bounce is a change to its months: their moment, then the check
      for (const r of restores) {
        const i = index.get(r.target);
        if (i === undefined) continue;
        if (r.field === 'location') touch([...monthsOf(i, placeOf(r.from as Location)), ...monthsOf(i, placeOf(r.to as Location))]);
        else if (r.field === BOUNCED) touch(touchedMonths(i, null, null, true));
      }
    },

    reset() {
      run = null;
      until.fill(-Infinity);
      pending.clear();
      released.clear();
      restSince.clear();
    },

    heard(events: readonly SimEvent[]) {
      for (const e of events) {
        // (L3, H2) a token let go by a hand: where, and how fast (caught, or not, in the next step's `pre`)
        if (e.type === 'part.released') {
          const i = index.get(e.id);
          const p = i === undefined || !host.out() ? null : ctx.pose(e.id);
          if (i !== undefined && p) released.set(i, { p: [p.p[0], p.p[1], p.p[2]], speed: e.speed });
          continue;
        }
        if (e.type !== 'effect' || e.effect.field !== 'location') continue;
        const i = index.get(e.effect.target);
        if (i === undefined) continue;
        const before = placeOf(e.effect.before as Location);
        const after = placeOf(e.effect.after as Location);
        // a newer action moved a token while a run goes: the cups it left and entered are that action's (the run leaves them)
        if (run && !run.mine.has(e.effect)) for (const p of [before, after]) if (p?.at === 'cup') run.skipCups.add(cupKey(p));
        // the world wrote a token's place off the ledger (a hand let it go on the bench, the chute brought it back): L4
        // (a moment is transient: started here, said in the next step's `pre`)
        if (!own.has(e.effect) && before && !after) touch(touchedMonths(i, before, null, false));
      }
    },

    bracket(on: boolean) {
      // the Button's rung freezes the moments: each resumes where it was when the rung ends
      if (on) frozenAt = ctx.clock.step;
      else if (frozenAt !== null) {
        const d = ctx.clock.step - frozenAt;
        for (let m = 0; m < MONTHS; m++) until[m] = until[m]! + d;
        // (H1) and the tokens' moments at rest before going home
        for (const [i, s0] of restSince) restSince.set(i, s0 + d);
        frozenAt = null;
      }
    },

    view(): LedgerFixtureView {
      const b = board();
      const bs = bouncedAll();
      return {
        kind: 'ledger-fixture',
        id: spec.id,
        months: Array.from({ length: MONTHS }, (_, m) => ({ flagged: flagged(m), right: monthRight(ps, bs, b, m) })),
        payments: ps.map((p, i) => {
          const w = where(i);
          const pl = b[i]!.place;
          return { part: tokens[i]!, tier: p.tier, month: p.month, general: p.general, bounced: bs[i]!, place: w, cup: w === 'cup' && pl?.at === 'cup' ? { month: pl.month, rank: pl.rank } : null, claim: pl?.at === 'cup' ? { month: pl.month, rank: pl.rank } : null };
        }),
        run: run ? { from: run.from, month: run.month, phase: run.phase } : null,
      };
    },
  };
  return fixture;
}
