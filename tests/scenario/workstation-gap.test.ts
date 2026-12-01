// Plan L4, the owner (2026-12-01): "The clearance behind the workstation looks very tight, so please make sure Fetch can
// reliably navigate it during actual play." A seeded soak on the workstation's full bench in play mode, the crew running,
// in which a scripted hand plays around the gap behind the machine (workstation-gap-helpers.ts `act`: crates set and
// thrown into it, two stacked there, Fetch picked up and set down or thrown into it with and without a crate, UNDO pulled
// as he passes the lever, the ledger's crate docked and ejected as he passes behind, the Button, "Reset the workshop",
// the pad and the belt emptied so he must go to the stack, the stack emptied onto the belt so he must restock it, and long
// stretches of nothing), then a quiet minute; the same seeded script on the default bench (its own tightest stretch of
// tape: the belt and the phone) for the pace. It prints one JSON line per bench.
//   GAP_SOAK=60 VITEST_MAX_WORKERS=8 npx vitest run tests/scenario/workstation-gap.test.ts   (the measurement: 60 sessions)
//   GAP_SOAK_FROM=<n> the first seed; GAP_MINUTES=<m> the hand's minutes per session (default 3); GAP_TAIL=<s> the quiet tail.
import { describe, expect, test } from 'vitest';
import { FULL_BENCH } from './line-helpers.ts';
import { wsWorld } from './workstation-helpers.ts';
import { startPlay } from './fetch-helpers.ts';
import { act, draw, fresh, QUIET_FROM, gapGeo, setDown, spread, watcher, type GapGeo, type Seen } from './workstation-gap-helpers.ts';
import { withWorkstation } from '../../src/workshop/sim/scenes/bench.ts';
import { HZ, steps } from '../../src/workshop/sim/clock.ts';
import { rng } from '../../src/workshop/sim/rng.ts';
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';

const SESSIONS = Number(process.env.GAP_SOAK ?? 6);
const FROM = Number(process.env.GAP_SOAK_FROM ?? 1);
const MINUTES = Number(process.env.GAP_MINUTES ?? 3);
const TAIL = Number(process.env.GAP_TAIL ?? 60);
const WS = withWorkstation(FULL_BENCH);

async function soak(scene: SceneDesc, label: string): Promise<{ seen: Seen; geo: GapGeo; perSession: { seed: string; feeds: number; minutes: number }[] }> {
  const geo = gapGeo(scene);
  const seen = fresh();
  const perSession: { seed: string; feeds: number; minutes: number }[] = [];
  for (let s = FROM; s < FROM + SESSIONS; s++) {
    const seed = `gap-${s}`;
    const { w, t } = await wsWorld(seed, scene);
    startPlay(w);
    const t0 = w.step;
    const watch = watcher(w, geo, seen, seed, t0);
    const run = (n: number): void => {
      for (let i = 0; i < n; i++) watch.step(t.run(1));
    };
    const r = rng(`gap-hand-${s}`);
    const end = t0 + steps(MINUTES * 60);
    const feeds0 = seen.feeds;
    let k = 0;
    while (w.step < end) {
      const d = draw(r);
      const a = act(w, run, geo, d, k++);
      if (a) watch.disturbed(a);
      run(steps(d.kind >= QUIET_FROM ? d.quiet : d.after));
    }
    if (w.holding()) w.dispatch({ type: 'release', velocity: [0, 0, 0] });
    run(steps(TAIL));
    watch.end();
    seen.sessions++;
    seen.seconds += (w.step - t0) / HZ;
    perSession.push({ seed, feeds: seen.feeds - feeds0, minutes: (w.step - t0) / HZ / 60 });
    w.dispose();
  }
  void label;
  return { seen, geo, perSession };
}

/** The fixed bodies near either bench's tight stretch (the rest are metres off his tape). */
const NEAR_IDS = ['ws-base', 'ws-headstock', 'ws-bed-block', 'ws-bed', 'ws-tailstock', 'undo', 'phone', 'belt-bed', 'platen-plinth', 'opening-stand'];
const pick = (r: Record<string, number>): Record<string, number> => Object.fromEntries(Object.entries(r).filter(([k]) => NEAR_IDS.includes(k)));
const summary = (x: Seen, geo: GapGeo): Record<string, unknown> => ({
  sessions: x.sessions,
  minutes: Math.round(x.seconds / 6) / 10,
  gap: [Math.round(geo.s0 * 100) / 100, Math.round(geo.s1 * 100) / 100],
  feeds: x.feeds,
  feedsPerMinute: Math.round((x.feeds / (x.seconds / 60)) * 100) / 100,
  passes: x.passes,
  passesCarrying: x.passesCarrying,
  gapSeconds: Math.round(x.gapSeconds),
  body: pick(x.body),
  bodyWorst: x.bodyWorst,
  crate: pick(x.crate),
  crateWorst: x.crateWorst,
  crateOver: x.crateOver,
  crateOverDeep: x.crateOverDeep,
  gapBody: x.gapBody,
  gapBodyAt: x.gapBodyAt,
  gapCrate: x.gapCrate,
  gapCrateAt: x.gapCrateAt,
  stalls: x.stalls.length,
  stallsLongest: x.stalls.reduce((a, b) => Math.max(a, b.dur), 0),
  acts: x.acts,
  recover: spread(x.recover),
  cards: x.cards,
  nudged: x.nudged,
  knocked: x.knocked,
  gaveUp: x.gaveUp,
  sweeps: x.sweeps,
  sweepsFromGap: x.sweepsFromGap,
  leftOnTape: x.leftOnTape.length,
  leftOnTapeBy: x.leftOnTape.reduce<Record<string, number>>((a, b) => ({ ...a, [b.by]: (a[b.by] ?? 0) + 1 }), {}),
  leftOnTapeDur: spread(x.leftOnTape.map((l) => l.dur)),
  shoves: x.shoves,
  shoved: spread(x.shoved),
  shovedOver1: x.shoved.filter((d) => d > 1).length,
  shovedFar: x.shovedFar,
  stackKnocked: x.stackKnocked.length,
  collarSweeps: x.collarSweeps,
  inBody: x.inBody.length,
  under: x.under.length,
  blockingAtEnd: x.blockingAtEnd.length,
  fetchOff: x.fetchOff.length,
  offTape: x.offTape.length,
});

describe('the gap behind the workstation, in play', () => {
  test(`${SESSIONS} sessions of ${MINUTES} min (and a quiet ${TAIL} s) under a mischievous hand, on both benches`, async () => {
    const ws = await soak(WS, 'workstation');
    const df = await soak(FULL_BENCH, 'default');
    process.stderr.write(`\ngap soak, the workstation's bench: ${JSON.stringify(summary(ws.seen, ws.geo))}\n`);
    process.stderr.write(`gap soak, the default bench: ${JSON.stringify(summary(df.seen, df.geo))}\n`);
    if (process.env.GAP_SHOW === '1') {
      for (const [name, x] of [['workstation', ws], ['default', df]] as const) {
        process.stderr.write(`\n── ${name} ──\nper session: ${JSON.stringify(x.perSession.map((p) => `${p.seed} ${p.feeds}`))}\n`);
        for (const [k, v] of Object.entries(x.seen.bodyAt)) if (NEAR_IDS.includes(k)) process.stderr.write(`body vs ${k}: ${v}\n`);
        for (const [k, v] of Object.entries(x.seen.crateAt)) if (NEAR_IDS.includes(k)) process.stderr.write(`crate vs ${k}: ${v}\n`);
        for (const st of x.seen.stalls) process.stderr.write(`stall ${JSON.stringify(st)}\n`);
        for (const l of x.seen.leftOnTape) process.stderr.write(`left on tape ${JSON.stringify(l)}\n`);
        for (const l of x.seen.stackKnocked) process.stderr.write(`stack knocked: ${l}\n`);
        for (const l of [...x.seen.inBody, ...x.seen.under, ...x.seen.blockingAtEnd, ...x.seen.fetchOff, ...x.seen.offTape.slice(0, 20)]) process.stderr.write(`lost/off: ${l}\n`);
      }
    }
    expect(ws.seen.sessions).toBe(SESSIONS);
  }, 60 * 60_000);
});

/**
 * The crate in his hands, through the corners either side of the gap. Fetch carries a crate about 0.8 in front of his
 * middle and turns at each corner of his tape about his own middle, so the crate swings wide of the tape. On the
 * workstation's tape the first corner (-2.25, 2.78) is 0.78 off the headstock and the second (-2.25, 1.23) 0.70 off the
 * UNDO lever's console: the large crate (0.8 across) passes into both. Nothing stops it (a crate in his hands is driven,
 * not simulated): it is drawn through them. The script: the visitor takes the stack's top crate (crate-2) to the open
 * bench far right and sets the ledger's crate (crate-1, the large one) on the chute's pad; Revert puts it away (the
 * visitor's, so not Fetch's to carry), it comes back up the chute onto the pad fresh, and Fetch carries it to the stack
 * to restock it, through both corners. KNOWN: it pins the fault as it is today (it fails when the fault is fixed: then
 * assert the crate's clearance is never below 0).
 */
async function largeCrateRestocked(scene: SceneDesc): Promise<Seen> {
  const geo = gapGeo(scene);
  const seen = fresh();
  const { w, t } = await wsWorld('gap-L', scene);
  startPlay(w);
  const watch = watcher(w, geo, seen, 'gap-L', w.step);
  const pad = scene.runner.rounds!.pad!;
  let took = false;
  const run = (n: number): void => {
    for (let i = 0; i < n; i++) {
      watch.step(t.run(1));
      const l = w.part('crate-1')!.location;
      if (w.crew('fetch')!.carrying === 'crate-1' && l.at === 'rest' && Math.hypot(l.pose.p[0] - pad[0], l.pose.p[2] - pad[1]) < 0.5) took = true;
    }
  };
  run(steps(2));
  setDown(w, run, 'crate-2', [5.4, 0, 1.9]);
  setDown(w, run, 'crate-1', [pad[0], 0, pad[1]]);
  run(steps(60));
  watch.end();
  w.dispose();
  if (!took) throw new Error('the script no longer has Fetch carry the large crate from the pad');
  return seen;
}

describe('the crate in his hands at the corners either side of the gap', () => {
  test('KNOWN, the workstation\'s bench: the large crate he carries from the pad to the stack passes into the headstock and the UNDO lever', async () => {
    const seen = await largeCrateRestocked(WS);
    process.stderr.write(`\nthe large crate restocked, the workstation's bench: ${JSON.stringify(seen.crateOverDeep)} (steps over: ${JSON.stringify(seen.crateOver)})\n${seen.crateWorst}\n`);
    expect(seen.crateOverDeep['ws-headstock L'], 'the fault: the large crate into the headstock').toBeLessThan(-0.2);
    expect(seen.crateOverDeep['undo L'], 'the fault: the large crate into the lever').toBeLessThan(-0.2);
    expect(seen.crateOverDeep['ws-headstock S'], 'the fault: his first turn, crate-4 into the headstock').toBeLessThan(-0.01);
    // his body stays clear of every fixed body, the crate in his hands or not
    expect(Math.min(...Object.values(seen.body))).toBeGreaterThan(0);
  }, 120_000);
});
