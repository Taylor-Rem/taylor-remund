/**
 * Plan L1 (behind `withWorkstation`, off): the ledger as a fixture of the workstation (the seam: shared/fixture.ts; the
 * machine: workstation.ts; its pure rules, and what it stands for and nothing more: shared/ledger-rail.ts). It arrives
 * in the ledger's crate and comes out onto the bed when the crate docks. Simulation only: nothing here is drawn.
 *
 * Its rules (plan L1 to L9), each a test in tests/scenario/workstation.test.ts:
 * - L1 The tokens are loose parts (kind `tool`), one a payment, each with a fixed place in the true order (the rail)
 *   and a tier. Four months of cups in three ranks, and the bounced cup (any number); nine payments, twelve cups.
 * - L2 The right answer is `rightAnswer` (pure, shared/ledger-rail.ts).
 * - L3 A cup holds one token in the machine's custody. A hand may take any token (out of a cup, the bounced cup, the
 *   rail) and let it go: over an empty cup it is caught there; over the bounced cup it is caught there and its payment is
 *   bounced, durably; in the funnel (the machine's) it goes back to stock, its own place on the rail; anywhere else it is
 *   a loose part on the bench. A cup claimed by a token (even one a hand has lifted out and not yet let go) takes no other.
 * - L4 A hand's change to a month raises that month's flag at once (a durable field per month); a bounce raises its
 *   month's and every later one's.
 * - L5 A moment later (`LEDGER_FIXTURE_TUNING.check`) the month is checked: its flag comes down, and it reads right or
 *   wrong (`monthRight`, read from the board: the view shows the reading of a month whose flag is down).
 * - L6 The lever at month m: for each month from m to the last, in turn, the month is wiped to stock and dealt again
 *   from the rail, a beat a token; bounced payments go to their cup. One transaction (the lever's): one pull of UNDO
 *   takes the whole repair back; UNDO during it stops it.
 * - L7 After the lever at month one with every token on the machine, the board equals the right answer.
 * - L8 It conjures nothing: a token in a hand or on the bench is not dealt; its cup stays empty, its month wrong.
 * - L9 The first docking (the board as it starts: every token in stock, nothing bounced) deals the board, a run under
 *   the docking's transaction, and then one payment bounces (`firstBounce`): its token stays in its cup, bounced.
 *
 * Its durable fields (each with one writer, below): each token's `location` (the world's field; written here only by
 * `moveToken`, and by the world when a hand lets a token go on the bench), each payment's `bounced` (on the token's id;
 * `bounceChange`), each month's `flagged` (on `<id>-month-<m>`; `raiseFlags`, `lowerFlag`).
 *
 * The lifecycles it keeps (the plan's Lifecycle section):
 * - Token: exactly one of `cup`, `bounced`, `stock`, `hand`, `loose`, `away` (`where`: read from the token's durable
 *   location and its body). `moveToken` is the one writer of a token's place and refuses an illegal move by name
 *   (`TOKEN_MOVES`, shared/ledger-rail.ts).
 * - Month: `clean → flagged → clean` (`MONTH_NEXT`): raised by a hand's change (`raiseFlags`), lowered by the check or
 *   by a deal (`lowerFlag`). A check is work under the transaction that raised the flag: an undo of it cancels the check.
 * - Payment: `bounced` false to true only (`bounceChange` never writes false); back only by UNDO or reset.
 * - Run: `running(month, wiping | dealing)` (`RUN_PHASES`, `RUN_NEXT` in shared/ledger-rail.ts; `setPhase` refuses an
 *   illegal step by name). A run never overwrites what a newer action wrote: a cup a newer action changed since the run
 *   began is left alone (`skipCups`), and a token the history will not let it move (rule 7) is skipped (`skipTokens`).
 */
import type { Cause, Id, LedgerFixtureView, Location, Pose, Restore, SimEvent, StationId } from '../types.ts';
import type { CommitResult, LostReason, SimContext } from '../context.ts';
import type { Change, Job } from '../history.ts';
import type { Effect } from '../types.ts';
import { steps } from '../clock.ts';
import { admits, isTxn, jobCause, type Fixture, type FixtureFactory, type FixtureHost, type FixtureRun, type FixtureWanted } from './shared/fixture.ts';
import { LEDGER_RAIL, MONTHS, RANKS, RUN_NEXT, TOKEN_MOVES, cupKey, monthRight, nextMove, occupied, payments, validRail, type LedgerPlace, type Payment, type RunPhase, type TokenPlace, type TokenState } from './shared/ledger-rail.ts';

/** A payment's durable bounce, on its token's id. */
export const BOUNCED = 'bounced';
/** A month's durable flag, on `<fixture>-month-<m>`. */
export const FLAGGED = 'flagged';

/** Tune here. Seconds, units, units per second. */
export const LEDGER_FIXTURE_TUNING = {
  /** A month is checked this long after its flag was raised (L5). */
  check: 0.8,
  /** A token let go within this of a cup's middle (along the bed and down its slope), and no further off the bed's face than `catchOut`, is caught there. */
  catchReach: 0.075,
  catchOut: 0.5,
  /** ...and no faster than this. */
  catchSpeed: 4,
  /** The bounced cup is wider: its reach. */
  bouncedReach: 0.1,
} as const;

/** The month's flag's states, declared once with their legal transitions (plan Lifecycle "Month"). */
export const MONTH_STATES = ['clean', 'flagged'] as const;
export type MonthState = (typeof MONTH_STATES)[number];
/** clean → flagged (a hand's change); flagged → flagged (another change: the newer owns it, and its check); flagged → clean (the check, a deal). */
export const MONTH_NEXT: Readonly<Record<MonthState, readonly MonthState[]>> = { clean: ['flagged'], flagged: ['flagged', 'clean'] };

export interface LedgerFixtureSpec {
  /** The fixture's id (its places' and months' ids start with it). */
  readonly id: Id;
  /** The project crate that carries it. */
  readonly crate: Id;
  /** Its tokens: one loose part per payment, in rail order, each `stowedIn` `<id>-stock`. */
  readonly tokens: readonly Id[];
  /** The rail (default `LEDGER_RAIL`). */
  readonly rail?: readonly (readonly number[])[];
  /** Where its places are on the bed: each month's tray (x), each rank (s), the bounced cup (x, s), and how far off the face a token lies in a cup. */
  readonly trays: readonly number[];
  readonly ranks: readonly number[];
  readonly bounced: { readonly x: number; readonly s: number };
  readonly out: number;
  /** L9: the payment that bounces after the first deal. */
  readonly firstBounce: number;
}

export function ledgerFixture(spec: LedgerFixtureSpec): FixtureFactory {
  return (host) => createLedgerFixture(host, spec);
}

/** The ids of a ledger fixture's places and months. */
export const ledgerIds = (id: Id) => ({
  stock: `${id}-stock`,
  bounced: `${id}-bounced`,
  cup: (month: number, rank: number) => `${id}-cup-${month}-${rank}`,
  month: (m: number) => `${id}-month-${m}`,
});

export interface LedgerFixture extends Fixture {
  view(): LedgerFixtureView;
  /** Where each token is (exactly one place): for the tests and the view. */
  where(i: number): TokenPlace;
  /** The one writer of a token's place (exported for the lifecycle tests): refused by name, or done. */
  moveToken(i: number, to: LedgerPlace, cause: Cause, commit?: (c: readonly Change[]) => CommitResult): { readonly ok: true } | { readonly ok: false; readonly refused: string };
  /** The one writer of a payment's bounce (exported for the lifecycle tests): the change, or why there is none. */
  bounceChange(i: number, to: boolean): Change | { readonly refused: string };
  /** The one writer of a month's flag (exported for the lifecycle tests). */
  lowerFlag(m: number, cause: Cause, commit?: (c: readonly Change[]) => CommitResult): 'lowered' | 'clean' | 'refused';
}

export function createLedgerFixture(host: FixtureHost, spec: LedgerFixtureSpec): LedgerFixture {
  const ctx: SimContext = host.ctx;
  const T = LEDGER_FIXTURE_TUNING;
  const rail = spec.rail ?? LEDGER_RAIL;
  if (!validRail(rail)) throw new Error(`ledger fixture ${spec.id}: the rail is not well formed`);
  const ps: readonly Payment[] = payments(rail);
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
  for (let m = 0; m < MONTHS; m++) ctx.defineSetting(ID.month(m), FLAGGED, false, (v) => typeof v === 'boolean');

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

  // ── the one writer of a month's flag, and its check ──
  const flagged = (m: number): boolean => ctx.setting(ID.month(m), FLAGGED) === true;
  const monthState = (m: number): MonthState => (flagged(m) ? 'flagged' : 'clean');
  /** Pending checks: per month, work under the transaction that raised its flag (an undo of it cancels the check). */
  const checks = new Map<number, { job: Job; at: number }>();
  /** Raise these months' flags under `cause` (a hand's change, L4) and schedule each one's check. */
  function raiseFlags(months: readonly number[], cause: Cause, commit: (c: readonly Change[]) => CommitResult = (c) => ctx.commit(c, cause)): void {
    if (ctx.bracketed) return;
    for (const m of [...new Set(months)].sort((a, b) => a - b)) {
      if (!MONTH_NEXT[monthState(m)].includes('flagged')) continue;
      const change: Change = { target: ID.month(m), field: FLAGGED, after: true };
      // (refused by § E5 rule 7: a newer action owns this flag, and its check)
      if (!admits(ctx, [change], cause)) continue;
      const r = commit([change]);
      if (r.refused.length > 0) continue;
      const old = checks.get(m);
      if (old?.job.active && old.job.cause === cause) {
        old.at = ctx.clock.step + steps(T.check);
        continue;
      }
      old?.job.done();
      const job: Job = ctx.history.work(cause, host.id, () => {
        if (checks.get(m)?.job === job) checks.delete(m);
      });
      if (job.active) checks.set(m, { job, at: ctx.clock.step + steps(T.check) });
      else checks.delete(m);
    }
  }
  /** Lower month `m`'s flag (the check, or a deal): `clean` if it was not up, `refused` if a newer action owns it. */
  function lowerFlag(m: number, cause: Cause, commit: (c: readonly Change[]) => CommitResult = (c) => ctx.commit(c, cause)): 'lowered' | 'clean' | 'refused' {
    if (!MONTH_NEXT[monthState(m)].includes('clean')) return 'clean';
    const change: Change = { target: ID.month(m), field: FLAGGED, after: false };
    if (!admits(ctx, [change], cause)) return 'refused';
    return commit([change]).effects.length > 0 ? 'lowered' : 'refused';
  }

  /** The months a hand's move of token `i` from `before` to `after` changes (L4). */
  function touchedMonths(i: number, before: LedgerPlace | null, after: LedgerPlace | null, bouncing: boolean): number[] {
    const out: number[] = [];
    if (before?.at === 'cup') out.push(before.month);
    if (after?.at === 'cup') out.push(after.month);
    const p = ps[i]!;
    if (before?.at === 'bounced' || after?.at === 'bounced') out.push(p.month);
    if (bouncing) for (let m = p.month; m < MONTHS; m++) out.push(m);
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
    if (!host.out()) return { ok: false, refused: 'token.away' };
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
    raiseFlags(touchedMonths(i, before, to, bouncing), cause, ownCommit((c) => ctx.commit(c, cause)));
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
      if (run === this) run = null;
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
            raiseFlags(touchedMonths(i, null, null, true), cause, c);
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
          // the month dealt: its flag comes down (under the run; a newer action's flag is that action's to lower)
          lowerFlag(this.month, cause, c);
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
      if (run === this) run = null;
      return 'done';
    }
  }

  /** The board as it starts: every token in stock, nothing bounced (its first docking deals it, L9). */
  const fresh = (): boolean => tokens.every((_, i) => placeOf(loc(i))?.at === 'stock' && !bounced(i));

  /** Tokens free at the end of the last step (a token is caught a step after it is let go: `place` sets it there first). */
  const freeBefore = new Set<Id>();
  /** A hand's letting go the world wrote (a token's place from a cup to the bench): flags to raise, under its cause. */
  let raises: { months: number[]; cause: Cause }[] = [];

  /** The place a free token at `p` is over, if any (an empty cup, or the bounced cup). */
  function caughtBy(i: number): LedgerPlace | null {
    const pose = ctx.pose(tokens[i]!);
    if (!pose) return null;
    const b = host.toBed(pose.p);
    if (b.out < -0.05 || b.out > T.catchOut) return null;
    if (Math.hypot(b.x - spec.bounced.x, b.s - spec.bounced.s) <= T.bouncedReach) return { at: 'bounced' };
    let best: { m: number; r: number; d: number } | null = null;
    for (let m = 0; m < MONTHS; m++)
      for (let r = 0; r < RANKS; r++) {
        const d = Math.hypot(b.x - spec.trays[m]!, b.s - spec.ranks[r]!);
        if (d <= T.catchReach && (!best || d < best.d)) best = { m, r, d };
      }
    if (!best) return null;
    const c = { at: 'cup' as const, month: best.m, rank: best.r };
    return occupied(board(), c, i) ? null : c;
  }

  const fixture: LedgerFixture = {
    id: spec.id,
    crate: spec.crate,
    stops: MONTHS,
    parts: tokens,
    where,
    moveToken,
    bounceChange,
    lowerFlag,

    arrive(how, cause) {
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

    run(k): FixtureRun | FixtureWanted {
      if (!Number.isInteger(k) || k < 0 || k >= MONTHS) return { wanted: 'slip.workstation.no-tray' };
      return new LedgerRun(k, null);
    },

    pre() {
      if (ctx.bracketed) return;
      // a hand let a token go on the bench out of a cup or the bounced cup (the world wrote it): its months' flags
      const q = raises;
      raises = [];
      for (const r of q) raiseFlags(r.months, r.cause, ownCommit((c) => ctx.commit(c, r.cause)));
      // the checks that fall due (L5): the flag comes down; the month reads right or wrong
      for (const [m, c] of [...checks]) {
        if (ctx.clock.step < c.at) continue;
        checks.delete(m);
        const cause = jobCause(ctx, c.job);
        if (cause !== null && lowerFlag(m, cause, ownCommit((ch) => c.job.commit(ch))) === 'lowered') ctx.emit({ type: 'ledger.checked', id: spec.id, month: m, right: monthRight(ps, bouncedAll(), board(), m) });
        c.job.done();
      }
      for (const i of [...pending]) {
        if (!placeOf(loc(i))) pending.delete(i);
        else if (seat(i)) pending.delete(i);
      }
      if (!host.out()) {
        freeBefore.clear();
        return;
      }
      // every token in the machine's hands where its place says (the bounced cup's stack moves when one leaves it)
      for (let i = 0; i < tokens.length; i++) {
        const id = tokens[i]!;
        const p = placeOf(loc(i));
        if (p && mine.has(id) && ctx.mode(id) === 'machine') ctx.drive(id, poseOf(i, p));
      }
      // L3: a token let go over an empty cup or the bounced cup is caught there (a visitor's placing only)
      for (let i = 0; i < tokens.length; i++) {
        const id = tokens[i]!;
        if (ctx.mode(id) !== 'free') {
          freeBefore.delete(id);
          continue;
        }
        if (!freeBefore.has(id)) {
          freeBefore.add(id);
          continue;
        }
        // (being set down: moving, not lying still beside a cup that has just come free)
        const v = ctx.velocity(id);
        if (!v || ctx.settled(id) || Math.hypot(...v.linvel) > T.catchSpeed) continue;
        const to = caughtBy(i);
        if (!to) continue;
        // only the visitor's newest action places a token in a cup. Charged to an older one (a token that last rested by
        // an older placing), the catch could fill a cup a newer action had emptied, and undoing that newer action would
        // put its token back into a cup already holding one (the soak's session 52: two tokens in one cup)
        const cause = ctx.history.chargeMachine(id);
        if (!isTxn(cause) || ctx.history.stack().at(-1)?.id !== cause) continue;
        if (handPlace(i, to, cause)) freeBefore.delete(id);
      }
    },

    lost(part: Id, why: LostReason) {
      void why;
      mine.delete(part);
      freeBefore.delete(part);
    },

    restored(restores: readonly Restore[], all: boolean) {
      for (let i = 0; i < tokens.length; i++) {
        const named = restores.some((r) => r.target === tokens[i] && r.field === 'location');
        if (!all && !named) continue;
        if (seat(i)) pending.delete(i);
        else pending.add(i);
      }
    },

    reset() {
      for (const c of checks.values()) c.job.done();
      checks.clear();
      raises = [];
      run = null;
      pending.clear();
      freeBefore.clear();
    },

    heard(events: readonly SimEvent[]) {
      for (const e of events) {
        if (e.type !== 'effect' || e.effect.field !== 'location') continue;
        const i = index.get(e.effect.target);
        if (i === undefined) continue;
        const before = placeOf(e.effect.before as Location);
        const after = placeOf(e.effect.after as Location);
        // a newer action moved a token while a run goes: the cups it left and entered are that action's (the run leaves them)
        if (run && !run.mine.has(e.effect)) for (const p of [before, after]) if (p?.at === 'cup') run.skipCups.add(cupKey(p));
        // the world wrote a token's place off the ledger (a hand let it go on the bench, the chute brought it back): L4
        if (!own.has(e.effect) && before && !after && (before.at === 'cup' || before.at === 'bounced')) raises.push({ months: touchedMonths(i, before, null, false), cause: e.effect.cause });
      }
    },

    bracket(on: boolean) {
      void on;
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
          return { part: tokens[i]!, tier: p.tier, month: p.month, bounced: bs[i]!, place: w, cup: w === 'cup' && pl?.at === 'cup' ? { month: pl.month, rank: pl.rank } : null };
        }),
        run: run ? { from: run.from, month: run.month, phase: run.phase } : null,
      };
    },
  };
  return fixture;
}
