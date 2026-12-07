import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { VIEWS } from '../../../../src/workshop/view/world/contract.ts';
import { releaseOnLeave } from '../../../../src/dev-pages/world/leave-bench.ts';

describe('leaving the bench\'s view', () => {
  it('cancels the bench\'s held gestures exactly when the page leaves the bench for another view', () => {
    for (const from of VIEWS) {
      for (const to of VIEWS) {
        const calls: number[] = [];
        const did = releaseOnLeave(from, to, { cancelAll: (t) => calls.push(t) }, 42);
        const want = from === 'bench' && to !== 'bench';
        expect(did, `${from} -> ${to}`).toBe(want);
        expect(calls, `${from} -> ${to}`).toEqual(want ? [42] : []);
      }
    }
  });

  it('is called by the page\'s go, before any travel, cut or dissolve, with the bench\'s own gestures', () => {
    const src = readFileSync(new URL('../../../../src/dev-pages/world/main.ts', import.meta.url), 'utf8');
    const go = src.slice(src.indexOf('function go('), src.indexOf('// ---- input'));
    const release = go.indexOf('releaseOnLeave(');
    expect(release).toBeGreaterThan(0);
    expect(go.slice(release, release + 80)).toMatch(/\bws!?\.gestures\b/);
    for (const how of ["how === 'travel'", "how === 'dissolve'", 'arrive(to)']) expect(go.indexOf(how), how).toBeGreaterThan(release);
  });
});
