// The heavens by night (Taylor, 2026-12-07: "don't be afraid of making the night sky magnificent"): the stars turn
// with the sky's hour about the pole, westward; the galaxy's core rises out of the far range in the east at two and
// the band crosses the sky south of the zenith then; shooting stars are rare, slow and soft, by the wall's time, and
// never under reduced motion; the northern lights surge slowly, are out for most of the deep hour with quiet spells,
// come with the deep and never in closed weather, and stand still under reduced motion.

import { describe, expect, it } from 'vitest';
import { angleBetween, apply, bandAt, BAND_AT_TWO, CORE_AT_TWO, dirOf, heavensMatrix, LATITUDE, Meteors, POLE, toHeavens, transpose, type MeteorView } from '../../../../src/workshop/view/world/sky/heavens.ts';
import { Aurora, AURORA_LIGHT_RATE, AURORA_LIGHT_TURN, AURORA_MODES, AURORA_RATE, AURORA_REACH, AURORA_Y_RATE, auroraMode, auroraWhere, setAuroraMode } from '../../../../src/workshop/view/world/sky/aurora.ts';
import { DEFAULT_PRESENTATION, WEATHERS, type SkyLight, type V3 } from '../../../../src/workshop/view/world/contract.ts';
import { readFileSync } from 'node:fs';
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

describe('the stars while the hour races', () => {
  // (the development clock at its fastest turns the heavens fifteen degrees a second: their points would blink across
  // the window's bars, so they dim while it races and come back when it rests; the band is left)
  const runAt = (m: SkyModel, from: number, hps: number, seconds: number, dt = 1 / 60): number[] => {
    const ks: number[] = [];
    let h = from;
    for (let t = 0; t < seconds; t += dt) {
      h += hps * dt;
      m.set({ hour: h, weather: 'clear' });
      ks.push(m.step(dt).look.heavK[0]);
    }
    return ks;
  };

  it('dim while it runs an hour a second and come back when it rests; the slower clocks leave them', () => {
    const m = new SkyModel({ hour: 0.5, weather: 'clear' }, { reducedMotion: false });
    const rest = m.step(1 / 60).look.heavK[0];
    expect(rest).toBeGreaterThan(0.9);
    const racing = runAt(m, 0.5, 1, 2);
    expect(racing.at(-1)!).toBeLessThan(rest * 0.3);
    // never a jump: it fades both ways
    for (let i = 1; i < racing.length; i++) expect(Math.abs(racing[i]! - racing[i - 1]!)).toBeLessThan(0.1);
    const after = runAt(m, 2.5, 0, 6);
    expect(after.at(-1)!).toBeGreaterThan(rest * 0.97);
    for (let i = 1; i < after.length; i++) expect(Math.abs(after[i]! - after[i - 1]!)).toBeLessThan(0.05);
    const slow = new SkyModel({ hour: 0.5, weather: 'clear' }, { reducedMotion: false });
    expect(Math.min(...runAt(slow, 0.5, 1 / 20, 10))).toBeGreaterThan(rest * 0.97);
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

  // the times at which a value turns back, a turn counting once it has come back from its extreme by `by`
  const turns = (xs: number[], dt: number, by: number): number[] => {
    const at: number[] = [];
    let dir = 0, hi = xs[0]!, lo = xs[0]!;
    xs.forEach((x, i) => {
      hi = Math.max(hi, x);
      lo = Math.min(lo, x);
      if (dir !== -1 && x < hi - by) {
        if (dir === 1) at.push(i * dt);
        dir = -1;
        lo = hi = x;
      } else if (dir !== 1 && x > lo + by) {
        if (dir === -1) at.push(i * dt);
        dir = 1;
        lo = hi = x;
      }
    });
    return at;
  };

  it('the switch pressed as fast as a hand can never makes them flicker, nor under reduced motion', () => {
    try {
      for (const every of [0.15, 0.4])
        for (const reduced of [false, true])
          for (const dt of [1 / 60, 1 / 30, 0.083])
            for (const seed of [1, 8, 13]) {
              setAuroraMode('night');
              const a = new Aurora(rng(seed));
              for (let t = 0; t < 5; t += dt) a.step(dt, 1, 1, 1, reduced);
              let p = a.step(dt, 1, 1, 1, reduced);
              const ks: number[] = [], ys: number[] = [], arcs: number[] = [];
              let next = 0, i = 0;
              for (let t = 0; t < 60; t += dt) {
                if (t >= next) {
                  i = (i + 1) % AURORA_MODES.length;
                  setAuroraMode(AURORA_MODES[i]!);
                  next += every;
                }
                const n = a.step(dt, 1, 1, 1, reduced);
                expect(Math.abs(n.k - p.k)).toBeLessThanOrEqual(AURORA_RATE * dt + 1e-12);
                expect(Math.abs(n.arc - p.arc)).toBeLessThanOrEqual(AURORA_RATE * dt + 1e-12);
                expect(Math.abs(n.y - p.y)).toBeLessThanOrEqual(AURORA_Y_RATE * dt + 1e-9);
                // under reduced motion the curtains never move: the switch is only a slow fade
                if (reduced) expect(n.y).toBe(p.y);
                ks.push(n.k);
                ys.push(n.y);
                arcs.push(n.arc);
                p = n;
              }
              // nothing turns back faster than once a second (by a hundredth of its range; the curtain by 50 m)
              for (const at of [turns(ks, dt, 0.01), turns(arcs, dt, 0.01), turns(ys, dt, 0.05)])
                for (let j = 1; j < at.length; j++) expect(at[j]! - at[j - 1]!).toBeGreaterThan(1);
            }
    } finally {
      setAuroraMode('night');
    }
  });

  it('whatever moves them (the night, the switch, the weather, the hour), never faster than their limits, at any frame time', () => {
    try {
      for (const dt of [1 / 60, 1 / 30, 0.083, 0.25])
        for (const seed of [1, 2, 3, 8, 13])
          for (const mode of ['night', 'strong'] as const) {
            setAuroraMode(mode);
            const a = new Aurora(rng(seed));
            const r = rng(seed + 100);
            let p = a.step(dt, 1, 1, 1, false);
            for (let t = 0; t < 900; t += dt) {
              // (now and then the hour or the weather jumps)
              const jump = r() < 0.01;
              const n = a.step(dt, jump ? r() : 1, jump ? r() : 1, jump ? r() : 1, false);
              expect(Math.abs(n.k - p.k)).toBeLessThanOrEqual(AURORA_RATE * dt + 1e-12);
              expect(Math.abs(n.arc - p.arc)).toBeLessThanOrEqual(AURORA_RATE * dt + 1e-12);
              expect(Math.abs(n.y - p.y)).toBeLessThanOrEqual(AURORA_Y_RATE * dt + 1e-9);
              p = n;
            }
          }
      expect(AURORA_RATE).toBeLessThanOrEqual(0.1);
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

// The northern lights as the rooms feel them (SkyState.aurora, the coordinator's acceptance line in contract.ts): from
// where they stand, mostly their green, as strong as they are and as open and dark as the sky is, and slower than the
// sky, so a wash on what faces the glass can never flicker where the sky does not.
describe('the northern lights as the rooms feel them', () => {
  const DEG = 180 / Math.PI;
  const angle = (a: V3, b: V3): number => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * DEG;
  const told = (m: SkyModel, dt: number): SkyLight => {
    const a = m.step(dt).state.aurora;
    expect(a).toBeTruthy();
    return a!;
  };
  const sane = (a: SkyLight): void => {
    for (const x of [...a.dir, ...a.colour, a.strength]) expect(Number.isFinite(x)).toBe(true);
    expect(Math.hypot(...a.dir)).toBeCloseTo(1, 9);
    for (const c of a.colour) {
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(1);
    }
    expect(a.strength).toBeGreaterThanOrEqual(0);
    expect(a.strength).toBeLessThanOrEqual(1);
    // mostly their green
    expect(a.colour[1]).toBeGreaterThan(Math.max(a.colour[0], a.colour[2]));
  };

  it('never null (strength 0 when there are none); finite, a unit direction and in range at every hour and weather', () => {
    for (const weather of WEATHERS)
      for (let hour = 0; hour < 24; hour += 0.25) {
        const m = new SkyModel({ hour, weather }, { reducedMotion: false });
        sane(told(m, 0));
        for (let i = 0; i < 20; i++) sane(told(m, 1 / 30));
      }
  });

  it('none by day, at the default dusk in all six weathers, or in rain, storm, fog or snow; under cloud only what its gaps let through', () => {
    for (const weather of WEATHERS) {
      expect(told(new SkyModel({ hour: DEFAULT_PRESENTATION.hour, weather }, { reducedMotion: false }), 0).strength).toBe(0);
      expect(told(new SkyModel({ hour: 13, weather }, { reducedMotion: false }), 0).strength).toBe(0);
    }
    for (const weather of ['rain', 'storm', 'fog', 'snow'] as const) {
      const m = new SkyModel({ hour: 2, weather }, { reducedMotion: false });
      let most = 0;
      for (let i = 0; i < 600; i++) most = Math.max(most, told(m, 1 / 30).strength);
      expect(most).toBe(0);
    }
    try {
      setAuroraMode('strong');
      const clear = told(new SkyModel({ hour: 2, weather: 'clear' }, { reducedMotion: false }), 0).strength;
      const m = new SkyModel({ hour: 2, weather: 'cloudy' }, { reducedMotion: false });
      const r = m.step(0);
      const cloudy = r.state.aurora!.strength;
      expect(clear).toBeGreaterThan(0.9);
      expect(cloudy).toBeLessThan(clear * 0.35);
      // the open sky counted once: the rooms' light is the lights' own, which is already as open as the sky
      const w = r.look.weather;
      const open = (1 - r.look.overcast) * (1 - w.fog) * (1 - w.rain) * (1 - w.snow) * (1 - w.storm);
      expect(open).toBeGreaterThan(0.1);
      expect(cloudy).toBeCloseTo(r.look.aurora.k, 9);
      expect(cloudy).toBeCloseTo(clear * open, 2);
    } finally {
      setAuroraMode('night');
    }
  });

  it('as slow as the sky whatever moves it: the switch every 0.15 s and 0.4 s, the hour and the weather jumping, at any frame time', () => {
    const r = rng(77);
    try {
      for (const dt of [1 / 60, 1 / 30, 0.083, 0.25])
        for (const how of ['L0.15', 'L0.4', 'jumps'] as const)
          for (const reduced of [false, true]) {
            setAuroraMode('strong');
            // (seed 10: a clock whose arc is up, so under reduced motion the arc is there to be left out; with the
            // default seed it stays at 0 and the direction would stand still whether or not it were counted)
            const m = new SkyModel({ hour: 2, weather: 'clear' }, { reducedMotion: reduced, seed: 10 });
            let p = told(m, 0);
            const first = p;
            let next = 0, i = 0, lo = p.strength, hi = p.strength, arcLo = 1, arcHi = 0;
            for (let t = 0; t < 40; t += dt) {
              if (how !== 'jumps' && t >= next) {
                i = (i + 1) % AURORA_MODES.length;
                setAuroraMode(AURORA_MODES[i]!);
                next += how === 'L0.15' ? 0.15 : 0.4;
              }
              if (how === 'jumps' && r() < 0.02) m.set({ hour: r() < 0.5 ? 2 : 24 * r(), weather: WEATHERS[Math.floor(r() * WEATHERS.length)]! });
              const step = m.step(dt);
              const n = step.state.aurora!;
              arcLo = Math.min(arcLo, step.look.aurora.arc);
              arcHi = Math.max(arcHi, step.look.aurora.arc);
              expect(Math.abs(n.strength - p.strength)).toBeLessThanOrEqual(AURORA_LIGHT_RATE * dt + 1e-12);
              expect(angle(n.dir, p.dir)).toBeLessThanOrEqual(AURORA_LIGHT_TURN * dt + 1e-6);
              // under reduced motion it only fades: where they stand does not move
              if (reduced) expect(angle(n.dir, first.dir)).toBeLessThan(1e-6);
              lo = Math.min(lo, n.strength);
              hi = Math.max(hi, n.strength);
              p = n;
            }
            // (and it did move: the limits were tried; and under reduced motion the arc was up and moving, so a
            // direction that counted it would have turned)
            expect(hi - lo).toBeGreaterThan(0.2);
            if (reduced && how !== 'jumps') {
              expect(arcHi).toBeGreaterThan(0.5);
              expect(arcHi - arcLo).toBeGreaterThan(0.2);
            }
          }
      expect(AURORA_LIGHT_RATE).toBeLessThanOrEqual(0.1);
    } finally {
      setAuroraMode('night');
    }
  });

  it('from where the dome draws them: north-north-east when far off, overhead and beyond when strong, the arc drawing it east', () => {
    const src = readFileSync(new URL('../../../../src/workshop/view/world/sky/glsl.ts', import.meta.url), 'utf8');
    expect(src).toContain('const vec2 AUR_NORTH = vec2(0.2924, 0.9563);');
    expect(src).toContain('const vec2 ARC_OUT = vec2(0.9397, 0.3420);');
    expect(src).toContain('uAur.z + 120.0');
    expect(src).toContain('tanE, 400.0,');
    const bearing = (d: [number, number, number]) => ({ az: ((Math.atan2(d[0], d[1]) * DEG) % 360 + 360) % 360, el: Math.asin(d[2]) * DEG });
    const far = bearing(auroraWhere(AURORA_REACH.faint, 0));
    expect(far.az).toBeCloseTo(17, 0);
    expect(far.el).toBeGreaterThan(20);
    expect(far.el).toBeLessThan(45);
    const strong = bearing(auroraWhere(AURORA_REACH.strong, 0));
    expect(strong.el).toBeGreaterThan(60);
    const arc = bearing(auroraWhere(AURORA_REACH.strong, 1));
    expect(arc.az).toBeGreaterThan(30);
    expect(arc.az).toBeLessThan(80);
  });
});
