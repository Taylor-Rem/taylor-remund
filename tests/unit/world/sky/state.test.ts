// The sky's state is true to what is drawn (plan WD2, acceptance 5): the sun's direction by hour, `dark` rising
// through dusk and in a storm at noon, everything eased, no flash under reduced motion.

import { describe, expect, it } from 'vitest';
import { WEATHERS, type SkyState } from '../../../../src/workshop/view/world/contract.ts';
import { CALM, deepAt, Gusts, SkyModel, coloursAt, compose, defaultSkyline, moonAt, sunAt, WEATHER_TARGETS } from '../../../../src/workshop/view/world/sky/state.ts';
import { rng } from '../../../../src/workshop/view/world/sky/land/noise.ts';
import { DEFAULT_PRESENTATION } from '../../../../src/workshop/view/world/contract.ts';
import { brighteningCurve, SEEN } from '../../../../src/workshop/view/world/sky/lightning.ts';
import { bearingOf } from '../../../../src/workshop/view/world/sky/space.ts';

const at = (hour: number, weather: (typeof WEATHERS)[number] = 'clear'): SkyState => {
  const m = new SkyModel({ hour, weather }, { reducedMotion: false });
  return m.step(0).state;
};
const run = (m: SkyModel, seconds: number, dt = 1 / 60): SkyState => {
  let s = m.step(0).state;
  for (let t = 0; t < seconds; t += dt) s = m.step(dt).state;
  return s;
};

describe('the sun by hour', () => {
  it('rises in the east-north-east before five, stands south at noon, sets west-north-west after seven', () => {
    const rise = sunAt(4.95), noon = sunAt(12), set = sunAt(19.05);
    expect(Math.abs(rise.el)).toBeLessThan(0.6);
    expect(rise.az).toBeGreaterThan(55);
    expect(rise.az).toBeLessThan(80);
    expect(noon.az).toBeCloseTo(180, 0);
    expect(noon.el).toBeGreaterThan(55);
    expect(noon.el).toBeLessThan(62);
    expect(Math.abs(set.el)).toBeLessThan(0.6);
    expect(set.az).toBeGreaterThan(280);
    expect(set.az).toBeLessThan(305);
  });

  it('climbs every hour of the morning and sinks every hour of the afternoon', () => {
    for (let h = 5; h < 12; h += 0.5) expect(sunAt(h + 0.5).el).toBeGreaterThan(sunAt(h).el);
    for (let h = 12; h < 19.5; h += 0.5) expect(sunAt(h + 0.5).el).toBeLessThan(sunAt(h).el);
  });

  it('gives the house the same direction it draws, in house space, and no sunlight at night', () => {
    for (const h of [7, 9, 12, 15]) {
      const s = at(h);
      const b = bearingOf(s.sun.dir);
      expect(b.az).toBeCloseTo(sunAt(h).az, 1);
      expect(b.el).toBeCloseTo(sunAt(h).el, 1);
      expect(Math.hypot(...s.sun.dir)).toBeCloseTo(1, 5);
    }
    for (const h of [21, 23, 0, 3]) expect(at(h).sun.strength).toBe(0);
  });

  it('at the default hour the sun is behind our own wall while its light is still on the upper mountains', () => {
    const s = compose(18.25, WEATHER_TARGETS.clear, 0, 0, CALM, defaultSkyline);
    expect(sunAt(18.25).el).toBeGreaterThan(5);
    expect(sunAt(18.25).el).toBeLessThan(defaultSkyline(sunAt(18.25).az));
    expect(s.state.sun.strength).toBe(0);
    expect(s.look.sunK).toBeGreaterThan(0.9);
    // the edge of the light stands well up the walls, and climbs as the sun sinks
    expect(s.look.litLine).toBeGreaterThan(2400);
    expect(compose(18.75, WEATHER_TARGETS.clear, 0, 0, CALM, defaultSkyline).look.litLine).toBeGreaterThan(s.look.litLine);
  });

  it('puts the moon over the lake in the first hours of the night', () => {
    const m = moonAt(21);
    expect(m.el).toBeGreaterThan(5);
    expect(m.az).toBeGreaterThan(80);
    expect(m.az).toBeLessThan(130);
    expect(at(23).moon.strength).toBeGreaterThan(0);
    expect(at(12).moon.strength).toBe(0);
  });
});

describe('dark', () => {
  it('rises through dusk, never falling, and is full at night', () => {
    let last = -1;
    for (let h = 17; h <= 21; h += 0.25) {
      const d = at(h).dark;
      expect(d).toBeGreaterThanOrEqual(last - 1e-9);
      last = d;
    }
    expect(at(13).dark).toBeLessThan(0.05);
    expect(at(18.25).dark).toBeGreaterThan(0.1);
    expect(at(18.25).dark).toBeLessThan(0.5);
    expect(at(22).dark).toBeGreaterThan(0.95);
  });

  it('comes on at noon in a storm, enough for lamps, and a little under cloud and rain', () => {
    expect(at(12, 'storm').dark).toBeGreaterThan(0.5);
    expect(at(12, 'rain').dark).toBeGreaterThan(at(12, 'clear').dark);
    expect(at(12, 'cloudy').dark).toBeGreaterThan(at(12, 'clear').dark);
  });

  it('is never more than one at night in any weather, and the ambient light never goes to nothing', () => {
    for (const w of WEATHERS) {
      const s = at(23, w);
      expect(s.dark).toBeLessThanOrEqual(1);
      expect(s.ambient.strength).toBeGreaterThan(0.03);
    }
  });
});

describe('easing', () => {
  it('follows the hour within a few frames, the short way round midnight', () => {
    const m = new SkyModel({ hour: 23.5, weather: 'clear' }, { reducedMotion: false });
    m.set({ hour: 0.5, weather: 'clear' });
    const a = m.step(1 / 60).state.hour;
    // it moved toward half past midnight by way of midnight, not back through the day
    expect(a > 23.5 || a < 0.5).toBe(true);
    const s = run(m, 0.6);
    expect(s.hour).toBeCloseTo(0.5, 2);
  });

  it('brings weather in over seconds, never at once', () => {
    const m = new SkyModel({ hour: 12, weather: 'clear' }, { reducedMotion: false });
    m.step(0);
    m.set({ hour: 12, weather: 'storm' });
    const one = m.step(1 / 60).state;
    expect(one.rain).toBeLessThan(0.02);
    const two = run(m, 2);
    expect(two.rain).toBeGreaterThan(0.1);
    expect(two.rain).toBeLessThan(0.6);
    const ten = run(m, 20);
    expect(ten.rain).toBeGreaterThan(0.95);
  });

  it('keeps the glass wet after the rain stops, and wets it more slowly than the rain comes', () => {
    const m = new SkyModel({ hour: 12, weather: 'clear' }, { reducedMotion: false });
    m.step(0);
    m.set({ hour: 12, weather: 'rain' });
    const s = run(m, 8);
    expect(s.wet).toBeLessThan(s.rain);
    run(m, 60);
    m.set({ hour: 12, weather: 'clear' });
    const after = run(m, 15);
    expect(after.rain).toBeLessThan(0.1);
    expect(after.wet).toBeGreaterThan(0.3);
  });

  it('every number moves continuously while the slider is dragged through the day', () => {
    const m = new SkyModel({ hour: 0, weather: 'clear' }, { reducedMotion: false });
    let prev = m.step(0).state;
    for (let f = 1; f <= 600; f++) {
      m.set({ hour: (f / 600) * 24, weather: 'clear' });
      const s = m.step(1 / 60).state;
      expect(Math.abs(s.dark - prev.dark)).toBeLessThan(0.1);
      expect(Math.abs(s.ambient.strength - prev.ambient.strength)).toBeLessThan(0.1);
      prev = s;
    }
  });

  it('has colours at every hour with no jump across noon or midnight', () => {
    for (const h of [11.99, 23.99]) {
      const a = coloursAt(h), b = coloursAt((h + 0.02) % 24);
      for (let i = 0; i < 3; i++) expect(Math.abs(a.zenith[i]! - b.zenith[i]!)).toBeLessThan(0.02);
    }
  });
});

describe('lightning', () => {
  it('each brightening is a rise one can follow, a beat or two and a fall, never a strobe', () => {
    for (const [double, soft] of [[false, false], [true, false], [false, true]] as const) {
      let peaks = 0;
      let prev = 0, rising = true;
      for (let t = 0; t <= 1.6; t += 1 / 120) {
        const v = brighteningCurve(t, double, soft);
        if (rising && v < prev - 1e-4) {
          peaks++;
          rising = false;
        } else if (!rising && v > prev + 1e-4) rising = true;
        // from nothing to its peak takes more than a tenth of a second
        if (t < 0.08) expect(v).toBeLessThan(0.8);
        prev = v;
      }
      expect(peaks).toBeGreaterThanOrEqual(1);
      expect(peaks).toBeLessThanOrEqual(double ? 2 : 1);
      expect(brighteningCurve(1.6, double, soft)).toBe(0);
    }
  });

  /** Ten minutes of a storm at 60 frames a second. */
  const run = (weather: 'storm' | 'rain' | 'clear' | 'snow' | 'cloudy', reducedMotion: boolean, seconds = 600) => {
    const m = new SkyModel({ hour: 23, weather }, { reducedMotion, seed: 3 });
    const frames: SkyState[] = [];
    for (let f = 0; f < 60 * seconds; f++) frames.push(m.step(1 / 60).state);
    const strikes = new Map<number, NonNullable<SkyState['strike']>>();
    for (const s of frames) if (s.strike && !strikes.has(s.strike.seq)) strikes.set(s.strike.seq, s.strike);
    return { frames, strikes: [...strikes.values()], looks: m };
  };

  it('in a storm strikes come every few seconds, in clusters and lulls, small and big, and every one is given', () => {
    const { strikes } = run('storm', false);
    // seq rises by one with every strike, so the thunder rolls once for each
    strikes.forEach((s, i) => expect(s.seq).toBe(strikes[0]!.seq + i));
    const mean = 600 / strikes.length;
    expect(mean).toBeGreaterThan(2);
    expect(mean).toBeLessThan(6);
    const powers = strikes.map((s) => s.power);
    expect(powers.filter((p) => p < 0.2).length).toBeGreaterThan(strikes.length * 0.3);
    expect(powers.filter((p) => p > 0.7).length).toBeGreaterThan(5);
    for (const s of strikes) {
      expect(s.toward[1]).toBe(0);
      expect(Math.hypot(...s.toward)).toBeCloseTo(1, 5);
      expect(s.distance).toBeGreaterThan(1000);
      expect(s.age).toBeGreaterThanOrEqual(0);
    }
    // most of the bigger ones fall where the house's large glass looks (east and south-east)
    const big = strikes.filter((s) => s.power >= 0.3);
    const seen = big.filter((s) => {
      const az = ((Math.atan2(s.toward[0], -s.toward[2]) * 180) / Math.PI + 360) % 360;
      return az >= SEEN.from && az <= SEEN.to;
    });
    expect(seen.length / big.length).toBeGreaterThan(0.5);
  });

  it('never more than three rises of light in any one second, and a bolt is drawn every half minute or so', () => {
    const { frames } = run('storm', false);
    const riseAt: number[] = [];
    let rising = false;
    for (let i = 1; i < frames.length; i++) {
      const d = frames[i]!.flash - frames[i - 1]!.flash;
      if (d > 1e-4 && !rising) {
        rising = true;
        riseAt.push(i / 60);
      } else if (d < -1e-4) rising = false;
    }
    for (let i = 0; i + 3 < riseAt.length; i++) expect(riseAt[i + 3]! - riseAt[i]!).toBeGreaterThanOrEqual(1);
    expect(Math.max(...frames.map((s) => s.flash))).toBeGreaterThan(0.5);
  });

  it('every strike has a frame of its own and every field in range, over a seeded hour of storm at uneven frame times', () => {
    for (const reducedMotion of [false, true]) {
      const m = new SkyModel({ hour: 23, weather: 'storm' }, { reducedMotion, seed: 11 });
      let prevSeq = 0, prevAge = -1, n = 0;
      let k = 7;
      for (let t = 0; t < 3600; ) {
        // frame times from 4 ms to half a second, seeded
        k = (k * 16807) % 2147483647;
        const dt = 0.004 + (k / 2147483647) * 0.496;
        t += dt;
        const s = m.step(dt).state;
        expect(s.strike).not.toBeUndefined();
        if (!s.strike) continue;
        const st = s.strike;
        expect(st.seq - prevSeq).toBeLessThanOrEqual(1);
        expect(st.seq).toBeGreaterThanOrEqual(prevSeq);
        if (st.seq === prevSeq) expect(st.age).toBeGreaterThan(prevAge);
        else n++;
        prevSeq = st.seq;
        prevAge = st.age;
        expect(Number.isFinite(st.power) && st.power >= 0 && st.power <= 1).toBe(true);
        expect(Number.isFinite(st.distance) && st.distance >= 300).toBe(true);
        expect(Number.isFinite(st.age) && st.age >= 0).toBe(true);
        expect(st.toward[1]).toBe(0);
        expect(Math.hypot(...st.toward)).toBeCloseTo(1, 6);
        expect(Number.isFinite(s.flash) && s.flash >= 0 && s.flash <= 1).toBe(true);
      }
      expect(n).toBeGreaterThan(400);
    }
    // none lately is null, not absent, in every other weather
    for (const w of ['clear', 'cloudy', 'rain', 'snow', 'fog'] as const) {
      if (!(w in WEATHER_TARGETS)) continue;
      expect(new SkyModel({ hour: 12, weather: w }, { reducedMotion: false }).step(1 / 60).state.strike).toBeNull();
    }
  });

  it('under reduced motion there is no light, but the strikes are still given for the thunder', () => {
    const { frames, strikes } = run('storm', true, 120);
    expect(Math.max(...frames.map((s) => s.flash))).toBe(0);
    expect(strikes.length).toBeGreaterThan(15);
  });

  it('in rain at most an occasional far one; none in other weather', () => {
    const rain = run('rain', false).strikes;
    expect(rain.length).toBeLessThanOrEqual(20);
    for (const s of rain) expect(s.distance).toBeGreaterThan(10000);
    for (const w of ['clear', 'cloudy', 'snow'] as const) {
      const { frames, strikes } = run(w, false, 120);
      expect(strikes.length).toBe(0);
      expect(Math.max(...frames.map((s) => s.flash))).toBe(0);
    }
  });
});

// Taylor, 2026-12-07: at the deepest hour the outside goes nearly black; the rest of the night keeps its lift, and the
// house's own light (`dark`) is not touched by it.
describe('the deep of the night', () => {
  it('comes in after midnight, is whole at two and gone by half past three; the evening and the default dusk keep their lift', () => {
    expect(deepAt(2)).toBe(1);
    for (const h of [DEFAULT_PRESENTATION.hour, 20, 22, 23.5, 0, 0.3, 3.6, 4, 5, 12]) expect(deepAt(h)).toBe(0);
    expect(deepAt(1)).toBeGreaterThan(0.2);
    expect(deepAt(3)).toBeGreaterThan(0.2);
    expect(deepAt(26)).toBe(1);
  });
  it('leaves what the house is told about its light alone', () => {
    for (const w of WEATHERS) {
      const two = new SkyModel({ hour: 2, weather: w }, { reducedMotion: false }).step(0).state;
      const eleven = new SkyModel({ hour: 23, weather: w }, { reducedMotion: false }).step(0).state;
      expect(two.dark).toBeCloseTo(eleven.dark, 2);
    }
  });
});

// The gusts that throw water at the glass: seeded, every several seconds in a storm, now and then in rain, never when
// it is dry; numbered one by one.
describe('the gusts on the glass', () => {
  const run = (storm: number, rain: number, seconds: number) => {
    const g = new Gusts(rng(7));
    const seen: number[] = [];
    let last = 0;
    for (let t = 0; t < seconds; t += 1 / 30) {
      const now = g.step(1 / 30, storm, rain);
      expect(now.n - last === 0 || now.n - last === 1).toBe(true);
      if (now.n > last) seen.push(t);
      last = now.n;
      expect(now.k).toBeGreaterThanOrEqual(0);
      expect(now.k).toBeLessThanOrEqual(1);
      if (now.n > 0) expect(now.age).toBeGreaterThanOrEqual(0);
    }
    return seen;
  };
  it('comes every five to fourteen seconds in a storm', () => {
    const at = run(1, 1, 600);
    expect(at.length).toBeGreaterThan(35);
    expect(at.length).toBeLessThan(125);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeGreaterThan(4.9);
  });
  it('comes seldom in rain and never in fair weather', () => {
    expect(run(0, 1, 600).length).toBeLessThan(45);
    expect(run(0, 0, 600).length).toBe(0);
  });
  it('is the same for the same seed', () => {
    expect(run(1, 1, 120)).toEqual(run(1, 1, 120));
  });
});
