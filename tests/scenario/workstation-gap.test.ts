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
import { act, draw, fresh, QUIET_FROM, gapGeo, setDown, spread, throwTo, watcher, type GapGeo, type Seen } from './workstation-gap-helpers.ts';
import { withWorkstation } from '../../src/workshop/sim/scenes/bench.ts';
import { HZ, steps } from '../../src/workshop/sim/clock.ts';
import { rng } from '../../src/workshop/sim/rng.ts';
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';
import type { Vec3 } from '../../src/workshop/sim/types.ts';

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
const summary = (x: Seen, geo: GapGeo, per: readonly { feeds: number }[]): Record<string, unknown> => ({
  feedsPerSession: { min: Math.min(...per.map((p) => p.feeds)), max: Math.max(...per.map((p) => p.feeds)) },
  sessions: x.sessions,
  minutes: Math.round(x.seconds / 6) / 10,
  gap: [Math.round(geo.s0 * 100) / 100, Math.round(geo.s1 * 100) / 100],
  feeds: x.feeds,
  feedsPerMinute: Math.round((x.feeds / (x.seconds / 60)) * 100) / 100,
  passes: x.passes,
  passesCarrying: x.passesCarrying,
  gapSeconds: Math.round(x.gapSeconds),
  bodyOnTape: pick(x.bodyTape),
  body: pick(x.body),
  bodyWorst: x.bodyWorst,
  crate: pick(x.crate),
  crateWorst: x.crateWorst,
  crateEpisodes: x.crateEpisodes,
  crateOver: x.crateOver,
  crateOverDeep: x.crateOverDeep,
  gapBody: x.gapBody,
  gapBodyAt: x.gapBodyAt,
  gapCrate: x.gapCrate,
  gapCrateAt: x.gapCrateAt,
  stalls: x.stalls.length,
  stallsLongest: x.stalls.reduce((a, b) => Math.max(a, b.dur), 0),
  stallList: x.stalls.map((st) => `${st.seed} t ${st.t} for ${st.dur} s ${st.why} ${st.state} at ${st.at}`),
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
  stackKnockedCarrying: x.stackKnockedCarrying,
  collarSweeps: x.collarSweeps,
  inBody: x.inBody.length,
  under: x.under.length,
  blockingAtEnd: x.blockingAtEnd.length,
  onTapeAtEnd: x.onTapeAtEnd.length,
  fetchOff: x.fetchOff.length,
  offTape: x.offTape.length,
  apart: x.apart.length,
});

/**
 * What held over the measurement (GAP_SOAK=60, 2026-12-01), as a list of what broke it (empty: all held):
 * - no crate ever inside a fixed body, or under the bench top; his body never off his tape on his wheels but while
 *   getting up, hurrying back or knocked;
 * - on his tape his body is never nearer a fixed body than 0.05 (the least seen: 0.095 on either bench; the platen's
 *   plinth, where his tape ends side-on to it, never overlapped: 0.010 the least); getting up, hurrying back after a
 *   throw, knocked or frozen by a rung off his tape, never more than 0.1 into one (the most seen: 0.064 into the
 *   workstation's base plate, 0.089 into the default bench's opening stand);
 * - he never stalls: never stuck rolling, skidding, hurrying back, knocked or flying, never standing with a crate past his
 *   own 7 s rule, never lying loose and not getting up (plan L8 cured the two ways he did: shut in right of the machine,
 *   in `return`, where he now hops back on his jets; and his body loose while his unit worked on without it, thrown and
 *   then the Button); his unit and his body never part (`apart`), and at the end of the quiet tail he is on his tape;
 * - the crate in his hands goes into no fixed body but those named (`known`: the headstock and the UNDO lever at the
 *   corners either side of the gap, KNOWN below, and the base plate's edge as he sets a crate down; on the default
 *   bench, the phone);
 * - he feeds the belt in every session.
 */
function faults(x: Seen, per: readonly { seed: string; feeds: number }[], known: readonly string[]): string[] {
  const out: string[] = [];
  if (x.inBody.length) out.push(`in a body: ${x.inBody.join('; ')}`);
  if (x.under.length) out.push(`under the bench: ${x.under.join('; ')}`);
  if (x.offTape.length) out.push(`off his tape: ${x.offTape.slice(0, 5).join('; ')}`);
  // (the platen's plinth: his tape ends 0.6 from it, by design, and he arrives there side-on, his nose to it)
  for (const [id, c] of Object.entries(x.bodyTape)) if (c < (id === 'platen-plinth' ? 0 : 0.05)) out.push(`on his tape, ${c} from ${id}: ${x.bodyTapeAt[id]}`);
  for (const [id, c] of Object.entries(x.body)) if (c < -0.1) out.push(`after a throw, ${-c} into ${id}: ${x.bodyAt[id]}`);
  for (const st of x.stalls) out.push(`stalled: ${JSON.stringify(st)}`);
  for (const o of x.fetchOff) out.push(`at the end: ${o}`);
  for (const a of x.apart) out.push(`his body and his unit apart: ${a}`);
  for (const k of Object.keys(x.crateOver)) if (!known.includes(k.split(' ')[0]!)) out.push(`the crate in his hands into ${k}: ${x.crateAt[k.split(' ')[0]!]}`);
  for (const p of per) if (p.feeds === 0) out.push(`${p.seed}: no feed`);
  return out;
}

describe('the gap behind the workstation, in play', () => {
  test(`${SESSIONS} sessions of ${MINUTES} min (and a quiet ${TAIL} s) under a mischievous hand, on both benches`, async () => {
    const ws = await soak(WS, 'workstation');
    const df = await soak(FULL_BENCH, 'default');
    process.stderr.write(`\ngap soak, the workstation's bench: ${JSON.stringify(summary(ws.seen, ws.geo, ws.perSession))}\n`);
    process.stderr.write(`gap soak, the default bench: ${JSON.stringify(summary(df.seen, df.geo, df.perSession))}\n`);
    if (process.env.GAP_SHOW === '1') {
      for (const [name, x] of [['workstation', ws], ['default', df]] as const) {
        process.stderr.write(`\n── ${name} ──\nper session: ${JSON.stringify(x.perSession.map((p) => `${p.seed} ${p.feeds}`))}\n`);
        for (const [k, v] of Object.entries(x.seen.bodyAt)) if (NEAR_IDS.includes(k)) process.stderr.write(`body vs ${k}: ${v}\n`);
        for (const [k, v] of Object.entries(x.seen.crateAt)) if (NEAR_IDS.includes(k)) process.stderr.write(`crate vs ${k}: ${v}\n`);
        for (const st of x.seen.stalls) process.stderr.write(`stall ${JSON.stringify(st)}\n`);
        for (const l of x.seen.leftOnTape) process.stderr.write(`left on tape ${JSON.stringify(l)}\n`);
        for (const l of x.seen.stackKnocked) process.stderr.write(`stack knocked: ${l}\n`);
        for (const [k, v] of Object.entries(x.seen.bodyTapeAt)) if (NEAR_IDS.includes(k)) process.stderr.write(`body on tape vs ${k}: ${v}\n`);
        for (const l of [...x.seen.inBody, ...x.seen.under, ...x.seen.blockingAtEnd, ...x.seen.onTapeAtEnd, ...x.seen.fetchOff, ...x.seen.offTape.slice(0, 20)]) process.stderr.write(`lost/off: ${l}\n`);
      }
    }
    expect(ws.seen.sessions).toBe(SESSIONS);
    expect(df.seen.sessions).toBe(SESSIONS);
    // what holds over the 60-session measurement, on both benches (the crate's fault it found is pinned below, KNOWN)
    // (the base plate, 0.07 high: a crate he sets down beside himself by his 7 s rule can come down with its edge 0.05 over
    // the plate's edge, to rest on it)
    expect(faults(ws.seen, ws.perSession, ['ws-headstock', 'undo', 'ws-base']), 'the workstation\'s bench').toEqual([]);
    expect(faults(df.seen, df.perSession, ['phone']), 'the default bench').toEqual([]);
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

/**
 * Fetch set down (or thrown, landing) right of the machine. Back on his wheels he heads for the nearest point of his
 * tape by a route round the fixed bodies, his footprint (0.69) clear of them (crew/fetch-route.ts); none can be found
 * from much of the open bench right of the machine (the machine's right end and the platen's plinth are 0.63 apart behind
 * it, its base 0.12 off the belt in front, and the striker and the platen close the rest; from some spots there the
 * planner finds a way and from their neighbours it does not: GAP_MAP=1 draws them). He stands
 * there in `return`, hands up at the visitor, and tries again every 3 s, for good: only a hand (or the Button's rewind,
 * or "Reset the workshop") gets him out. Found by the soak: gap-57 (Fetch thrown at (1.98, 0.78), landed at
 * (3.53, 2.35), there 200 s, to the session's end); gap-1 and gap-5 until the hand next took him. The spots are in
 * x 2.7 to 5.4, z 0.9 to 3.3: where t-components' crate starts and the funnel's rejects are set down, the open bench a
 * visitor plays on; set down at (3.0, 2.1) he is shut in. The default bench has no such spot (its map is all clear).
 * Plan L8 cured it: shut in, he shows the visitor his hands up for `shutInFor` (1.5 s) and hops back on his jets to the
 * nearest free point of his tape (crew/fetch.ts, `return`); asserted below, and by the map on every spot of both benches.
 */
async function setDownAt(scene: SceneDesc, at: Vec3, seconds: number): Promise<{ state: string; moved: number; back: number; rode: boolean }> {
  const { w, t } = await wsWorld('gap-shut', scene);
  startPlay(w);
  setDown(w, (n) => void t.run(n), 'fetch', at);
  const p0 = w.motion('fetch')!.pose.p;
  let back = -1;
  // (set down on the belt, he rides the line out through the dock and the chute throws him home: R2, by design)
  let rode = false;
  for (let i = 0; i < steps(seconds); i++) {
    t.run(1);
    if (w.mode('fetch') === 'machine' || w.mode('fetch') === 'gone') rode = true;
    const f = w.crew('fetch')!;
    if (back < 0 && w.mode('fetch') === 'crew' && !['return', 'shrug', 'jetpack', 'held'].includes(f.state)) back = i / HZ;
  }
  const f = w.crew('fetch')!;
  const r = { state: f.state, moved: Math.hypot(f.x - p0[0], f.z - p0[2]), back, rode };
  w.dispose();
  return r;
}

describe('Fetch set down right of the machine', () => {
  test('the default bench: from the same spot he is back at work within a few seconds', async () => {
    const r = await setDownAt(FULL_BENCH, [3.0, 0, 2.1], 10);
    expect(r.back).toBeGreaterThan(0);
    expect(r.back).toBeLessThan(6);
  }, 60_000);
  test('the workstation\'s bench: shut in there, he hops back on his jets and is back at work within a few seconds', async () => {
    const r = await setDownAt(WS, [3.0, 0, 2.1], 60);
    process.stderr.write(`\nFetch set down at (3.0, 2.1) on the workstation's bench, a minute later: ${JSON.stringify(r)}\n`);
    expect(r.back, 'back at work').toBeGreaterThan(0);
    expect(r.back).toBeLessThan(8);
    expect(r.moved, 'he left the spot').toBeGreaterThan(1);
  }, 120_000);
  test.runIf(process.env.GAP_MAP === '1')('the map: set down on a grid, he is back at work within 12 s from every spot (20 s where he rides the line)', async () => {
    const worst: string[] = [];
    const rides: string[] = [];
    for (const scene of [WS, FULL_BENCH]) {
      const rows: string[] = [];
      let slow = 0;
      for (let z = 3.3; z >= 0.9 - 1e-9; z -= 0.3) {
        let row = `z ${z.toFixed(1)} `;
        for (let x = -3.6; x <= 5.4 + 1e-9; x += 0.3) {
          const r = await setDownAt(scene, [x, 0, z], 20);
          // . back at work within 6 s, o within 12 s, s within 20 s, X still in return (shut in), ? anything else; b rode the
          // line out and was thrown home by the chute (on the belt: R2, by design; the time of the ride)
          row += r.rode ? 'b' : r.back >= 0 ? (r.back < 6 ? '.' : r.back < 12 ? 'o' : 's') : r.state === 'return' ? 'X' : '?';
          const said = `${scene.id} (${x.toFixed(1)}, ${z.toFixed(1)}): ${JSON.stringify(r)}`;
          // (a ride is left out of the 12 s bound, not out of coming back: within 20 s, the slowest 15.2 s by the belt, the
          // dock and the chute)
          if (r.rode) rides.push(said);
          if (r.rode ? r.back < 0 || r.back >= 20 : r.back < 0 || r.back >= 12) worst.push(said);
          if (!r.rode) slow = Math.max(slow, r.back);
        }
        rows.push(row);
      }
      process.stderr.write(`\n${scene.id}, Fetch set down at x -3.6 to 5.4 by 0.3 (left to right), z 3.3 to 0.9 (front to back), the slowest back ${slow.toFixed(2)} s:\n${rows.join('\n')}\n`);
    }
    process.stderr.write(`\nrode the line (back within 20 s, not 12): ${JSON.stringify(rides)}\n`);
    expect(worst).toEqual([]);
  }, 30 * 60_000);
});

/**
 * Found by the soak on the DEFAULT bench (gap-31, t 132 to the end): the visitor throws Fetch and presses the Button
 * while he is still in the air. During the rung he came to rest and got up (`held` -> `shrug`: his unit took his body
 * back, crew/fetch.ts, the put-down, which did not wait for the rung as the hop beside it did); the rung's rewind then
 * gave his body back to physics (`free`), and his unit never noticed: from then on it went about its rounds as if on his
 * tape while his body lay loose where it landed, for good (113 s in the soak, to the session's end). Not the gap's, and
 * on both benches. Plan L8 cured it (crew/fetch.ts `takeBody`: his unit takes his body back only outside a rung; during
 * one it waits in `held`, and the rung's end hands it the body where it was at the press). Asserted: his unit and his
 * body never apart, no state of his begun while the rung played, and at work on his tape 20 s on.
 */
async function thrownThenButton(scene: SceneDesc): Promise<{ mode: string | undefined; state: string; apart: number; states: string[] }> {
  const { w, t } = await wsWorld('gap-ghost', scene);
  startPlay(w);
  t.run(steps(2));
  throwTo(w, (n) => void t.run(n), 'fetch', [1.4, 0, 1.6], 1, 0.5);
  t.run(5); // (in the air)
  w.dispatch({ type: 'press', id: 'button' });
  // (each of his states, starred when it began while the rung played)
  const states: string[] = [];
  for (let i = 0; i < steps(20); i++) for (const e of t.run(1)) if (e.type === 'crew.state' && e.id === 'fetch') states.push(`${e.state}${w.bracketed ? '*' : ''}`);
  const f = w.crew('fetch')!;
  const p = w.motion('fetch')!.pose.p;
  const r = { mode: w.mode('fetch'), state: f.state, apart: Math.hypot(p[0] - f.x, p[2] - f.z), states };
  w.dispose();
  return r;
}

describe('Fetch thrown, and the Button pressed while he is in the air', () => {
  for (const [name, scene] of [['the default bench', FULL_BENCH], ['the workstation\'s bench', WS]] as const) {
    test(`${name}: after the rung his body is his unit's again, and he is back at work`, async () => {
      const r = await thrownThenButton(scene);
      process.stderr.write(`\nthrown, then the Button, ${name}, 20 s later: ${JSON.stringify(r)}\n`);
      expect(r.states.filter((s) => s.endsWith('*')), 'nothing begun while the rung played').toEqual([]);
      expect(r.mode, 'his body his own').toBe('crew');
      expect(r.state).not.toBe('held');
      expect(r.apart, 'his body where his unit says').toBeLessThan(1e-3);
    }, 120_000);
  }
});
