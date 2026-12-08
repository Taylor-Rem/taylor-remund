// The heavens by night (Taylor, 2026-12-07: "don't be afraid of making the night sky magnificent"): the stars turn
// with the sky's hour about the pole, westward; the galaxy's core rises out of the far range in the east at two and
// the band crosses the sky south of the zenith then; shooting stars are rare, slow and soft, by the wall's time, and
// never under reduced motion; the northern lights surge slowly, are out for most of the deep hour with quiet spells,
// come with the deep and never in closed weather, and stand still under reduced motion.

import { describe, expect, it } from 'vitest';
import { angleBetween, apply, bandAt, BAND_AT_TWO, CORE_AT_TWO, dirOf, heavensMatrix, LATITUDE, Meteors, POLE, toHeavens, transpose, type MeteorView } from '../../../../src/workshop/view/world/sky/heavens.ts';
import { Aurora, AURORA_REACH, auroraMode, setAuroraMode } from '../../../../src/workshop/view/world/sky/aurora.ts';
import { LATITUDE as SUN_LATITUDE, SkyModel, defaultSkyline, heavensShown } from '../../../../src/workshop/view/world/sky/state.ts';
import { rng } from '../../../../src/workshop/view/world/sky/land/noise.ts';

describe('the heavens turn with the hour', () => {
  it('about the pole, at the canyon latitude the sun keeps', () => {
    expect(LATITUDE).toBe(SUN_LATITUDE);
    for (const h of [0, 2, 5.5, 13, 23]) {
      const p = apply(toHeavens(h), POLE);
      for (let i = 0; i < 3; i++) expect(p[i]).toBeCloseTo(POLE[i]!, 9);
    }
  });

  it('westward: a star in the east climbs as the hour goes on, one in the west sinks', () => {
    for (const [az, rises] of [[90, true], [270, false]] as const) {
      const star = apply(toHeavens(1), dirOf(az, 5));
      const later = apply(transpose(toHeavens(1.5)), star);
      expect(later[2] > Math.sin((5 * Math.PI) / 180)).toBe(rises);
    }
  });

  it('the galaxy frame is a rotation at every hour', () => {
    for (let h = 0; h < 24; h += 1.7) {
      const M = heavensMatrix(h);
      const rows = [M.slice(0, 3), M.slice(3, 6), M.slice(6, 9)];
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          const d = rows[i]![0]! * rows[j]![0]! + rows[i]![1]! * rows[j]![1]! + rows[i]![2]! * rows[j]![2]!;
          expect(d).toBeCloseTo(i === j ? 1 : 0, 9);
        }
    }
  });

  it('at two the core rises out of the far range in the east and the band arches across the southern sky', () => {
    const core = bandAt(2, 0, 0);
    expect(core.az).toBeCloseTo(CORE_AT_TWO.az, 6);
    expect(core.el).toBeCloseTo(CORE_AT_TWO.el, 6);
    // above the far range there, which is low
    expect(core.el).toBeGreaterThan(defaultSkyline(core.az) + 4);
    // it crosses the south where the loft's skylight looks from the loft's view (about 185 to 210 degrees, 21 to 46 up)
    let seen = 0;
    for (let l = -180; l < 180; l += 0.25) {
      const p = bandAt(2, l, 0);
      if (p.az > 185 && p.az < 210 && p.el > 21 && p.el < 46) seen++;
    }
    expect(seen).toBeGreaterThan(20);
    // the band's line is a great circle through both
    const over = dirOf(BAND_AT_TWO.az, BAND_AT_TWO.el), c = dirOf(CORE_AT_TWO.az, CORE_AT_TWO.el);
    expect(angleBetween(over, c)).toBeGreaterThan(30);
  });

  it('at eleven the core is not yet up, and by two it has risen', () => {
    expect(bandAt(23, 0, 0).el).toBeLessThan(0);
    expect(bandAt(2, 0, 0).el).toBeGreaterThan(bandAt(1, 0, 0).el);
  });

  it('shows less of itself with the moon up, all of it once the moon is down, and more again as the deep comes in', () => {
    const moonUp = heavensShown(1, 0, 1), moonless = heavensShown(1, 0, 0), deep = heavensShown(1, 1, 0);
    expect(deep).toEqual([1, 1, 1, 1]);
    for (let i = 1; i < 4; i++) {
      expect(moonless[i]).toBeGreaterThan(moonUp[i]!);
      expect(deep[i]).toBeGreaterThan(moonless[i]!);
    }
    // the fainter, the more the moon takes: the band is a hint under it
    expect(moonUp[3]).toBeLessThan(moonUp[2]!);
    expect(moonUp[3]).toBeLessThan(0.2);
    expect(heavensShown(0, 1, 0)).toEqual([0, 0, 0, 0]);
  });
});

describe('shooting stars', () => {
  const run = (dtOf: () => number, seconds: number, seen: number, reduced = false, seed = 5) => {
    const m = new Meteors(rng(seed));
    const shown: Array<{ from: MeteorView['from']; peak: number; start: number; end: number; fastest: number }> = [];
    let cur: (typeof shown)[number] | null = null, prev = 0;
    for (let t = 0; t < seconds; ) {
      const dt = dtOf();
      t += dt;
      const v = m.step(dt, seen, reduced);
      for (const x of [...v.from, ...v.along, v.head, v.trail, v.light]) expect(Number.isFinite(x)).toBe(true);
      if (v.light > 0) {
        if (!cur || cur.from !== v.from) {
          cur = { from: v.from, peak: 0, start: t - dt, end: t, fastest: 0 };
          shown.push(cur);
          prev = 0;
        }
        cur.peak = Math.max(cur.peak, v.light);
        cur.end = t;
        cur.fastest = Math.max(cur.fastest, (v.light - prev) / dt);
        prev = v.light;
      } else cur = null;
    }
    return shown;
  };

  it('one every minute or two, each slow and soft: most of a second or more, rising over a fifth of a second', () => {
    const shown = run(() => 1 / 60, 7200, 1);
    expect(shown.length).toBeGreaterThan(7200 / 130);
    expect(shown.length).toBeLessThan(7200 / 45);
    for (const s of shown) {
      expect(s.end - s.start).toBeGreaterThan(0.5);
      expect(s.peak).toBeLessThanOrEqual(1);
      // never a flash: its light climbs to its peak over no less than about a fifth of a second
      expect(s.fastest).toBeLessThan(s.peak / 0.13);
    }
  });

  it('by the wall clock: the same ones at any frame time', () => {
    const a = run(() => 1 / 60, 1800, 1).map((s) => s.from);
    let k = 3;
    const b = run(() => ((k = (k * 16807) % 2147483647), 0.004 + (k / 2147483647) * 0.296), 1800, 1).map((s) => s.from);
    expect(b).toEqual(a);
  });

  it('none under reduced motion, none while the stars are not out', () => {
    expect(run(() => 1 / 30, 1800, 1, true)).toHaveLength(0);
    expect(run(() => 1 / 30, 1800, 0.1)).toHaveLength(0);
  });
});

describe('the northern lights', () => {
  const run = (seconds: number, deep: number, dark: number, open: number, reduced = false, dt = 1 / 30) => {
    const a = new Aurora(rng(8));
    const ks: number[] = [], ys: number[] = [], arcs: number[] = [];
    for (let t = 0; t < seconds; t += dt) {
      const n = a.step(dt, deep, dark, open, reduced);
      for (const x of [n.k, n.t, n.y, n.arc]) expect(Number.isFinite(x)).toBe(true);
      expect(n.arc).toBeGreaterThanOrEqual(0);
      expect(n.arc).toBeLessThanOrEqual(1);
      arcs.push(n.arc);
      expect(n.k).toBeGreaterThanOrEqual(0);
      expect(n.k).toBeLessThanOrEqual(1);
      expect(n.y).toBeGreaterThanOrEqual(AURORA_REACH.strong - 1e-9);
      expect(n.y).toBeLessThanOrEqual(AURORA_REACH.faint + 1e-9);
      ks.push(n.k);
      ys.push(n.y);
    }
    return { ks, ys, arcs };
  };

  it('out for most of the deep hour, with quiet spells, surging slowly', () => {
    const { ks } = run(3600, 1, 1, 1);
    const out = ks.filter((k) => k > 0.3).length / ks.length;
    expect(out).toBeGreaterThan(0.5);
    expect(out).toBeLessThan(0.97);
    // a quiet spell of twenty seconds or more
    let run0 = 0, longest = 0;
    for (const k of ks) {
      run0 = k < 0.15 ? run0 + 1 : 0;
      longest = Math.max(longest, run0);
    }
    expect(longest / 30).toBeGreaterThan(20);
    // slow: never more than a tenth of its range in a second
    for (let i = 30; i < ks.length; i += 30) expect(Math.abs(ks[i]! - ks[i - 30]!)).toBeLessThan(0.1);
  });

  it('strong, an arc in the east now and then: it comes and goes slowly, with spells without it', () => {
    try {
      setAuroraMode('strong');
      const { arcs } = run(1800, 1, 1, 1);
      const up = arcs.filter((x) => x > 0.3).length / arcs.length;
      expect(up).toBeGreaterThan(0.2);
      expect(up).toBeLessThan(0.9);
      expect(Math.max(...arcs)).toBeGreaterThan(0.8);
      expect(Math.min(...arcs.slice(300))).toBeLessThan(0.05);
      for (let i = 30; i < arcs.length; i += 30) expect(Math.abs(arcs[i]! - arcs[i - 30]!)).toBeLessThan(0.1);
      // and none while they are weak
      setAuroraMode('night');
      expect(Math.max(...run(600, 0, 1, 1).arcs)).toBe(0);
    } finally {
      setAuroraMode('night');
    }
  });

  it('a hint before the deep, none in closed weather, none when switched off; strong when asked', () => {
    expect(Math.max(...run(600, 0, 1, 1).ks)).toBeLessThan(0.15);
    expect(Math.max(...run(600, 1, 1, 0).ks)).toBe(0);
    try {
      setAuroraMode('off');
      expect(Math.max(...run(60, 1, 1, 1).ks)).toBe(0);
      setAuroraMode('strong');
      expect(run(60, 0, 1, 1).ks.at(-1)).toBeCloseTo(1, 6);
      // strong, the nearer curtain has come over the zenith
      expect(run(60, 0, 1, 1).ys.at(-1)).toBeLessThan(0);
      setAuroraMode('nonsense' as never);
      expect(auroraMode()).toBe('strong');
    } finally {
      setAuroraMode('night');
    }
  });

  it('still under reduced motion: its clock stopped, its strength steady', () => {
    const a = new Aurora(rng(8));
    const first = a.step(1 / 30, 1, 1, 1, true);
    for (let i = 0; i < 900; i++) {
      const n = a.step(1 / 30, 1, 1, 1, true);
      expect(n.t).toBe(first.t);
      expect(n.k).toBeCloseTo(first.k, 9);
    }
    expect(first.k).toBeGreaterThan(0.3);
  });

  it('given in the look by the sky: none under cloud, in rain or in a storm', () => {
    for (const weather of ['rain', 'storm', 'snow', 'fog'] as const) {
      const m = new SkyModel({ hour: 2, weather }, { reducedMotion: false });
      let most = 0;
      for (let i = 0; i < 300; i++) most = Math.max(most, m.step(1 / 30).look.aurora.k);
      expect(most).toBeLessThan(0.01);
    }
    const clear = new SkyModel({ hour: 2, weather: 'clear' }, { reducedMotion: true });
    expect(clear.step(1 / 30).look.aurora.k).toBeGreaterThan(0.3);
    expect(clear.step(1 / 30).look.meteor.light).toBe(0);
  });
});
