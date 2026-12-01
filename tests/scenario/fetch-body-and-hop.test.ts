// Plan L8: Fetch always gets back to his tape, and keeps his body (crew/fetch.ts, `takeBody` and `shutInFor`).
// S1: where no way on wheels leads back to his tape (the workstation's bench, the open floor right of the machine), he
// looks at the visitor with his hands up a moment and hops back on his jets. S2: his body and his unit never part: in
// every state of his unit but `held` his body is his own (mode `crew`) and only then, whatever the hand, the Button's
// rungs, UNDO or "Reset the workshop" do while he is thrown, held, lying or getting up. The Lifecycle checks: a rung
// that begins in each of his states after a throw; a rung, an UNDO and a reset while he is in the air; the hop
// interrupted by a grab, a rung and a reset; the hop asked for twice. (Review 7: with `takeBody`'s refusal during a rung
// taken out, the seven tests of the Button after a throw here and in workstation-gap.test.ts fail: it is the one guard.)
import { describe, expect, test } from 'vitest';
import { FULL_BENCH } from './line-helpers.ts';
import { wsWorld } from './workstation-helpers.ts';
import { startPlay } from './fetch-helpers.ts';
import { setDown, throwTo } from './workstation-gap-helpers.ts';
import { withWorkstation } from '../../src/workshop/sim/scenes/bench.ts';
import { FETCH_TUNING } from '../../src/workshop/sim/crew/fetch.ts';
import { lanePath } from '../../src/workshop/sim/path.ts';
import { HZ, steps } from '../../src/workshop/sim/clock.ts';
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Intent, Vec3 } from '../../src/workshop/sim/types.ts';
import type { Tape } from './line-helpers.ts';

const WS = withWorkstation(FULL_BENCH);
const BENCHES = [['the bench as it ships', FULL_BENCH], ['the workstation\'s bench', WS]] as const;
/** Shut in on the workstation's bench: the open floor right of the machine (plan L4's soak and map). */
const POCKET: Vec3 = [3.0, 0, 2.1];

/**
 * The invariant, after a step: his unit is `held` exactly when his body is not his own (`crew`); and his own body is where
 * his unit says he is. Null when it holds, else what broke it.
 */
export function apart(w: World): string | null {
  const f = w.crew('fetch')!;
  const mode = w.mode('fetch');
  if ((f.state === 'held') !== (mode !== 'crew')) return `unit ${f.state}, body ${mode}`;
  const p = w.motion('fetch')!.pose.p;
  const d = Math.hypot(p[0] - f.x, p[2] - f.z);
  return mode === 'crew' && d > 1e-3 ? `unit ${f.state} at (${f.x.toFixed(2)}, ${f.z.toFixed(2)}), body ${d.toFixed(3)} from it` : null;
}

/** On his tape and at work: his body his own, not held or flying, within a hair of his tape. */
function atWork(w: World): boolean {
  const f = w.crew('fetch')!;
  const k = w.scene.crewScale ?? 1;
  const path = lanePath(w.scene.runner.lane.points, FETCH_TUNING.cornerRadius * k);
  const [px, pz] = path.at(path.nearest(f.x, f.z));
  return w.mode('fetch') === 'crew' && !['held', 'jetpack', 'return', 'shrug', 'frozen'].includes(f.state) && Math.hypot(f.x - px, f.z - pz) < 0.05;
}

interface Run {
  w: World;
  t: Tape;
  /** Steps run, the invariant checked after each; the states he entered (starred while a rung played). */
  run(n: number): void;
  broke: string[];
  states: string[];
  /** Run until `pred` (at most `max` steps); true when it held. */
  until(pred: () => boolean, max: number): boolean;
}
async function start(scene: SceneDesc, seed: string): Promise<Run> {
  const { w, t } = await wsWorld(seed, scene);
  startPlay(w);
  const broke: string[] = [];
  const states: string[] = [];
  const run = (n: number): void => {
    for (let i = 0; i < n; i++) {
      for (const e of t.run(1)) if (e.type === 'crew.state' && e.id === 'fetch') states.push(`${e.state}${w.bracketed ? '*' : ''}`);
      const a = apart(w);
      if (a && broke.length < 5) broke.push(`${(w.step / HZ).toFixed(2)} s: ${a}`);
    }
  };
  const until = (pred: () => boolean, max: number): boolean => {
    for (let i = 0; i < max; i++) {
      if (pred()) return true;
      run(1);
    }
    return pred();
  };
  run(steps(2));
  return { w, t, run, broke, states, until };
}

/** The Button's rung, UNDO, or "Reset the workshop". */
const POKES: Record<string, Intent> = { button: { type: 'press', id: 'button' }, undo: { type: 'undo' }, reset: { type: 'reset' } };

describe('S2: thrown at (1.4, 1.6), then the Button, UNDO or a reset 5 steps later (in the air)', () => {
  for (const [name, scene] of BENCHES)
    for (const poke of ['button', 'undo', 'reset'])
      test(`${name}, ${poke}: body and unit together throughout, and back at work on his tape 20 s on`, async () => {
        const r = await start(scene, 'gap-ghost');
        throwTo(r.w, r.run, 'fetch', [1.4, 0, 1.6], 1, 0.5);
        r.run(5);
        expect(r.w.crew('fetch')!.state, 'in the air').toBe('held');
        expect(r.w.mode('fetch')).toBe('free');
        r.w.dispatch(POKES[poke]!);
        r.run(steps(20));
        process.stderr.write(`\nplan L8, thrown then ${poke}, ${name}: ${JSON.stringify({ states: r.states.slice(0, 8), broke: r.broke })}\n`);
        expect(r.broke).toEqual([]);
        // (never up off his back during a rung: he waits for its end in `held`)
        expect(r.states.filter((s) => s.endsWith('*') && s !== 'frozen*'), 'a state he entered while the rung played').toEqual([]);
        expect(atWork(r.w), `at work on his tape: ${r.w.crew('fetch')!.state} ${r.w.mode('fetch')}`).toBe(true);
        r.w.dispose();
      }, 120_000);
});

describe('S2: the Button pressed in each of his states after a throw', () => {
  for (const [name, scene, to] of [...BENCHES.map(([n, s]) => [n, s, [1.4, 0, 1.6]] as const), ['the workstation\'s bench, thrown right of the machine', WS, POCKET] as const])
    test(`${name}: pressed at every 3rd step from the release until he is back at work: body and unit together`, async () => {
      const seen = new Set<string>();
      const broke: string[] = [];
      let notBack = 0;
      for (let at = 1; at < steps(7); at += 3) {
        const r = await start(scene, 'l8-each');
        throwTo(r.w, r.run, 'fetch', to as Vec3, 1, 0.5);
        r.run(at);
        const f = r.w.crew('fetch')!;
        // (at work again: the rest of the sweep is the same as any press on his rounds)
        if (atWork(r.w)) {
          r.w.dispose();
          break;
        }
        seen.add(`${f.state}${f.state === 'held' ? (r.w.mode('fetch') === 'free' && r.w.motion('fetch')!.awake ? ' flying' : ' lying') : ''}`);
        r.w.dispatch(POKES.button!);
        r.run(steps(25));
        broke.push(...r.broke.map((b) => `pressed ${at} steps after: ${b}`));
        if (!atWork(r.w)) notBack++;
        r.w.dispose();
      }
      process.stderr.write(`\nplan L8, the Button in each state after a throw, ${name}: ${JSON.stringify({ seen: [...seen], broke: broke.slice(0, 5), notBack })}\n`);
      expect(broke).toEqual([]);
      expect(notBack).toBe(0);
      expect(seen.has('held flying'), 'pressed while he flew').toBe(true);
      expect(seen.has('return') || seen.has('shrug') || seen.has('jetpack'), 'pressed while he got up, hurried back or hopped').toBe(true);
      if (to === POCKET) expect(seen.has('jetpack'), 'pressed while he hopped back').toBe(true);
    }, 600_000);
});

/** Set down in the pocket right of the machine: shut in, he hops. Runs until he is on his jets; the step he took off. */
async function shutIn(seed: string): Promise<Run & { off: number; set: number }> {
  const r = await start(WS, seed);
  setDown(r.w, r.run, 'fetch', POCKET);
  const set = r.w.step;
  expect(r.until(() => r.w.crew('fetch')!.state === 'jetpack', steps(6)), 'he took off').toBe(true);
  return { ...r, off: r.w.step, set };
}

describe('S1: shut in right of the machine, he hops back on his jets', () => {
  test('the workstation\'s bench, set down at (3.0, 2.1): hands up at the visitor for `shutInFor`, then the hop, and back at work', async () => {
    const r = await start(WS, 'l8-hop');
    setDown(r.w, r.run, 'fetch', POCKET);
    // (the beat: in `return`, not moving, hands up; then the jets)
    let beat = 0;
    let handsUp = 0;
    r.until(() => {
      const f = r.w.crew('fetch')!;
      if (f.state === 'return') {
        beat++;
        if (f.handsUp) handsUp++;
      }
      return f.state === 'jetpack';
    }, steps(6));
    const ignited: string[] = [];
    for (let i = 0; i < steps(6) && !atWork(r.w); i++) for (const e of r.t.run(1)) if (e.type === 'jet.ignited' || e.type === 'jet.cut') ignited.push(e.type);
    process.stderr.write(`\nplan L8, the hop: ${JSON.stringify({ beat: beat / HZ, handsUp: handsUp / HZ, ignited, states: r.states, at: [r.w.crew('fetch')!.x, r.w.crew('fetch')!.z] })}\n`);
    expect(beat / HZ).toBeCloseTo(FETCH_TUNING.shutInFor, 1);
    expect(handsUp).toBeGreaterThan(steps(1));
    expect(ignited).toEqual(['jet.ignited', 'jet.cut']);
    expect(atWork(r.w), 'at work on his tape').toBe(true);
    expect(r.broke).toEqual([]);
    r.w.dispose();
  }, 120_000);

  for (const how of ['grab', 'button', 'reset'] as const)
    for (const when of ['in the beat', 'in the hop'] as const)
      test(`interrupted ${when} by ${how === 'grab' ? 'a grab (set down on the open bench left of the machine)' : how === 'button' ? 'the Button' : '"Reset the workshop"'}: back at work`, async () => {
        const r = await start(WS, `l8-${how}`);
        setDown(r.w, r.run, 'fetch', POCKET);
        if (when === 'in the beat') r.until(() => r.w.crew('fetch')!.state === 'return', steps(3));
        else r.until(() => r.w.crew('fetch')!.state === 'jetpack', steps(6));
        r.run(when === 'in the beat' ? steps(0.5) : steps(0.4));
        const was = r.w.crew('fetch')!.state;
        if (how === 'grab') setDown(r.w, r.run, 'fetch', [-3.0, 0, 2.4]);
        else r.w.dispatch(POKES[how]!);
        const back = r.until(() => atWork(r.w), steps(30));
        process.stderr.write(`\nplan L8, ${how} ${when} (${was}): ${JSON.stringify({ states: r.states, broke: r.broke })}\n`);
        expect(was).toBe(when === 'in the beat' ? 'return' : 'jetpack');
        expect(back, 'back at work').toBe(true);
        expect(r.broke).toEqual([]);
        r.w.dispose();
      }, 120_000);

  test('asked for twice: set down in the pocket again while he hops, and once more in the beat: he hops again and gets back', async () => {
    const r = await shutIn('l8-twice');
    r.run(steps(0.3));
    setDown(r.w, r.run, 'fetch', POCKET);
    expect(r.until(() => r.w.crew('fetch')!.state === 'return', steps(3))).toBe(true);
    r.run(steps(0.5));
    setDown(r.w, r.run, 'fetch', POCKET);
    expect(r.until(() => atWork(r.w), steps(20)), 'back at work').toBe(true);
    const hops = r.states.filter((s) => s === 'jetpack').length;
    process.stderr.write(`\nplan L8, asked for twice: ${JSON.stringify({ states: r.states, broke: r.broke })}\n`);
    // (the first hop, taken from him by the hand; the beat, taken from him; the second hop, all the way)
    expect(hops).toBe(2);
    expect(r.broke).toEqual([]);
    r.w.dispose();
  }, 120_000);

  for (const [name, scene] of BENCHES)
    test(`${name}, set down left of the belt where a way on wheels exists: he rolls back, no hop`, async () => {
      const r = await start(scene, 'l8-hop');
      setDown(r.w, r.run, 'fetch', [-3.0, 0, 2.4]);
      expect(r.until(() => atWork(r.w), steps(10))).toBe(true);
      expect(r.states).toContain('return');
      expect(r.states).not.toContain('jetpack');
      r.w.dispose();
    }, 120_000);
});
