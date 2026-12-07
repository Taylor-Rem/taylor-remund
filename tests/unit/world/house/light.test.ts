import { describe, expect, it } from 'vitest';
import { WEATHERS, type SkyState } from '../../../../src/workshop/view/world/contract.ts';
import { fireFlicker, HouseLights, lampLevel } from '../../../../src/workshop/view/world/house/light.ts';
import { standInSky, stormFlash, sunElevation } from '../../../../src/workshop/view/world/house/stand-in.ts';

describe('the rooms\' light', () => {
  it('brings the lamps on as it darkens, and only then', () => {
    expect(lampLevel(0)).toBe(0);
    expect(lampLevel(1)).toBe(1);
    let prev = -1;
    for (let d = 0; d <= 1.0001; d += 0.05) {
      const l = lampLevel(d);
      expect(l).toBeGreaterThanOrEqual(prev);
      prev = l;
    }
  });

  it('keeps the fire burning, gently, and steady under reduced motion', () => {
    for (let t = 0; t < 60; t += 0.07) {
      const f = fireFlicker(t);
      expect(f).toBeGreaterThanOrEqual(0.7);
      expect(f).toBeLessThanOrEqual(1.25);
    }
    expect(fireFlicker(12.3, true)).toBe(1);
  });

  it('lights the fire at every hour and in every weather; the sun only when it is up', () => {
    const L = new HouseLights({ centre: [0, 5, 18], reach: 50, lamps: [{ id: 'a', at: [0, 2, 0], intensity: 50, distance: 10, colour: 'lamp-warm' }], fire: { at: [40, -3, 10], intensity: 140, distance: 30 }, reducedMotion: false });
    for (const weather of WEATHERS) {
      for (let hour = 0; hour < 24; hour += 0.5) {
        const sky: SkyState = standInSky({ hour, weather }, 3);
        L.apply(sky, 3, 1);
        expect(L.fire.intensity, `${hour} ${weather}`).toBeGreaterThan(0);
        if (sky.sun.dir[1] < 0 && sky.moon.strength === 0) expect(L.sun.intensity).toBe(0);
      }
    }
    // at night the lamps are on; at noon on a clear day they are off
    L.apply(standInSky({ hour: 23, weather: 'clear' }), 0, 1);
    expect(L.lamps[0]!.light.intensity).toBeGreaterThan(40);
    L.apply(standInSky({ hour: 12, weather: 'clear' }), 0, 1);
    expect(L.lamps[0]!.light.intensity).toBe(0);
    // the house's share at 0 (the bench's own view): its lamps and sun give nothing
    L.apply(standInSky({ hour: 23, weather: 'clear' }), 0, 0);
    expect(L.lamps[0]!.light.intensity).toBe(0);
    expect(L.sun.intensity).toBe(0);
  });
});

describe('the stand-in sky', () => {
  it('is well formed at every hour and in every weather', () => {
    for (const weather of WEATHERS) {
      for (let hour = 0; hour < 24; hour += 0.25) {
        const s = standInSky({ hour, weather }, hour * 7);
        for (const k of ['dark', 'cloud', 'rain', 'snow', 'fog', 'wind', 'wet', 'flash'] as const) {
          expect(s[k], `${k} ${hour} ${weather}`).toBeGreaterThanOrEqual(0);
          expect(s[k], `${k} ${hour} ${weather}`).toBeLessThanOrEqual(1);
        }
        expect(Math.hypot(...s.sun.dir)).toBeCloseTo(1, 6);
        expect(s.sun.strength).toBeGreaterThanOrEqual(0);
        if (weather !== 'storm') expect(s.flash).toBe(0);
      }
    }
  });

  it('opens at dusk: the sun off the house, half dark; dark by night; light by morning', () => {
    const dusk = standInSky({ hour: 18.25, weather: 'clear' });
    expect(dusk.sun.strength).toBe(0);
    expect(dusk.dark).toBeGreaterThan(0.4);
    expect(dusk.dark).toBeLessThan(0.75);
    expect(standInSky({ hour: 23, weather: 'clear' }).dark).toBe(1);
    expect(standInSky({ hour: 9, weather: 'clear' }).dark).toBeLessThan(0.2);
    expect(standInSky({ hour: 9, weather: 'clear' }).sun.strength).toBeGreaterThan(0.5);
    expect(sunElevation(12)).toBeGreaterThan(45);
  });

  it('flashes slowly in a storm: no frame-to-frame strobe', () => {
    for (let t = 0; t < 40; t += 1 / 60) expect(Math.abs(stormFlash(t + 1 / 60) - stormFlash(t))).toBeLessThan(0.12);
  });
});
