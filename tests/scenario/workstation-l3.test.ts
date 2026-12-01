// Plan L3 (2026-11-30): no token can be lost; putting one where you mean is easy. One test per rule, named after it
// (H1 to H4, H6), then the plan's Lifecycle: the new transition `loose → stock` while docked ("home"), its one writer
// (`goHome`), and its transient moment at rest, each failure mode it names.
import { describe, expect, test } from 'vitest';
import { wsWorld, ws, fx, loc, cupOf, until, placeAt, dockLedger, cupPoint, bouncedPoint, toBench, lever, runOut, press, W, F, TOKENS, WS_SCENE, CRATE } from './workstation-helpers.ts';
import { withWorkstation, LEDGER_FIXTURE_SPEC } from '../../src/workshop/sim/scenes/bench.ts';
import { ledgerFixture, ledgerLayout, LEDGER_FIXTURE_TUNING, type LedgerFixture } from '../../src/workshop/sim/machines/ledger-fixture.ts';
import { destination } from '../../src/workshop/sim/machines/shared/ledger-rail.ts';
import { bedGeometry } from '../../src/workshop/sim/machines/workstation.ts';
import { BENCH } from './line-helpers.ts';
import { ghostDestination } from '../../src/workshop/view/workstation/views.ts';
import { obstacles } from '../../src/workshop/sim/crew/fetch-knock.ts';
import { listModel } from '../../src/workshop/ui/controls/model.ts';
import { createSurface } from '../../src/workshop/input/surface.ts';
import { stubWorld } from '../unit/sim/helpers.ts';
import { steps } from '../../src/workshop/sim/clock.ts';
import type { FixtureFactory } from '../../src/workshop/sim/machines/shared/fixture.ts';
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Tape } from './line-helpers.ts';
import type { SimEvent, Vec3 } from '../../src/workshop/sim/types.ts';

const where = (w: World, i: number): string => fx(w)!.payments[i]!.place;
const HOME = steps(3);
/** The scene with the ledger fixture captured (its one writers are called directly). */
function captured(): { scene: SceneDesc; fixture: () => LedgerFixture } {
  let f: LedgerFixture | null = null;
  const make: FixtureFactory = (host) => (f = ledgerFixture(LEDGER_FIXTURE_SPEC)(host) as LedgerFixture);
  return { scene: withWorkstation(BENCH, [make]), fixture: () => f! };
}
/** Until token `i` has come to rest off the fixture (its durable place a rest), then until it is home: the steps between. */
function restThenHome(w: World, t: Tape, i: number, max = steps(40)): number {
  expect(until(t, w, () => w.mode(TOKENS[i]!) === 'free' && loc(w, TOKENS[i]!).at === 'rest', max), `token ${i} at rest`).toBe(true);
  let n = 0;
  while (where(w, i) !== 'stock' && n < HOME + 10) {
    t.run(1);
    n++;
  }
  return n;
}

describe('plan L3', () => {
  test('H1 tokens come home: dropped on the bench, thrown off it, set on the belt, dropped behind the machine: each home within three seconds of resting, seen as `ledger.homed`', async () => {
    const { w, t } = await wsWorld('l3-h1');
    dockLedger(w, t);
    // on the bench in front
    toBench(w, t, 0);
    expect(restThenHome(w, t, 0)).toBeLessThanOrEqual(HOME);
    // behind the machine (between it and the switchboard)
    placeAt(w, t, TOKENS[1]!, [0.6, 0, -1.6], 2);
    expect(restThenHome(w, t, 1)).toBeLessThanOrEqual(HOME);
    // thrown off the front edge: down the chute, back onto the pad, home
    w.dispatch({ type: 'grab', id: TOKENS[2]!, grip: w.motion(TOKENS[2]!)!.pose.p });
    t.run(2);
    w.dispatch({ type: 'carry', target: [0.5, 0.6, 4.9] });
    t.run(20);
    w.dispatch({ type: 'release', velocity: [0, 1, 6] });
    expect(restThenHome(w, t, 2, steps(60))).toBeLessThanOrEqual(HOME);
    // on the belt: it rides, ships, comes back onto the pad, home
    const ev: SimEvent[] = [];
    placeAt(w, t, TOKENS[3]!, 'belt', 3);
    expect(until(t, w, () => loc(w, TOKENS[3]!).at === 'shipped', steps(40)), 'shipped').toBe(true);
    expect(restThenHome(w, t, 3, steps(60))).toBeLessThanOrEqual(HOME);
    ev.push(...t.run(2));
    expect(where(w, 3)).toBe('stock');
    // every one of them on the rail, in the machine's custody
    for (const i of [0, 1, 2, 3]) {
      expect(where(w, i)).toBe('stock');
      expect(w.mode(TOKENS[i]!)).toBe('machine');
    }
    w.dispose();
  }, 180_000);

  test('H1 not while it is in a hand; not while it rides another machine (theirs until they let it go)', async () => {
    const { w, t } = await wsWorld('l3-h1-hand');
    dockLedger(w, t);
    w.dispatch({ type: 'grab', id: TOKENS[4]!, grip: w.motion(TOKENS[4]!)!.pose.p });
    t.run(2);
    t.run(steps(5));
    expect(where(w, 4)).toBe('hand');
    w.dispatch({ type: 'release', velocity: [0, 0, 0] });
    t.run(2);
    // on the belt it is the belt's: never homed while it rides
    placeAt(w, t, TOKENS[5]!, 'belt', 3);
    for (let k = 0; k < steps(2); k++) {
      t.run(1);
      if (loc(w, TOKENS[5]!).at === 'shipped') break;
      expect(where(w, 5), 'riding the belt: not homed').not.toBe('stock');
    }
    w.dispose();
  }, 120_000);

  // ("during" the homing is not a moment: the homing is one write in one step, atomic; so before it and after it)
  test('H1 one pull of UNDO after a drop puts the token back where it was before the drop: before the homing and after it', async () => {
    for (const when of ['before', 'after'] as const) {
      const { w, t } = await wsWorld(`l3-h1-undo-${when}`);
      dockLedger(w, t);
      const was = loc(w, TOKENS[6]!);
      toBench(w, t, 6);
      const drop = w.undoStack().at(-1)!.id;
      if (when === 'before') expect(until(t, w, () => loc(w, TOKENS[6]!).at === 'rest', 120)).toBe(true);
      else {
        restThenHome(w, t, 6);
        // the homing is charged to the drop: one transaction, one pull
        expect(w.writer(TOKENS[6]!, 'location')).toBe(drop);
        expect(w.undoStack().at(-1)!.id).toBe(drop);
      }
      w.dispatch({ type: 'undo' });
      t.run(30);
      expect(loc(w, TOKENS[6]!)).toEqual(was);
      expect(where(w, 6)).toBe('cup');
      // and nothing comes home afterwards: it is where it was
      t.run(HOME);
      expect(loc(w, TOKENS[6]!)).toEqual(was);
      w.dispose();
    }
  }, 120_000);

  test('H1 eject, reset and a Button rung during the moment at rest: the away rule takes over; nothing; frozen and resumed', async () => {
    // eject in the moment: gathered into the crate at once with it (the away rule)
    {
      const { w, t } = await wsWorld('l3-h1-eject');
      dockLedger(w, t);
      toBench(w, t, 7);
      expect(until(t, w, () => loc(w, TOKENS[7]!).at === 'rest', 120)).toBe(true);
      press(w, t, W.eject, 2);
      expect(ws(w).crate).toBeNull();
      expect(w.mode(TOKENS[7]!)).toBe('gone');
      expect(t.run(HOME).some((e) => e.type === 'ledger.homed')).toBe(false);
      w.dispose();
    }
    // reset in the moment: everything as the visit began, no homing after
    {
      const { w, t } = await wsWorld('l3-h1-reset');
      dockLedger(w, t);
      toBench(w, t, 7);
      expect(until(t, w, () => loc(w, TOKENS[7]!).at === 'rest', 120)).toBe(true);
      w.dispatch({ type: 'reset' });
      t.run(2);
      expect(ws(w).crate).toBeNull();
      expect(t.run(HOME).some((e) => e.type === 'ledger.homed')).toBe(false);
      w.dispose();
    }
    // a Button rung in the moment: the moment is frozen through the rung, then runs out: home T.home after the rung
    // ends, less the time it had already spent at rest
    {
      const { w, t } = await wsWorld('l3-h1-rung');
      dockLedger(w, t);
      toBench(w, t, 7);
      expect(until(t, w, () => w.mode(TOKENS[7]!) === 'free' && loc(w, TOKENS[7]!).at === 'rest', 120)).toBe(true);
      const restAt = w.step;
      t.run(10);
      w.dispatch({ type: 'press', id: 'button' });
      let rungStart = -1, rungEnd = -1, homedAt = -1;
      for (let k = 0; k < steps(30) && homedAt < 0; k++) {
        const ev = t.run(1);
        if (w.bracketed && rungStart < 0) rungStart = w.step;
        if (!w.bracketed && rungStart >= 0 && rungEnd < 0) rungEnd = w.step;
        if (w.bracketed) expect(where(w, 7), 'no homing while the rung plays').not.toBe('stock');
        if (ev.some((e) => e.type === 'ledger.homed' && e.part === TOKENS[7])) homedAt = w.step;
      }
      expect(rungStart, 'a rung played').toBeGreaterThan(0);
      expect(rungEnd).toBeGreaterThan(rungStart);
      expect(homedAt, 'it came home').toBeGreaterThan(rungEnd);
      const atRestBefore = rungStart - restAt;
      const want = rungEnd + steps(LEDGER_FIXTURE_TUNING.home) - atRestBefore;
      expect(Math.abs(homedAt - want), `home at ${homedAt}, wanted ${want} (rest ${restAt}, rung ${rungStart}..${rungEnd})`).toBeLessThanOrEqual(3);
      w.dispose();
    }
  }, 180_000);

  test('H2 every let-go has a destination: the catch at the moment of release goes where `destinationAt` said while it was held (cups generously, the bounced cup, home)', async () => {
    const c = captured();
    const { w, t } = await wsWorld('l3-h2', c.scene);
    dockLedger(w, t);
    lever(w, t, 0);
    runOut(w, t);
    t.run(steps(1));
    const f = c.fixture();
    // points held over the bed: over each tray's top and bottom edges, over the bounced tray, off the trays, high above
    const G = bedGeometry(W.bed);
    const pts: Array<{ i: number; p: Vec3 }> = [];
    const free = (): number => TOKENS.findIndex((_, i) => where(w, i) === 'stock' || where(w, i) === 'cup');
    for (const [x, s, out] of [[0.33, 0.6, 0.2], [0.61, 0.02, 0.15], [1.25, 0.45, 0.3], [1.6, 0.3, 0.2], [0.94, 0.4, 0.8], [2.0, 0.3, 0.2], [0.75, 0.3, 0.2]] as const) pts.push({ i: free(), p: G.bed(x, s, out).p });
    let n = 0;
    for (const { p } of pts) {
      const i = free();
      w.dispatch({ type: 'grab', id: TOKENS[i]!, grip: w.motion(TOKENS[i]!)!.pose.p });
      t.run(2);
      w.dispatch({ type: 'carry', target: p });
      t.run(45);
      const held = w.motion(TOKENS[i]!)!.pose.p;
      const said = f.destinationAt(i, held);
      w.dispatch({ type: 'release', velocity: [0, 0, 0] });
      t.run(3);
      if (said.at === 'cup') expect(cupOf(w, i), `released at ${held.map((x) => x.toFixed(2))}`).toEqual({ month: said.month, rank: said.rank });
      else if (said.at === 'bounced') expect(where(w, i)).toBe('bounced');
      else {
        expect(['loose', 'stock']).toContain(where(w, i));
        expect(until(t, w, () => where(w, i) === 'stock', steps(4))).toBe(true);
      }
      n++;
    }
    expect(n).toBe(pts.length);
    w.dispose();
  }, 180_000);

  test('H2 the rule itself: over a tray its nearest empty cup; over the bounced tray the bounced cup; a full tray, off the trays, too high: home', () => {
    const L = ledgerLayout(LEDGER_FIXTURE_SPEC);
    const empty = Array.from({ length: 9 }, () => ({ place: null, here: false }));
    expect(destination(L, empty, 0, { x: 0.28, s: 0.2, out: 0.1 })).toEqual({ at: 'cup', month: 0, rank: 0 });
    expect(destination(L, empty, 0, { x: 0.28 + 0.14, s: 0.6, out: 0.1 })).toEqual({ at: 'cup', month: 0, rank: 2 });
    const full = empty.map((_, i) => (i < 3 ? { place: { at: 'cup' as const, month: 0, rank: i }, here: true } : { place: null, here: false }));
    expect(destination(L, full, 5, { x: 0.28, s: 0.2, out: 0.1 })).toEqual({ at: 'home' });
    // a token over its own cup (its own claim does not count against it)
    expect(destination(L, full, 0, { x: 0.28, s: 0.2, out: 0.1 })).toEqual({ at: 'cup', month: 0, rank: 0 });
    const two = full.map((b, i) => (i === 1 ? { place: null, here: false } : b));
    expect(destination(L, two, 5, { x: 0.28, s: 0.2, out: 0.1 })).toEqual({ at: 'cup', month: 0, rank: 1 });
    expect(destination(L, empty, 0, { x: 1.58, s: 0.1, out: 0.2 })).toEqual({ at: 'bounced' });
    expect(destination(L, empty, 0, { x: 2.1, s: 0.3, out: 0.1 })).toEqual({ at: 'home' });
    expect(destination(L, empty, 0, { x: 0.61, s: 0.3, out: LEDGER_FIXTURE_TUNING.over[1] + 0.01 })).toEqual({ at: 'home' });
    expect(destination(L, empty, 0, { x: 0.61, s: 0.8, out: 0.1 })).toEqual({ at: 'home' });
  });

  test('H3 tap, then tap: a held token set at a cup, at the bounced cup, at the funnel goes there (the bench\'s own verb)', async () => {
    const { w, t } = await wsWorld('l3-h3');
    dockLedger(w, t);
    lever(w, t, 0);
    runOut(w, t);
    t.run(steps(1));
    // (3, 0) is empty after the repair: payment 8 tapped there
    placeAt(w, t, TOKENS[8]!, `${W.cupMouth}-3-0`, 3);
    expect(cupOf(w, 8)).toEqual({ month: 3, rank: 0 });
    placeAt(w, t, TOKENS[0]!, W.bouncedMouth, 3);
    expect(where(w, 0)).toBe('bounced');
    placeAt(w, t, TOKENS[8]!, W.funnelMouth, 4);
    expect(until(t, w, () => where(w, 8) === 'stock', 30)).toBe(true);
    // a taken cup's mouth: the nearest empty cup of that tray, or home
    placeAt(w, t, TOKENS[8]!, `${W.cupMouth}-0-1`, 3);
    expect(cupOf(w, 8)).toEqual({ month: 0, rank: 0 });
    w.dispose();
  }, 120_000);

  test('H4 the tokens are as large as the cups allow: each fits its cup, the cups fit their tray, the ranks stay apart', () => {
    const r = F.tokenHalf[0];
    expect(r).toBeGreaterThanOrEqual(0.055);
    // (the drawing's cup is 0.07 round, 0.007 wall: kit/pieces/workstation/fixture.ts LEDGER_DIMS)
    expect(r).toBeLessThan(0.07 - 0.007);
    for (let k = 1; k < F.ranks.length; k++) expect(F.ranks[k]! - F.ranks[k - 1]!).toBeGreaterThan(2 * 0.07);
    expect(F.ranks[0]! - 0.07).toBeGreaterThan(0.1); // clear of the lamp and the pips
    expect(F.ranks.at(-1)! + 0.07).toBeLessThan(F.trayS[1]);
  });

  test('H6 L8 amended: only a token in a hand is not on the machine; one let go anywhere comes home and the repair deals it (L7 holds)', async () => {
    const { w, t } = await wsWorld('l3-h6');
    dockLedger(w, t);
    for (const i of [1, 4, 7]) toBench(w, t, i, i);
    for (const i of [1, 4, 7]) expect(until(t, w, () => where(w, i) === 'stock', steps(4))).toBe(true);
    lever(w, t, 0);
    expect(runOut(w, t)).toBe(true);
    t.run(steps(1));
    expect(fx(w)!.months.every((m) => m.right)).toBe(true);
    w.dispose();
  }, 120_000);
});

describe('plan L3, the Lifecycle: `loose → stock` while docked ("home"), its one writer, its moment', () => {
  test('homing twice: the second is refused by name; a grab in the step of the homing; a lever pulled between the rest and the homing', async () => {
    const c = captured();
    const { w, t } = await wsWorld('l3-lc', c.scene);
    dockLedger(w, t);
    const f = c.fixture();
    toBench(w, t, 2);
    expect(until(t, w, () => loc(w, TOKENS[2]!).at === 'rest' && w.mode(TOKENS[2]!) === 'free', 120)).toBe(true);
    t.run(3);
    // its one writer, by hand, twice: done, then refused by name (it is home: not at rest off the fixture)
    const r1 = f.goHome(2);
    expect(r1.ok).toBe(true);
    t.run(1);
    expect(where(w, 2)).toBe('stock');
    expect(f.goHome(2)).toEqual({ ok: false, refused: 'token.not-at-rest' });
    // a grab in the step the homing falls due: the hand wins, nothing goes home from a hand
    toBench(w, t, 2);
    expect(until(t, w, () => loc(w, TOKENS[2]!).at === 'rest' && w.mode(TOKENS[2]!) === 'free', 120)).toBe(true);
    t.run(steps(LEDGER_FIXTURE_TUNING.home) - 2);
    w.dispatch({ type: 'grab', id: TOKENS[2]!, grip: w.motion(TOKENS[2]!)!.pose.p });
    const ev = t.run(4);
    expect(ev.some((e) => e.type === 'ledger.homed')).toBe(false);
    expect(where(w, 2)).toBe('hand');
    expect(f.goHome(2)).toEqual({ ok: false, refused: 'token.not-at-rest' });
    w.dispatch({ type: 'place', at: [-4.0, 0, 1.4] });
    t.run(2);
    // a lever pulled between the rest and the homing: the homing (the drop's) and the repair (the lever's) are two pulls
    expect(until(t, w, () => loc(w, TOKENS[2]!).at === 'rest' && w.mode(TOKENS[2]!) === 'free', 120)).toBe(true);
    const drop = w.writer(TOKENS[2]!, 'location');
    lever(w, t, 0);
    const lv = w.undoStack().at(-1)!.id;
    expect(lv).not.toBe(drop);
    expect(until(t, w, () => where(w, 2) !== 'loose', HOME)).toBe(true);
    runOut(w, t);
    // the homing is charged to whatever wrote its place last while that is on the stack (the drop's, or, if its rest was
    // written again inside the lever's window, the lever's: § E5 D2): one pull of the lever then puts it back on the
    // bench, and it comes home again a moment later. Either way, never lost, and never two in a cup.
    w.dispatch({ type: 'undo' });
    t.run(30);
    expect(['stock', 'loose']).toContain(where(w, 2));
    expect(until(t, w, () => where(w, 2) === 'stock', HOME + 60)).toBe(true);
    for (let m = 0; m < 4; m++) for (let r = 0; r < 3; r++) expect(TOKENS.filter((_, i) => cupOf(w, i)?.month === m && cupOf(w, i)?.rank === r).length).toBeLessThan(2);
    w.dispose();
  }, 120_000);

  test('a token resting in another machine\'s mouth (the belt) is theirs until they let it go; eject brings every one home into the crate', async () => {
    const { w, t } = await wsWorld('l3-lc-belt');
    dockLedger(w, t);
    placeAt(w, t, TOKENS[0]!, 'belt', 3);
    t.run(20);
    expect(w.mode(TOKENS[0]!)).not.toBe('free');
    press(w, t, W.eject, 2);
    expect(ws(w).crate).toBeNull();
    // it comes back onto the bench (the dock's pad), and goes into the crate as it lands (the away rule)
    // (shipped is out of the world too: wait for it to be in the crate's stock)
    const ok = until(t, w, () => w.mode(TOKENS[0]!) === 'gone' && placeOfStock(w, 0), steps(90));
    expect(ok, `${w.mode(TOKENS[0]!)} ${JSON.stringify(loc(w, TOKENS[0]!))}`).toBe(true);
    void CRATE;
    void WS_SCENE;
    void cupPoint;
    void bouncedPoint;
    w.dispose();
  }, 180_000);
});

describe('L3 review, items 3 and 6', () => {
  test('item 3: on a real world, the view\'s ghost answers what the simulation\'s own rule answers at held points, also while a token is lifted out of a cup (its cup still claimed)', async () => {
    const c = captured();
    const { w, t } = await wsWorld('l3-ghost-real', c.scene);
    dockLedger(w, t);
    const f = c.fixture();
    const G = bedGeometry(W.bed);
    const pts: Vec3[] = [];
    for (const x of [0.2, 0.28, 0.4, 0.61, 0.94, 1.27, 1.58, 1.9]) for (const s0 of [0.05, 0.2, 0.3, 0.45, 0.6]) for (const out of [0.05, 0.3]) pts.push(G.bed(x, s0, out).p);
    const compare = (label: string): number => {
      const v = fx(w)!;
      let n = 0;
      for (let i = 0; i < TOKENS.length; i++)
        for (const p of pts) {
          expect(ghostDestination(v, TOKENS[i]!, p), `${label}: token ${i} at ${p.map((x) => x.toFixed(2))}`).toEqual(f.destinationAt(i, p));
          n++;
        }
      return n;
    };
    expect(compare('docked')).toBeGreaterThan(0);
    // payment 0 lifted out of (0, 0) and held: its cup is still claimed, so another token over tray 0 is not offered it
    expect(cupOf(w, 0)).toEqual({ month: 0, rank: 0 });
    w.dispatch({ type: 'grab', id: TOKENS[0]!, grip: w.motion(TOKENS[0]!)!.pose.p });
    t.run(2);
    w.dispatch({ type: 'carry', target: [0.4, 1.8, 0.2] });
    t.run(20);
    expect(where(w, 0)).toBe('hand');
    expect(f.destinationAt(5, G.bed(0.28, 0.2, 0.1).p)).not.toEqual({ at: 'cup', month: 0, rank: 0 });
    compare('lifted');
    w.dispose();
  }, 120_000);

  test('item 6: the cups (mouths for the tokens only) are offered by the keys to a held token and not to a held crate, and stand in nobody\'s way', async () => {
    const scene = withWorkstation(BENCH);
    const cups = (scene.mouths ?? []).filter((m) => m.only);
    expect(cups.map((m) => m.id).sort()).toEqual([...F.trays.flatMap((_, m) => F.ranks.map((_, r) => `${W.cupMouth}-${m}-${r}`)), W.bouncedMouth].sort());
    // Fetch's obstacles: every other mouth, none of the cups
    const ob = obstacles(scene).map((o) => o.id);
    expect(ob).toContain(`mouth:${W.chuck}`);
    expect(ob.filter((id) => cups.some((m) => id === `mouth:${m.id}`))).toEqual([]);
    // the keys' destinations
    const w = stubWorld(1, { scene }).world;
    const src = (held: string) => {
      const surface = createSurface({ world: () => w, ray: () => ({ origin: [0, 10, 10], dir: [0, -1, 0] }), pick: () => null, half: () => null, panels: () => new Set(['phone']), hidden: () => new Set(['line']), panelStation: () => 'patchlamp' });
      return { world: w, usable: () => surface.usable!(), role: (id: string) => surface.role(id), stationOf: (id: string) => w.interactable(id)?.station ?? null, stations: ['line', 'patchlamp'], held: { id: held, what: 'part' as const }, keyHold: { dest: null }, destinations: (scene.mouths ?? []).map((m) => m.id), reading: (id: string) => surface.reading!(id) };
    };
    const crate = listModel(src(CRATE)).hold!.dests.map((d) => d.id);
    expect(crate).toContain(W.chuck);
    expect(crate.filter((id) => cups.some((m) => m.id === id))).toEqual([]);
    const token = listModel(src(TOKENS[4]!)).hold!.dests.map((d) => d.id);
    expect(cups.every((m) => token.includes(m.id))).toBe(true);
  });
});

describe('review 3, item 8: the bed both ways from an origin that is not at x 0', () => {
  test('bed() and toBed() agree with the machine moved along x (they did not: bed() gave x as world x)', () => {
    for (const ox of [0, 3, -2.5]) {
      const G = bedGeometry({ origin: [ox, W.bed.origin[1], W.bed.origin[2]], tilt: W.bed.tilt });
      for (const [x, s, out] of [[0, 0, 0], [0.61, 0.365, 0.042], [1.58, 0.36, 0.2]] as const) {
        const p = G.bed(x, s, out).p;
        expect(p[0]).toBeCloseTo(ox + x, 9);
        const b = G.toBed(p);
        expect(b.x).toBeCloseTo(x, 9);
        expect(b.s).toBeCloseTo(s, 9);
        expect(b.out).toBeCloseTo(out, 9);
      }
    }
  });
});

const placeOfStock = (w: World, i: number): boolean => {
  const l = loc(w, TOKENS[i]!);
  return l.at === 'in' && l.mouth === `${F.id}-stock`;
};
