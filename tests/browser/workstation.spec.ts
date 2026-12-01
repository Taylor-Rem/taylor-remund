import { expect, test, type Page } from '@playwright/test';
import { gpuArgs } from '../../playwright.config.ts';
import { startDevServer, type DevServer } from '../../scripts/capture.ts';

// Plan L2: the workstation, drawn as the wheel, and the ledger's fixture on it, played on /dev/bench/?work=1 on the real
// GPU (a development switch: the shipped bench has none of it). The acceptance line's run: the ledger's crate docked by
// a hand (tap it, tap the chuck), the first deal waited for, one token moved to another cup by pointer (a drag), the
// handwheel turned, the lever pulled, UNDO pulled, the crate ejected, the simulation's state asserted at each step
// through the page's test hook. Then the plan's Lifecycle: "Reset the workshop" in the middle of a repair draws what a
// fresh page draws. Then reduced motion (§ B10), a refusal's slip (law 2), and the controls list with the keys (§ B6),
// on the stage page itself (its list is there; in development it reads the switch from the address too).

test.use({ channel: 'chrome', launchOptions: { args: gpuArgs } });
test.describe.configure({ mode: 'serial' });
test.setTimeout(8 * 60_000);

let server: DevServer | null = null;
let origin = process.env.I1_ORIGIN ?? '';
test.beforeAll(async () => {
  if (!origin) {
    server = await startDevServer();
    origin = server.origin;
  }
});
test.afterAll(() => server?.stop());

type XY = { x: number; y: number };
const CRATE = 'crate-1';
const TOKENS = Array.from({ length: 9 }, (_, i) => `ledger-pay-${i}`);
/** The bed (sim/scenes/bench.ts WORKSTATION.bed, LEDGER_FIXTURE): a cup's point, `out` off the face. */
const TILT = Math.atan2(1.18 - 0.88, -0.28 - -0.8);
const TRAYS = [0.28, 0.61, 0.94, 1.27];
const RANKS = [0.2, 0.365, 0.53];
/** (Plan L4) Where the machine's own frame stands on the bench: against the belt (WORKSTATION.at). */
const AT_Z = 3.13;
const cupPoint = (m: number, r: number, out = 0.04): number[] => [TRAYS[m]!, 1.18 + out * Math.cos(TILT) - RANKS[r]! * Math.sin(TILT), AT_Z - 0.8 + out * Math.sin(TILT) + RANKS[r]! * Math.cos(TILT)];
/** (Plan L4, M6) The collar's top, where an ejected crate waits (WORKSTATION.collar). */
const COLLAR = [-0.85, 1.42, AT_Z - 0.5];

const frameNo = (page: Page): Promise<number> => page.evaluate(() => (window as any).__bench.ws.driver.frames as number);
async function frames(page: Page, n = 6): Promise<void> {
  const f0 = await frameNo(page);
  await page.waitForFunction((f) => (window as any).__bench.ws.driver.frames >= f, f0 + n, { timeout: 0, polling: 30 });
}
async function until(page: Page, fn: () => Promise<boolean>, limit = 900, what = ''): Promise<void> {
  const f0 = await frameNo(page);
  for (;;) {
    if (await fn()) return;
    if ((await frameNo(page)) - f0 > limit) throw new Error(`not within ${limit} frames: ${what}`);
    await page.waitForTimeout(40);
  }
}
/** The workstation's and its fixture's view (the simulation's). */
const ws = (page: Page): Promise<any> => page.evaluate(() => (window as any).__bench.ws.world.machine('workstation'));
const placeOf = async (page: Page): Promise<string[]> => ((await ws(page)).fixture?.payments ?? []).map((p: any) => p.place + (p.cup ? `${p.cup.month}${p.cup.rank}` : ''));
const project = (page: Page, p: number[]): Promise<XY> => page.evaluate((p) => (window as any).__bench.project(p), p);
const screenOf = (page: Page, id: string): Promise<XY & { r: number }> => page.evaluate((id) => (window as any).__bench.ws.surface.screen(id), id);
/** What the view draws (view/workstation/views.ts `drawn`). */
const drawn = (page: Page): Promise<any> => page.evaluate(() => (window as any).__bench.ws.stage.scene.getObjectByName('workstation-fixture')?.userData.drawn());

/** The ghost, once the held token has stopped under the hand and the ghost has read the same for 8 frames running (else null after 120 frames). */
async function steadyGhost(page: Page, token: string): Promise<string | null> {
  let last: { p: number[]; g: string | null } | null = null;
  let same = 0;
  for (let k = 0; k < 60; k++) {
    await frames(page, 2);
    const now = await page.evaluate((t) => ({ p: (window as any).__bench.ws.world.motion(t).pose.p as number[], g: (window as any).__bench.ws.stage.scene.getObjectByName('workstation-fixture').userData.drawn().ghost as string | null }), token);
    const still = last !== null && Math.hypot(now.p[0]! - last.p[0]!, now.p[1]! - last.p[1]!, now.p[2]! - last.p[2]!) < 5e-4 && now.g === last.g;
    same = still ? same + 1 : 0;
    last = now;
    if (same >= 4) return now.g;
  }
  return null;
}
async function open(page: Page, path = '/dev/bench/?work=1'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${origin}${path}`);
  await page.waitForFunction(() => (window as any).__handoff?.phase === 'live' && (window as any).__ready === true, null, { timeout: 0, polling: 100 });
  // every slip the world prints, kept
  await page.evaluate(() => {
    const w = window as any;
    w.__slips = [];
    w.__bench.ws.onFrame((f: { events: { type: string; content?: string; by?: string }[] }) => {
      for (const e of f.events) if (e.type === 'card' && e.by === 'workstation') w.__slips.push(e.content);
    });
  });
  return errors;
}
/** The camera close on the machine (as a visitor brings it, by zooming toward it). */
async function frameMachine(page: Page): Promise<void> {
  await page.evaluate(() => {
    const c = (window as any).__bench.ws.stage.camera;
    c.cutTo({ focus: [0.55, 1.0, 3.13 - 0.35], zoom: 0.8 });
  });
  await frames(page, 4);
}
/**
 * A press on `id` where it is drawn, made only once the press would take it: the pointer is over it, and what is under
 * the pointer at that moment is `id` (a handle riding the carriage as it eases to its stop, a token on its way home,
 * Fetch passing in front: each moves the target, so the hand waits for it, as a visitor's does).
 */
async function clickOn(page: Page, id: string): Promise<void> {
  for (let k = 0; k < 150; k++) {
    const p = await screenOf(page, id);
    await page.mouse.move(p.x, p.y);
    await frames(page, 2);
    const over = await page.evaluate(({ id, p }) => {
      const ws = (window as any).__bench.ws;
      const held = ws.world.holding()?.id ?? null;
      const cv: HTMLCanvasElement = document.querySelector('canvas')!;
      const o = cv.getBoundingClientRect();
      return ws.surface.at(p.x - o.left, p.y - o.top, 'mouse', held, held ? 'part' : null)?.id === id;
    }, { id, p });
    if (over) {
      await page.mouse.down();
      await frames(page, 2);
      await page.mouse.up();
      await frames(page, 3);
      return;
    }
  }
  throw new Error(`a press never found ${id} under the pointer`);
}
async function dock(page: Page): Promise<void> {
  // tap the crate, then tap the chuck (the collar's top): the ledger's crate is taken in
  await clickOn(page, CRATE);
  await until(page, () => page.evaluate((c) => (window as any).__bench.ws.world.holding()?.id === c, CRATE), 120, 'the crate in the hand');
  await clickOn(page, 'ws-chuck');
  await until(page, async () => (await ws(page)).crate === CRATE, 300, 'docked');
}

test('the acceptance run: dock, the first deal, a token moved by pointer, the handwheel, the lever, UNDO, eject', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = await open(page);
  expect((await ws(page)).crate).toBeNull();

  // ── dock: the trays come out, the first deal plays a token at a time, then one payment bounces ──
  await dock(page);
  expect(await page.evaluate((c) => (window as any).__bench.ws.world.mode(c), CRATE)).toBe('machine');
  await until(page, async () => { const v = await ws(page); return v.run === null && v.fixture.payments.some((p: any) => p.bounced); }, 900, 'the first deal');
  const v0 = await ws(page);
  expect(v0.fixture.payments.filter((p: any) => p.place === 'cup')).toHaveLength(9);
  expect(v0.fixture.payments.filter((p: any) => p.bounced)).toHaveLength(1);
  // its months read wrong once their checks are done (plan L7, the mix: month two's rent bounced, so month two's general
  // money and month three's credit must move; month four's rent is still its own)
  await until(page, async () => (await ws(page)).fixture.months.every((m: any) => !m.flagged), 300, 'the checks');
  expect((await ws(page)).fixture.months.map((m: any) => m.right)).toEqual([true, false, false, true]);
  const d0 = await drawn(page);
  expect(d0.trays).toBe(1);
  expect(d0.lamps).toEqual(['amber', 'red', 'red', 'amber']);
  // (plan L7) earmarked money drawn with its row's ring (the rent pool 0, credits 1), general money plain, and both
  // earmarked rows' cups in their colour; month two's general money sits in month two's credit cup
  expect(d0.coins).toEqual([0, 1, 2, 0, 2, 0, 1, 2, 0]);
  expect(d0.marks).toEqual([0, 1, null, 0, null, 0, 1, null, 0]);
  expect(d0.rims).toEqual([0, 1, 2, 3].map(() => [true, true]));
  expect((await placeOf(page))[4]).toBe('cup11');

  // ── one token moved to another cup by a drag: the last month's first cup to its second ──
  await frameMachine(page);
  const token = TOKENS[8]!;
  expect((await placeOf(page))[8]).toBe('cup30');
  const from = await screenOf(page, token);
  const to = await project(page, cupPoint(3, 1));
  await page.mouse.move(from.x, from.y);
  await frames(page, 2);
  await page.mouse.down();
  await until(page, () => page.evaluate((t) => (window as any).__bench.ws.world.holding()?.id === t, token), 60, 'the token in the hand');
  // the month it was lifted from is flagged while it is in the hand
  await frames(page, 4);
  expect((await ws(page)).fixture.months[3].flagged).toBe(true);
  for (let k = 1; k <= 12; k++) {
    await page.mouse.move(from.x + ((to.x - from.x) * k) / 12, from.y + ((to.y - from.y) * k) / 12);
    await frames(page, 1);
  }
  // a hand carries a token a little above the bed, so it is seen over the cup from a little further up the screen: the
  // hand looks for a place where the ghost shows it will sit in another cup of that tray (as a visitor does, by eye).
  // Each try waits until the carried token has stopped under the hand (it trails it by its weight) and the ghost has
  // read the same for several frames running; then the hand lets go, and the catch lands where the ghost pointed then.
  const another = (g: string | null): boolean => g === 'cup31' || g === 'cup32';
  let released: string | null = null;
  for (let k = 0; k < 40 && released === null; k++) {
    await page.mouse.move(to.x, to.y + 30 - 3 * k);
    released = await steadyGhost(page, token);
    if (!another(released)) released = null;
  }
  expect(released, 'a place over another cup of the tray where the ghost holds still').not.toBeNull();
  await page.mouse.up();
  await until(page, async () => (await placeOf(page))[8] === released, 120, `caught where the ghost pointed (${released})`);
  await until(page, async () => (await ws(page)).fixture.months.every((m: any) => !m.flagged), 300, 'the check');
  expect((await ws(page)).fixture.months[3].right).toBe(false);

  // ── the handwheel: the carriage to the second month ──
  expect((await ws(page)).carriage).toBe(0);
  await clickOn(page, 'ws-handwheel');
  await until(page, async () => (await ws(page)).carriage === 1, 60, 'the carriage at the second month');
  // (the carriage is drawn easing there, its lever with it: a hand reaches for the lever where it comes to rest)
  await frames(page, 40);

  // ── the lever: the repair from the second month, a token at a time; every month then right ──
  const before = await placeOf(page);
  await clickOn(page, 'ws-lever');
  await until(page, async () => (await ws(page)).run !== null, 60, 'the run');
  expect((await ws(page)).run.stop).toBe(1);
  expect((await ws(page)).fixture.months.map((m: any) => m.flagged)).toEqual([false, true, true, true]);
  await until(page, async () => (await ws(page)).run === null, 900, 'the repair');
  await until(page, async () => (await ws(page)).fixture.months.every((m: any) => !m.flagged), 300, 'the checks');
  expect((await ws(page)).fixture.months.map((m: any) => m.right)).toEqual([true, true, true, true]);
  expect((await placeOf(page))[8]).not.toBe(released);

  // ── UNDO (the U key pulls the lever): the whole repair back in one pull ──
  await page.keyboard.press('u');
  await until(page, async () => JSON.stringify(await placeOf(page)) === JSON.stringify(before), 120, 'the repair undone');
  expect((await ws(page)).carriage).toBe(1);
  // it is seen running backwards: the tokens hop back (trips), then rest where the state says
  expect((await drawn(page)).flights).toBeGreaterThan(0);
  await until(page, async () => (await drawn(page)).flights === 0, 120, 'the hops back');

  // ── (plan L3, H1) a token dragged off the machine and let go on the bench: it comes home to the rail by itself ──
  {
    const t5 = TOKENS[5]!;
    await frameMachine(page);
    const f5 = await screenOf(page, t5);
    // (plan L4: off the machine onto the open bench right of it, in front of the platen: its front is the belt. The point
    // is at about the height a hand carries a token, so it is let go over the open bench, not over the belt nearer the eye)
    const off = await project(page, [3.1, 1.0, 2.3]);
    await page.mouse.move(f5.x, f5.y);
    await frames(page, 2);
    await page.mouse.down();
    await until(page, () => page.evaluate((t) => (window as any).__bench.ws.world.holding()?.id === t, t5), 60, 'token 5 in the hand');
    for (let k = 1; k <= 10; k++) {
      await page.mouse.move(f5.x + ((off.x - f5.x) * k) / 10, f5.y + ((off.y - f5.y) * k) / 10);
      await frames(page, 1);
    }
    await frames(page, 10);
    await page.mouse.up();
    await until(page, async () => (await placeOf(page))[5] === 'stock', 300, 'token 5 home on the rail');
    // (it is drawn flying there: the hand reaches for it where it lands)
    await until(page, async () => (await drawn(page)).flights === 0, 120, 'the flight home over');
  }
  // ── (plan L3, H3) tap a token, then tap a cup: it goes there ──
  {
    await frameMachine(page);
    const pl = await placeOf(page);
    const free = [0, 1, 2, 3].flatMap((m) => [0, 1, 2].map((r) => `cup${m}${r}`)).filter((c) => !pl.includes(c));
    const target = free[0]!;
    await clickOn(page, TOKENS[5]!);
    await until(page, () => page.evaluate((t) => (window as any).__bench.ws.world.holding()?.id === t, TOKENS[5]!), 60, 'token 5 taken by a tap');
    await clickOn(page, `ws-cup-${target[3]}-${target[4]}`);
    await until(page, async () => (await placeOf(page))[5] === target, 120, `token 5 tapped into ${target}`);
  }
  // ── eject: the trays fold in, the tokens fly home, the crate comes up the well onto the collar, shut, and waits ──
  await clickOn(page, 'ws-eject');
  await until(page, async () => (await ws(page)).crate === null, 60, 'ejected');
  const homes = (await drawn(page)).homes;
  expect(homes).toBeGreaterThan(0);
  await until(page, async () => (await drawn(page)).homes === 0 && (await drawn(page)).trays === 0, 300, 'the show over');
  await until(page, async () => (await drawn(page)).crate === false, 120, 'the crate up');
  const p = await page.evaluate((c) => (window as any).__bench.ws.world.motion(c).pose.p as number[], CRATE);
  expect(Math.hypot(p[0]! - COLLAR[0]!, p[2]! - COLLAR[2]!)).toBeLessThan(0.05);
  expect(p[1]!).toBeCloseTo(COLLAR[1]! + 0.4, 1);
  expect(await page.evaluate((c) => (window as any).__bench.ws.world.setting(c, 'open'), CRATE)).not.toBe(true);
  for (const t of TOKENS) expect(await page.evaluate((t) => (window as any).__bench.ws.world.mode(t), t)).toBe('gone');
  // (plan L4, M6) it waits there, not docked; the iris stands open under it
  await frames(page, 60);
  expect((await ws(page)).crate).toBeNull();
  expect((await drawn(page)).iris).toBeGreaterThan(1);
  // taken by a tap and set back on the collar by a tap, it docks again
  await clickOn(page, CRATE);
  await until(page, () => page.evaluate((c) => (window as any).__bench.ws.world.holding()?.id === c, CRATE), 120, 'the crate in the hand');
  await clickOn(page, 'ws-chuck');
  await until(page, async () => (await ws(page)).crate === CRATE, 300, 'docked again');
  expect(errors).toEqual([]);
});

test('Lifecycle: "Reset the workshop" in the middle of a repair draws what a fresh page draws', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = await open(page);
  await frames(page, 30);
  const fresh = await drawn(page);
  await page.evaluate(() => {
    const w = (window as any).__bench.ws;
    const m = w.world.motion('crate-1');
    w.dispatch({ type: 'grab', id: 'crate-1', grip: m.pose.p });
  });
  await frames(page, 2);
  await page.evaluate(() => (window as any).__bench.ws.dispatch({ type: 'place', at: 'ws-chuck' }));
  await until(page, async () => { const v = await ws(page); return v.crate !== null && v.run === null && v.fixture.payments.some((p: any) => p.bounced); }, 900, 'the first deal');
  // (the first deal's last hop may still be in the air: the repair is waited for first, then a token on its trip)
  await frames(page, 30);
  await page.evaluate(() => (window as any).__bench.ws.dispatch({ type: 'press', id: 'ws-lever' }));
  await until(page, async () => (await ws(page)).run !== null, 60, 'the repair');
  // in the middle of the repair: tokens on their trips, flags up, the wheel turning
  await until(page, async () => (await drawn(page)).flights > 0, 300, 'a token on its trip');
  expect((await ws(page)).run).not.toBeNull();
  await page.evaluate(() => (window as any).__bench.ws.dispatch({ type: 'reset' }));
  await frames(page, 6);
  expect((await ws(page)).crate).toBeNull();
  const after = await drawn(page);
  expect(after).toEqual(fresh);
  // and stays so (nothing left over plays on)
  await frames(page, 30);
  expect(await drawn(page)).toEqual(fresh);
  expect(errors).toEqual([]);
});

test('plan L7 X5: &ledger=lanes boots the lanes of yesterday (every tier earmarked, its rail, no rings)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = await open(page, '/dev/bench/?work=1&ledger=lanes');
  await dock(page);
  await until(page, async () => { const v = await ws(page); return v.run === null && v.fixture.payments.some((p: any) => p.bounced); }, 900, 'the first deal');
  const v = await ws(page);
  expect(v.fixture.payments.map((p: any) => [p.tier, p.month, p.general])).toEqual([[0, 0, false], [1, 0, false], [2, 0, false], [0, 1, false], [1, 1, false], [2, 1, false], [0, 2, false], [1, 2, false], [0, 3, false]]);
  // (the first deal as yesterday: each payment in its own month and row; the bounced one, 3, left in its cup)
  expect(await placeOf(page)).toEqual(['cup00', 'cup01', 'cup02', 'cup10', 'cup11', 'cup12', 'cup20', 'cup21', 'cup30']);
  await until(page, async () => (await ws(page)).fixture.months.every((m: any) => !m.flagged), 300, 'the checks');
  expect((await ws(page)).fixture.months.map((m: any) => m.right)).toEqual([true, false, false, false]);
  const d = await drawn(page);
  expect(d.coins).toEqual([0, 1, 2, 0, 1, 2, 0, 1, 0]);
  expect(d.marks).toEqual(Array(9).fill(null));
  expect(d.rims).toEqual([0, 1, 2, 3].map(() => [false, false]));
  expect(errors).toEqual([]);
});

test('reduced motion: the state is drawn at once, without the show', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = await open(page);
  await page.evaluate(() => {
    const w = (window as any).__bench.ws;
    w.dispatch({ type: 'grab', id: 'crate-1', grip: w.world.motion('crate-1').pose.p });
  });
  await frames(page, 2);
  await page.evaluate(() => (window as any).__bench.ws.dispatch({ type: 'place', at: 'ws-chuck' }));
  await until(page, async () => (await ws(page)).crate !== null, 300, 'docked');
  await frames(page, 2);
  let d = await drawn(page);
  expect(d.trays).toBe(1);
  expect(d.crate).toBe(false);
  // through the whole first deal, no token is ever on a trip
  for (let k = 0; k < 20; k++) {
    d = await drawn(page);
    expect(d.flights).toBe(0);
    await frames(page, 3);
  }
  await page.evaluate(() => (window as any).__bench.ws.dispatch({ type: 'press', id: 'ws-eject' }));
  await until(page, async () => (await ws(page)).crate === null, 60, 'ejected');
  await frames(page, 2);
  d = await drawn(page);
  expect(d.trays).toBe(0);
  expect(d.homes).toBe(0);
  expect(errors).toEqual([]);
});

test('a refusal prints its slip; the controls list names every control, and the keys work them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${origin}/?work=1`);
  await page.waitForFunction(() => (window as any).__handoff?.phase === 'live' && !!(window as any).__handoff.workshop, null, { timeout: 0, polling: 100 });
  await page.evaluate(() => {
    const w = window as any;
    w.__bench = { ws: w.__handoff.workshop };
    w.__slips = [];
    w.__bench.ws.onFrame((f: { events: { type: string; content?: string; by?: string }[] }) => {
      for (const e of f.events) if (e.type === 'card' && e.by === 'workstation') w.__slips.push(e.content);
    });
  });
  // the three controls, by name, in the list
  await page.waitForFunction(() => document.querySelectorAll('#controls button[data-id^="ws-"]').length === 3, null, { timeout: 60_000 });
  // (the handwheel's says where it stands, as the bench's dials do: the carriage's stop of the machine's five)
  for (const [id, name] of [['ws-handwheel', 'Workstation handwheel, 1 of 5'], ['ws-lever', 'Workstation lever'], ['ws-eject', 'Workstation eject']] as const) {
    await expect(page.locator(`#controls button[data-id="${id}"]`)).toHaveText(name);
  }
  // the lever from the keys with nothing docked: refused, with its slip
  await page.locator('#controls button[data-id="ws-lever"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window as any).__slips.includes('slip.workstation.empty'), null, { timeout: 30_000 });
  // the handwheel from the keys: the carriage steps along
  const c0 = await page.evaluate(() => (window as any).__bench.ws.world.machine('workstation').carriage);
  await page.locator('#controls button[data-id="ws-handwheel"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction((c) => (window as any).__bench.ws.world.machine('workstation').carriage !== c, c0, { timeout: 30_000 });
  expect(errors).toEqual([]);
});

test('a phone\'s width (review 3 item 9; plan L3, H4): docking looks at the fixture; a token is a 44 px target there; tap a token, then a cup', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await open(page);
  await page.evaluate(() => {
    const w = (window as any).__bench.ws;
    w.dispatch({ type: 'grab', id: 'crate-1', grip: w.world.motion('crate-1').pose.p });
  });
  await frames(page, 2);
  await page.evaluate(() => (window as any).__bench.ws.dispatch({ type: 'place', at: 'ws-chuck' }));
  await until(page, async () => { const v = await ws(page); return v.crate !== null && v.run === null && v.fixture.payments.some((p: any) => p.bounced); }, 900, 'the first deal');
  // the look holds the fixture: wait for the camera to rest
  await until(page, () => page.evaluate(() => !(window as any).__bench.ws.stage.camera.easing), 300, 'the camera at rest');
  expect(await page.evaluate(() => (window as any).__bench.ws.stage.camera.lookId)).toBe('ws-look');
  const r = await screenOf(page, TOKENS[8]!);
  // a 44 px target: a press 22 px off the coin's middle, any way, still takes the token (the pick box, padded past the coin)
  const hits = await page.evaluate(({ id, c }) => {
    const s = (window as any).__bench.ws.surface;
    const cv: HTMLCanvasElement = document.querySelector('canvas')!;
    const o = cv.getBoundingClientRect();
    return ([[21, 0], [-21, 0], [0, 21], [0, -21]] as const).map(([dx, dy]) => s.at(c.x + dx - o.left, c.y + dy - o.top, 'touch', null)?.id ?? null).filter((x: string | null) => x === id).length;
  }, { id: TOKENS[8]!, c: r });
  expect(hits, 'presses 21 px off the token\'s middle that take it').toBe(4);
  // tap, then tap: payment 8 from (3, 0) into (3, 1)
  await clickOn(page, TOKENS[8]!);
  await until(page, () => page.evaluate((t) => (window as any).__bench.ws.world.holding()?.id === t, TOKENS[8]!), 60, 'taken by a tap');
  await clickOn(page, 'ws-cup-3-1');
  await until(page, async () => (await placeOf(page))[8] === 'cup31', 120, 'tapped into (3, 1)');
  expect(errors).toEqual([]);
});
