/**
 * The ledger on the workstation: its pure rules (plan L1, L2, L5, L6, L7; plan L7 of 2026-12-01, the mix;
 * tests/unit/sim/ledger-rail.test.ts). The fixture (sim/machines/ledger-fixture.ts) only decides when they run and moves
 * the loose parts they name.
 *
 * What it stands for, and nothing more: the header of `ledger-board.ts` (the published sentences). Payments are dealt
 * oldest charge first in three tiers; a payment can bounce; the repair clears a month and re-processes its payments in
 * order, month by month; nothing is made to disappear. How the three tiers meet is an ARRANGEMENT (`LedgerArrangement`,
 * data: a rail, and which tiers are general money). Two are built, for the owner to compare by playing (plan L7: which
 * is true of his engine is his to say; the one he does not choose is deleted):
 * - THE MIX (`LEDGER_MIX`, the default): the first two tiers (the additional-rent pool, designated credits) are
 *   EARMARKED money: a payment of them pays only its own kind of charge (its own rank of cups). The third tier (general
 *   payments) is GENERAL money: it pays whatever is left, oldest first.
 * - THE LANES (`LEDGER_LANES`, plan L1 as built; one address away, `&ledger=lanes`): every tier earmarked, so a payment
 *   only ever pays its own row.
 *
 * Here:
 * - THE RAIL is the payments' true order, month by month (each month's payments in tier order, at most one of each). A
 *   payment's `month` is the month it was received in; its `tier` which money it is. The visitor can never change the
 *   rail: a token fed back goes to its own place in it.
 * - THE CUPS are the charges: four months, three ranks (a rank is a kind of charge: the one its tier is earmarked for),
 *   so twelve; one cup more for bounced payments (it holds any number). There are fewer payments than cups (nine), so
 *   some charges are honestly unpaid.
 * - THE RIGHT ANSWER (`rightAnswer`) is a pure function of the arrangement and of which payments have bounced: the
 *   payments that have not bounced are taken in rail order, and each pays the oldest charge still unpaid that it may
 *   pay: an earmarked payment, the oldest of its own rank; a general payment, the oldest of any rank (in one month, the
 *   lowest rank first). A bounced payment's place is the bounced cup. A bounce therefore leaves a hole that later money
 *   fills: later money of its own kind, or general money, whichever comes first on the rail.
 * - A MONTH IS RIGHT (`monthRight`) when each of its three cups holds exactly the payment the right answer puts there
 *   (or nothing, where it says nothing) and every bounced payment received in it is in the bounced cup.
 * - THE REPAIR (`nextMove`, one beat at a time) from month m: for each month from m to the last, in turn, the month's
 *   cups are wiped to stock, then the month is dealt again from the rail: first the earmarked money, then the general
 *   (each in rail order); each payment the right answer puts in one of the month's cups goes there, and each bounced
 *   payment received in the month goes to the bounced cup. A payment is dealt from stock, or from the cup of a later
 *   month it still sits in (that month is about to be wiped), whatever month it was received in: general money received
 *   late may pay an older month's charge. It trusts nothing it finds in the cups, and it conjures nothing: a payment
 *   that is not on the machine (in a hand, on the bench, away) is not dealt, and its cup stays empty. A cup it is told
 *   to leave alone (a newer action has changed it since the run began) is neither wiped nor dealt into.
 *
 * Whatever was done to the board, the repair from month one with every token on the machine leaves the board equal to
 * the right answer (plan L7; the property test holds it over hundreds of random sessions). Why, in either arrangement:
 * each payment has exactly one right place; once a month is dealt, its cups hold their right tokens, so a token a later
 * month needs is never in an earlier month's cup, but in stock or a later cup, where the deal takes it from.
 */

/** A rail: for each month, the tiers of the payments received in it, in tier order (at most one of each tier a month). */
export type Rail = readonly (readonly number[])[];
/** How the tiers meet (plan L7): the rail, and which tiers are general money (pay any charge); every other tier is earmarked (pays only its own rank). */
export interface LedgerArrangement {
  readonly rail: Rail;
  readonly general: readonly number[];
}
/**
 * The mix (plan L7, X2): nine payments; the rent pool every month, designated credits in months one and three, general
 * payments in months one to three. Chosen so that, dealt with nothing bounced, month two's general payment pays month
 * two's designated-credit charge (there is no credit that month) with nothing wrong; and so that a bounced credit
 * leaves a hole general money fills.
 */
// (the rail a literal of its own, and the arrangement built from it with no member access: so a shipped chunk that
// carries this module, and reads neither, keeps nothing of them)
export const LEDGER_RAIL: Rail = [[0, 1, 2], [0, 2], [0, 1, 2], [0]];
export const LEDGER_MIX: LedgerArrangement = { rail: LEDGER_RAIL, general: [2] };
/** The lanes (plan L1 as built): every tier earmarked, on the rail of yesterday. For comparison only (plan L7, X5). */
export const LEDGER_LANES: LedgerArrangement = { rail: [[0, 1, 2], [0, 1, 2], [0, 1], [0]], general: [] };
export const MONTHS = 4;
export const RANKS = 3;

export interface Payment {
  /** Its place in the true order (0 first). */
  readonly index: number;
  /** Which money it is (0, 1, 2): the rank of cups it pays when it is earmarked. */
  readonly tier: number;
  /** The month it was received in (0 .. MONTHS - 1). */
  readonly month: number;
  /** General money: it pays the oldest unpaid charge of any rank (else earmarked: of its own rank only). */
  readonly general: boolean;
}

/** The payments of an arrangement, in true order. */
export function payments(a: LedgerArrangement = LEDGER_MIX): Payment[] {
  const out: Payment[] = [];
  a.rail.forEach((tiers, month) => tiers.forEach((tier) => out.push({ index: out.length, tier, month, general: a.general.includes(tier) })));
  return out;
}

/**
 * A well-formed arrangement: MONTHS months, each month's tiers in tier order and each at most once, tiers in
 * 0 .. RANKS - 1, fewer payments than cups; dealt with nothing bounced, every earmarked payment pays a charge of the
 * month it was received in (so a freshly dealt board reads as the rail); and whatever has bounced, every payment that
 * has not finds a charge it may pay, never one of a month after the month it was received in (no money pays a charge
 * before it is due). Checked over every set of bounces (2^9 for nine payments).
 */
export function validRail(a: LedgerArrangement): boolean {
  const rail = a.rail;
  if (rail.length !== MONTHS) return false;
  for (const tiers of rail) {
    if (tiers.some((t) => !Number.isInteger(t) || t < 0 || t >= RANKS)) return false;
    if (tiers.some((t, k) => k > 0 && t <= tiers[k - 1]!)) return false;
  }
  if (a.general.some((t) => !Number.isInteger(t) || t < 0 || t >= RANKS)) return false;
  const ps = payments(a);
  if (ps.length >= MONTHS * RANKS || ps.length > 16) return false;
  const fresh = deal(ps, ps.map(() => false));
  if (ps.some((p, k) => { const r = fresh[k]; return !p.general && (r === null || r === undefined || r === 'bounced' || r.month !== p.month); })) return false;
  for (let set = 0; set < 1 << ps.length; set++) {
    const bounced = ps.map((_, k) => (set & (1 << k)) !== 0);
    const r = deal(ps, bounced);
    if (ps.some((p, k) => { const x = r[k]; return !bounced[k] && (x === null || x === undefined || x === 'bounced' || x.month > p.month); })) return false;
  }
  return true;
}

/** A cup: month `month`, rank `rank`. */
export interface Cup {
  readonly month: number;
  readonly rank: number;
}
/** A place on the ledger: a cup, the bounced cup, stock (the rail). */
export type LedgerPlace = { readonly at: 'cup'; readonly month: number; readonly rank: number } | { readonly at: 'bounced' } | { readonly at: 'stock' };

export const sameCup = (a: Cup, b: Cup): boolean => a.month === b.month && a.rank === b.rank;
export const cupKey = (c: Cup): string => `${c.month}-${c.rank}`;

/** The deal itself: each payment's charge, `bounced`, or null where it finds none it may pay (a malformed arrangement only). */
function deal(ps: readonly Payment[], bounced: readonly boolean[]): (Cup | 'bounced' | null)[] {
  const paid = new Set<string>();
  return ps.map((p) => {
    if (bounced[p.index] === true) return 'bounced';
    for (let month = 0; month < MONTHS; month++) {
      for (let rank = 0; rank < RANKS; rank++) {
        if (!p.general && rank !== p.tier) continue;
        const c = { month, rank };
        if (paid.has(cupKey(c))) continue;
        paid.add(cupKey(c));
        return c;
      }
    }
    return null;
  });
}

/**
 * THE rule (plan L2; plan L7, the mix): where each payment belongs, a cup or `bounced`. Pure in the arrangement (its
 * payments) and which have bounced: in rail order, each payment that has not bounced pays the oldest charge still unpaid
 * that it may pay (earmarked: of its own rank; general: of any rank, in one month the lowest rank first).
 */
export function rightAnswer(ps: readonly Payment[], bounced: readonly boolean[]): (Cup | 'bounced')[] {
  return deal(ps, bounced).map((r, k) => {
    if (r === null) throw new Error(`ledger: payment ${k} finds no charge it may pay (the arrangement is not well formed)`);
    return r;
  });
}

/**
 * The months a bounce of payment `i` (or its undoing) changes, the others' bounces as they are: from the earliest month
 * whose right answer it changes (or its own month, if earlier) to the last. In the lanes, its own month on; in the mix a
 * bounce can change an older month too (general money received after it, paying an older charge, moves). Each has its
 * flag raised (L4).
 */
export function bounceMonths(ps: readonly Payment[], bounced: readonly boolean[], i: number): number[] {
  const p = ps[i];
  if (!p) return [];
  const a = rightAnswer(ps, bounced.map((b, k) => (k === i ? false : b)));
  const b = rightAnswer(ps, bounced.map((b, k) => (k === i ? true : b)));
  let first = p.month;
  ps.forEach((_, k) => {
    const x = a[k]!, y = b[k]!;
    if (x === y || (x !== 'bounced' && y !== 'bounced' && sameCup(x, y))) return;
    for (const r of [x, y]) if (r !== 'bounced') first = Math.min(first, r.month);
  });
  return Array.from({ length: MONTHS - first }, (_, k) => first + k);
}

/**
 * One payment's token as the rules see it: `place`, the ledger place its durable location names (null: off the
 * machine's places, i.e. loose on the bench, in another machine); `here`, whether it is really there now (in the
 * machine's custody), which it is not while a hand holds it or it is flying with its old place still recorded.
 */
export interface TokenState {
  readonly place: LedgerPlace | null;
  readonly here: boolean;
}

/** Is `c` claimed by any token's durable place (a token lifted out of it by a hand still claims it until it lands)? */
export function occupied(board: readonly TokenState[], c: Cup, except = -1): boolean {
  return board.some((t, i) => i !== except && t.place?.at === 'cup' && sameCup(t.place, c));
}

/** Is month `m` right (plan L5's reading)? Only tokens really in their places count. */
export function monthRight(ps: readonly Payment[], bounced: readonly boolean[], board: readonly TokenState[], m: number): boolean {
  const right = rightAnswer(ps, bounced);
  for (let rank = 0; rank < RANKS; rank++) {
    const want = ps.find((p) => { const r = right[p.index]; return r !== 'bounced' && r !== undefined && r.month === m && r.rank === rank; });
    const there = board.map((t, i) => ({ t, i })).filter(({ t }) => t.here && t.place?.at === 'cup' && t.place.month === m && t.place.rank === rank);
    if (want === undefined ? there.length !== 0 : there.length !== 1 || there[0]!.i !== want.index) return false;
    // (a cup claimed by a token not there, lifted out by a hand, is not right either way: its payment is not in it)
    if (want !== undefined && board.some((t, i) => i !== want.index && t.place?.at === 'cup' && t.place.month === m && t.place.rank === rank)) return false;
  }
  for (const p of ps) if (p.month === m && bounced[p.index] === true && !(board[p.index]?.here && board[p.index]?.place?.at === 'bounced')) return false;
  return true;
}

/** Does the whole board equal the right answer (every payment there, in its place)? */
export function boardRight(ps: readonly Payment[], bounced: readonly boolean[], board: readonly TokenState[]): boolean {
  const right = rightAnswer(ps, bounced);
  return ps.every((p) => {
    const t = board[p.index];
    const r = right[p.index]!;
    if (!t?.here || !t.place) return false;
    return r === 'bounced' ? t.place.at === 'bounced' : t.place.at === 'cup' && sameCup(t.place, r);
  });
}

// ───────────────────────── the repair, a beat at a time (plan L6) ─────────────────────────

/** The run's phases, declared once with their legal transitions (the Lifecycle: `running(month, wiping | dealing)`). */
export const RUN_PHASES = ['wiping', 'dealing', 'bouncing', 'done'] as const;
export type RunPhase = (typeof RUN_PHASES)[number];
/**
 * wiping → dealing (the month's cups are empty but for what it must leave); dealing → wiping (the next month) or
 * bouncing (the last month dealt, on a first deal that ends with a bounce) or done; bouncing → done.
 */
export const RUN_NEXT: Readonly<Record<RunPhase, readonly RunPhase[]>> = {
  wiping: ['dealing'],
  dealing: ['wiping', 'bouncing', 'done'],
  bouncing: ['done'],
  done: [],
};

/** One token moved by the run. */
export interface Move {
  readonly token: number;
  readonly from: LedgerPlace;
  readonly to: LedgerPlace;
}

/**
 * The run's next move in `phase` of month `month`, or null when that phase has nothing left to do: wiping, the month's
 * cups in rank order; dealing, the earmarked payments in rail order, then the general ones. `skipCups` (by
 * `cupKey`) are cups a newer action changed since the run began; `skipTokens` payments the history refused to let it
 * move (a newer action wrote them). Pure: it reads only what it is given.
 */
export function nextMove(ps: readonly Payment[], bounced: readonly boolean[], board: readonly TokenState[], month: number, phase: 'wiping' | 'dealing', skipCups: ReadonlySet<string> = new Set(), skipTokens: ReadonlySet<number> = new Set()): Move | null {
  if (phase === 'wiping') {
    for (let rank = 0; rank < RANKS; rank++) {
      const c = { month, rank };
      if (skipCups.has(cupKey(c))) continue;
      const i = board.findIndex((t, k) => !skipTokens.has(k) && t.here && t.place?.at === 'cup' && sameCup(t.place, c));
      if (i >= 0) return { token: i, from: board[i]!.place!, to: { at: 'stock' } };
    }
    return null;
  }
  const right = rightAnswer(ps, bounced);
  // (plan L7, X4: the earmarked money settles in its rows first, then the general money goes to the holes left)
  for (const p of [...ps.filter((q) => !q.general), ...ps.filter((q) => q.general)]) {
    const t = board[p.index];
    if (!t || !t.here || !t.place || skipTokens.has(p.index)) continue;
    const src = t.place;
    const from = src.at === 'stock' || (src.at === 'cup' && src.month > month && !skipCups.has(cupKey(src)));
    if (!from) continue;
    if (bounced[p.index] === true) {
      if (p.month === month) return { token: p.index, from: src, to: { at: 'bounced' } };
      continue;
    }
    const r = right[p.index];
    if (r === undefined || r === 'bounced' || r.month !== month || skipCups.has(cupKey(r)) || occupied(board, r, p.index)) continue;
    return { token: p.index, from: src, to: { at: 'cup', month: r.month, rank: r.rank } };
  }
  return null;
}

/** Apply a move to a board (for the pure model in the tests, and nowhere else: the fixture moves real parts). */
export function applyMove(board: readonly TokenState[], m: Move): TokenState[] {
  return board.map((t, i) => (i === m.token ? { place: m.to, here: true } : t));
}

/**
 * The whole repair from month `from` on a board, purely (the tests' model of the run): wipe and deal each month in
 * turn until nothing moves. Returns the board it leaves.
 */
export function repairAll(ps: readonly Payment[], bounced: readonly boolean[], board0: readonly TokenState[], from: number): TokenState[] {
  let board = [...board0];
  for (let month = from; month < MONTHS; month++) {
    for (const phase of ['wiping', 'dealing'] as const) {
      for (let guard = 0; guard < 64; guard++) {
        const m = nextMove(ps, bounced, board, month, phase);
        if (!m) break;
        board = applyMove(board, m);
      }
    }
  }
  return board;
}

// ───────────────────────── where a let-go token goes (plan L3, H2) ─────────────────────────

/** Where the ledger's places lie on the bed (its `LEDGER_FIXTURE`): what `destination` reads. */
export interface LedgerLayout {
  /** Each month's tray's middle along the bed (x), and half its width. */
  readonly trays: readonly number[];
  readonly trayHalf: number;
  /** Each rank's cup down the slope (s), and the trays' extent down the slope (from, to). */
  readonly ranks: readonly number[];
  readonly trayS: readonly [number, number];
  /** The bounced cup (x, s) on its tray, and half that tray's width. */
  readonly bounced: { readonly x: number; readonly s: number };
  readonly bouncedHalf: number;
  /** How far off the bed's face (below, above) a held token still counts as over a tray. */
  readonly out: readonly [number, number];
}

/** Where a token let go would go: a cup, the bounced cup, or home to its place on the rail (plan L3, H2). */
export type Destination = { readonly at: 'cup'; readonly month: number; readonly rank: number } | { readonly at: 'bounced' } | { readonly at: 'home' };

/**
 * THE rule for where a let-go token goes (plan L3, H2), from where it is held (`at`, in the bed's frame: x along it, s
 * down its slope, out off its face): over a month's tray (generously: anywhere over the tray's board), that tray's
 * nearest empty cup (claimed by no other token's durable place); over the bounced cup's tray, the bounced cup;
 * anywhere else (or over a full tray), home. Pure: the fixture's catch at the moment of release and the view's ghost
 * both call it, so they cannot disagree (tests/unit/sim/ledger-rail.test.ts, tests/unit/view/workstation-ghost.test.ts).
 */
export function destination(L: LedgerLayout, board: readonly TokenState[], token: number, at: { readonly x: number; readonly s: number; readonly out: number }): Destination {
  if (at.out < L.out[0] || at.out > L.out[1]) return { at: 'home' };
  if (at.s < L.trayS[0] || at.s > L.trayS[1]) return { at: 'home' };
  if (Math.abs(at.x - L.bounced.x) <= L.bouncedHalf) return { at: 'bounced' };
  for (let month = 0; month < L.trays.length; month++) {
    if (Math.abs(at.x - L.trays[month]!) > L.trayHalf) continue;
    let best: { rank: number; d: number } | null = null;
    for (let rank = 0; rank < L.ranks.length; rank++) {
      if (occupied(board, { month, rank }, token)) continue;
      const d = Math.abs(at.s - L.ranks[rank]!);
      if (!best || d < best.d) best = { rank, d };
    }
    return best ? { at: 'cup', month, rank: best.rank } : { at: 'home' };
  }
  return { at: 'home' };
}

/**
 * The board `destination` reads, from a fixture's view (its payments' durable cup claims): what the view passes to it,
 * so the ghost and the catch read the same claims (`claim`, not where the body is: a token lifted out of a cup by a
 * hand still claims it until it lands).
 */
export function boardOfView(payments: readonly { readonly claim: { readonly month: number; readonly rank: number } | null }[]): TokenState[] {
  return payments.map((p) => ({ place: p.claim ? { at: 'cup' as const, month: p.claim.month, rank: p.claim.rank } : null, here: false }));
}

// ───────────────────────── the token's place (the Lifecycle: exactly one of six) ─────────────────────────

/** Where a token is: exactly one of these (plan Lifecycle "Token"). */
export const TOKEN_PLACES = ['cup', 'bounced', 'stock', 'hand', 'loose', 'away'] as const;
export type TokenPlace = (typeof TOKEN_PLACES)[number];
/**
 * The moves the fixture's one writer (`moveToken`) may make, by where the token is now. Everything else is refused by
 * name. A hand's own moves (picking up, letting go on the bench) are the world's, not the fixture's; an undo or a reset
 * restores what was recorded.
 * - loose → cup, bounced, stock: a hand's placing (a cup catches it; the bounced cup bounces it; the funnel takes it
 *   back to stock; an eject gathers it back to stock).
 * - stock → cup, bounced: the run deals it.
 * - cup → stock, cup, bounced: the run wipes it, deals it from a later month, or routes a bounced payment.
 * - bounced, hand, away → nothing: only a hand takes a token out of the bounced cup; a token in a hand must be let go
 *   first; nothing is moved while its crate is away.
 */
export const TOKEN_MOVES: Readonly<Record<TokenPlace, readonly ('cup' | 'bounced' | 'stock')[]>> = {
  loose: ['cup', 'bounced', 'stock'],
  stock: ['cup', 'bounced'],
  cup: ['stock', 'cup', 'bounced'],
  bounced: [],
  hand: [],
  away: [],
};
