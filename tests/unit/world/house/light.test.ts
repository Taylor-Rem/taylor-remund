import { describe, expect, it } from 'vitest';
import type { PointLight } from 'three';
import { WEATHERS, type SkyState } from '../../../../src/workshop/view/world/contract.ts';
import { fireFlicker, HouseLights, lampLevel, SLOTS, slotWeight } from '../../../../src/workshop/view/world/house/light.ts';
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
    // without views: one light per lamp, then the fire
    expect(L.points.length).toBe(2);
    const [lamp, fire] = L.points as [PointLight, PointLight];
    for (const weather of WEATHERS) {
      for (let hour = 0; hour < 24; hour += 0.5) {
        const sky: SkyState = standInSky({ hour, weather }, 3);
        L.apply(sky, 3, 1);
        expect(fire.intensity, `${hour} ${weather}`).toBeGreaterThan(0);
        if (sky.sun.dir[1] < 0 && sky.moon.strength === 0) expect(L.sun.intensity).toBe(0);
      }
    }
    // at night the lamps are on; at noon on a clear day they are off
    L.apply(standInSky({ hour: 23, weather: 'clear' }), 0, 1);
    expect(lamp.intensity).toBeGreaterThan(40);
    L.apply(standInSky({ hour: 12, weather: 'clear' }), 0, 1);
    expect(lamp.intensity).toBe(0);
    // the house's share at 0 (the bench's own view): its lamps and sun give nothing
    L.apply(standInSky({ hour: 23, weather: 'clear' }), 0, 0);
    expect(lamp.intensity).toBe(0);
    expect(L.sun.intensity).toBe(0);
  });

  it('keeps a fixed set of real lights, given to the sources each view lists and cross-faded on the way', () => {
    const lamps = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ id, at: [i * 4, 2, 0] as [number, number, number], intensity: 50, distance: 10, colour: 'lamp-warm' as const, pool: { at: [i * 4, 0, 0] as [number, number, number], radius: 3 } }));
    const views = { room: ['a', 'fire', 'b'], bench: [], vibe: ['c', 'd'], relax: ['fire', 'e', 'f', 'b'], loft: ['d'] } as const;
    const L = new HouseLights({ centre: [0, 5, 18], reach: 50, lamps, fire: { at: [40, -3, 10], intensity: 140, distance: 30 }, reducedMotion: true, views });
    expect(L.points.length).toBe(SLOTS);
    const night = standInSky({ hour: 23, weather: 'clear' });
    const count = L.root.children.length;
    for (const [a, b] of [['room', 'relax'], ['relax', 'vibe'], ['vibe', 'loft'], ['loft', 'bench']] as const) {
      for (let k = 0; k <= 1.0001; k += 0.05) {
        L.setViews(a, b, k);
        L.apply(night, k, 1, 1);
        expect(L.root.children.length).toBe(count);
        // what is lit by a real light at k: everything both want, plus the leaving ones early and the arriving late
        const lit = [...L.real.entries()].filter(([, w]) => w > 0.001).map(([id]) => id);
        for (const id of views[a]) if ((views[b] as readonly string[]).includes(id)) expect(lit).toContain(id);
        if (k < 0.45) for (const id of views[a]) expect(lit).toContain(id);
        if (k > 0.55) for (const id of views[b]) expect(lit).toContain(id);
      }
      // at rest exactly the view's own sources
      L.setViews(b, b, 0);
      L.apply(night, 0, 1, 1);
      expect([...L.real.keys()].sort()).toEqual([...views[b]].sort());
    }
    // the weights are continuous: no source jumps more than a step's worth
    for (const [ia, ib] of [[true, false], [false, true]] as const) {
      for (let k = 0; k < 1; k += 0.01) expect(Math.abs(slotWeight(ia, ib, k + 0.01) - slotWeight(ia, ib, k))).toBeLessThan(0.04);
    }
  });

  it('lights a window by the sky (by day, and its night share after dark), and glows the shades whenever a lamp in view is on', () => {
    const lamps = [
      { id: 'a', at: [0, 2, 0] as [number, number, number], intensity: 50, distance: 10, colour: 'lamp-warm' as const },
      { id: 'left-on', at: [4, 2, 0] as [number, number, number], intensity: 50, distance: 10, colour: 'lamp-warm' as const, day: 0.25 },
    ];
    const views = { room: ['a'], bench: [], vibe: ['left-on', 'win'], relax: ['fire'], loft: ['sky'] } as const;
    const skies = [{ id: 'win', at: [0, 4, 0] as [number, number, number], intensity: 40, distance: 20, night: 0.3 }, { id: 'sky', at: [0, 9, 0] as [number, number, number], intensity: 70, distance: 30 }];
    const L = new HouseLights({ centre: [0, 5, 18], reach: 50, lamps, fire: { at: [40, -3, 10], intensity: 140, distance: 30 }, skies, reducedMotion: true, views });
    const power = (id: string): number => L.points.find((_, i) => [...L.real.keys()][i] === id)?.intensity ?? 0;
    const noon = standInSky({ hour: 12, weather: 'clear' }), night = standInSky({ hour: 23, weather: 'clear' });
    for (const v of ['loft', 'vibe', 'room'] as const) {
      L.setViews(v, v, 0);
      L.apply(noon, 0, 1, 0);
      if (v === 'loft') expect(power('sky')).toBeGreaterThan(30);
      if (v === 'vibe') {
        expect(power('win')).toBeGreaterThan(20);
        // a lamp left on by day: its shade glows with it
        expect(L.shades).toBeGreaterThan(0.5);
      }
      if (v === 'room') expect(L.shades).toBe(0);
      L.apply(night, 0, 1, 1);
      if (v === 'loft') expect(power('sky')).toBe(0);
      if (v === 'vibe') expect(power('win')).toBeGreaterThan(5);
      expect(L.shades).toBe(1);
    }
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
