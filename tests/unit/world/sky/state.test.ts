// The sky's state is true to what is drawn (plan WD2, acceptance 5): the sun's direction by hour, `dark` rising
// through dusk and in a storm at noon, everything eased, no flash under reduced motion.

import { describe, expect, it } from 'vitest';
import { WEATHERS, type SkyState } from '../../../../src/workshop/view/world/contract.ts';
import { SkyModel, coloursAt, compose, defaultSkyline, flashCurve, FLASH_LEN, moonAt, sunAt, WEATHER_TARGETS } from '../../../../src/workshop/view/world/sky/state.ts';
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
    const s = compose(18.25, WEATHER_TARGETS.clear, 0, 0, 0, 0, defaultSkyline);
    expect(sunAt(18.25).el).toBeGreaterThan(5);
    expect(sunAt(18.25).el).toBeLessThan(defaultSkyline(sunAt(18.25).az));
    expect(s.state.sun.strength).toBe(0);
    expect(s.look.sunK).toBeGreaterThan(0.9);
    // the edge of the light stands well up the walls, and climbs as the sun sinks
    expect(s.look.litLine).toBeGreaterThan(2400);
    expect(compose(18.75, WEATHER_TARGETS.clear, 0, 0, 0, 0, defaultSkyline).look.litLine).toBeGreaterThan(s.look.litLine);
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
  it('is a slow rise, a beat or two and a slow fall, never a strobe', () => {
    let peaks = 0;
    let prev = 0, rising = true;
    for (let t = 0; t <= FLASH_LEN; t += 1 / 120) {
      const v = flashCurve(t);
      if (rising && v < prev - 1e-4) {
        peaks++;
        rising = false;
      } else if (!rising && v > prev + 1e-4) rising = true;
      // from nothing to its peak takes more than a tenth of a second
      if (t < 0.08) expect(v).toBeLessThan(0.8);
      prev = v;
    }
    expect(peaks).toBeGreaterThanOrEqual(1);
    expect(peaks).toBeLessThanOrEqual(2);
    expect(flashCurve(FLASH_LEN)).toBe(0);
  });

  it('comes in a storm, and not at all under reduced motion', () => {
    const live = new SkyModel({ hour: 23, weather: 'storm' }, { reducedMotion: false, seed: 3 });
    const calm = new SkyModel({ hour: 23, weather: 'storm' }, { reducedMotion: true, seed: 3 });
    let maxLive = 0, maxCalm = 0;
    for (let f = 0; f < 60 * 60; f++) {
      maxLive = Math.max(maxLive, live.step(1 / 60).state.flash);
      maxCalm = Math.max(maxCalm, calm.step(1 / 60).state.flash);
    }
    expect(maxLive).toBeGreaterThan(0.5);
    expect(maxCalm).toBe(0);
    const clear = new SkyModel({ hour: 23, weather: 'clear' }, { reducedMotion: false });
    let maxClear = 0;
    for (let f = 0; f < 60 * 60; f++) maxClear = Math.max(maxClear, clear.step(1 / 60).state.flash);
    expect(maxClear).toBe(0);
  });
});
