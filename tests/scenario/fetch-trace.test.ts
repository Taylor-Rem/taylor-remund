// Plan L8, acceptance item 4: "nothing he decides and no duration changes where a way on wheels exists". A recorder, not
// a check: TRACE_OUT=<file> writes, for each script below, Fetch's whole view (`World.crew('fetch')`), his body's mode and
// pose, and a digest of every part's pose, step by step; run it on the code before and after a change and compare the two
// files (`diff`, or the first differing line). Skipped without TRACE_OUT.
//   TRACE_OUT=/path/before.txt VITEST_MAX_WORKERS=8 npx vitest run tests/scenario/fetch-trace.test.ts
// The scripts: attract mode and plain play (no hand) on two seeds, the review's one move (the pad's spare off once at
// 11 s) on two seeds, each 120 s, on the bench as it ships and on the workstation's; and Fetch set down or thrown where a
// way back on wheels exists, 30 s each.
import { appendFileSync, writeFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { FULL_BENCH } from './line-helpers.ts';
import { wsWorld } from './workstation-helpers.ts';
import { startPlay } from './fetch-helpers.ts';
import { setDown, throwTo } from './workstation-gap-helpers.ts';
import { withWorkstation } from '../../src/workshop/sim/scenes/bench.ts';
import { steps } from '../../src/workshop/sim/clock.ts';
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Vec3 } from '../../src/workshop/sim/types.ts';

const OUT = process.env.TRACE_OUT;
const WS = withWorkstation(FULL_BENCH);

/** FNV-1a over a string: a digest of every part's pose this step. */
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16);
}
function line(w: World): string {
  const m = w.motion('fetch')!;
  const all = [...w.parts()].map((p) => `${p.id}:${w.mode(p.id)}:${w.motion(p.id)!.pose.p.join(',')}:${w.motion(p.id)!.pose.q.join(',')}`).join('|');
  return `${w.step} ${JSON.stringify(w.crew('fetch'))} ${m.mode} ${m.pose.p.join(',')} ${fnv(all)}`;
}

type Script = (w: World, run: (n: number) => void) => void;
const scripts: [string, SceneDesc, string, boolean, number, Script][] = [];
for (const [bench, scene] of [['default', FULL_BENCH], ['ws', WS]] as const) {
  for (const seed of ['l8-trace-a', 'l8-trace-b']) {
    scripts.push([`${bench} attract ${seed}`, scene, seed, false, 120, () => {}]);
    scripts.push([`${bench} play ${seed}`, scene, seed, true, 120, () => {}]);
  }
  for (const seed of ['rv-stack', 'l8-trace-b'])
    scripts.push([`${bench} one move ${seed}`, scene, seed, true, 120, (w, run) => {
      run(steps(11));
      const pad = scene.runner.rounds!.pad!;
      for (const p of w.parts()) {
        const m = w.motion(p.id)!;
        if (p.kind !== 'crate' || m.mode !== 'free' || Math.hypot(m.pose.p[0] - pad[0], m.pose.p[2] - pad[1]) > 0.6) continue;
        setDown(w, run, p.id, [5.2, 0, 2.0]);
        break;
      }
    }]);
}
// set down or thrown where a way on wheels exists (the default bench right of the belt; the workstation's bench left of it)
const away: [string, SceneDesc, Vec3, boolean][] = [
  ['default set down (3.0, 2.1)', FULL_BENCH, [3.0, 0, 2.1], false],
  ['default thrown (1.4, 1.6)', FULL_BENCH, [1.4, 0, 1.6], true],
  ['default set down (-3.0, 2.4)', FULL_BENCH, [-3.0, 0, 2.4], false],
  ['ws set down (-3.0, 2.4)', WS, [-3.0, 0, 2.4], false],
  ['ws thrown (1.4, 1.6)', WS, [1.4, 0, 1.6], true],
  ['ws set down (0.6, 3.0)', WS, [0.6, 0, 3.0], false],
  ['default set down (-1.2, 3.2)', FULL_BENCH, [-1.2, 0, 3.2], false],
  ['ws set down (-1.2, 3.2)', WS, [-1.2, 0, 3.2], false],
  ['default set down (2.4, 3.2)', FULL_BENCH, [2.4, 0, 3.2], false],
  ['ws set down (-3.3, 0.9)', WS, [-3.3, 0, 0.9], false],
];
for (const [name, scene, at, thrown] of away)
  scripts.push([name, scene, 'l8-trace-away', true, 30, (w, run) => {
    run(steps(2));
    if (thrown) throwTo(w, run, 'fetch', at, 1, 0.5);
    else setDown(w, run, 'fetch', at);
  }]);

describe('plan L8: Fetch traced step by step (a recorder: TRACE_OUT)', () => {
  test.runIf(!!OUT)('every script, written to TRACE_OUT', async () => {
    writeFileSync(OUT!, '');
    for (const [name, scene, seed, play, seconds, script] of scripts) {
      const { w, t } = await wsWorld(seed, scene);
      if (play) startPlay(w);
      const end = w.step + steps(seconds);
      const lines: string[] = [`# ${name}`];
      const run = (n: number): void => {
        for (let i = 0; i < n && w.step < end; i++) {
          t.run(1);
          lines.push(line(w));
        }
      };
      script(w, run);
      while (w.step < end) run(1);
      appendFileSync(OUT!, `${lines.join('\n')}\n`);
      w.dispose();
    }
    expect(scripts.length).toBe(22);
  }, 1_800_000);
});
