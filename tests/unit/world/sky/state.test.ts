// The sky's state is true to what is drawn (plan WD2, acceptance 5): the sun's direction by hour, `dark` rising
// through dusk and in a storm at noon, everything eased, no flash under reduced motion.

import { describe, expect, it } from 'vitest';
import { WEATHERS, type SkyState, type Weather } from '../../../../src/workshop/view/world/contract.ts';
import { CALM, deepAt, fogLieAt, Gusts, SkyModel, coloursAt, compose, defaultSkyline, moonAt, sunAt, WEATHER_TARGETS } from '../../../../src/workshop/view/world/sky/state.ts';
import { rng } from '../../../../src/workshop/view/world/sky/land/noise.ts';
import { DEFAULT_PRESENTATION } from '../../../../src/workshop/view/world/contract.ts';
import { brighteningCurve, SEEN } from '../../../../src/workshop/view/world/sky/lightning.ts';
import { bearingOf } from '../../../../src/workshop/view/world/sky/space.ts';
import { readFileSync } from 'node:fs';
import { fingerprint } from './fingerprint.ts';

const at = (hour: number, weather: (typeof WEATHERS)[number] = 'clear'): SkyState => {
  const m = new SkyModel({ hour, weather }, { reducedMotion: false });
  return m.step(0).state;
};
const run = (m: SkyModel, seconds: number, dt = 1 / 60): SkyState => {
  let s = m.step(0).state;
  for (let t = 0; t < seconds; t += dt) s = m.step(dt).state;
  return s;
};

describe('fog by the hour: a morning\'s lying in the valley, and its light coming and going with the sun', () => {
  it('from before dawn to the middle of the morning, and not by day or by night', () => {
    expect(fogLieAt(6)).toBeCloseTo(1, 6);
    expect(fogLieAt(8)).toBeCloseTo(1, 6);
    expect(fogLieAt(12)).toBe(0);
    expect(fogLieAt(2)).toBe(0);
    expect(fogLieAt(30)).toBeCloseTo(fogLieAt(6), 9);
    for (let h = 0; h < 24; h += 0.25) {
      expect(fogLieAt(h)).toBeGreaterThanOrEqual(0);
      expect(fogLieAt(h)).toBeLessThanOrEqual(1);
    }
  });
  // (the reviewer, 2026-12-07: 6bb26eaa said "only in fog", and rain, storm, snow and cloudy lay theirs as far as they
  // held fog; the lying-low is fog weather's alone)
  it('only in fog weather, and only in the morning: none at any hour in the other five', () => {
    const look = (hour: number, weather: Weather) => new SkyModel({ hour, weather }, { reducedMotion: false }).step(0).look;
    expect(look(6, 'fog').fogLie).toBeGreaterThan(0.9);
    expect(look(12, 'fog').fogLie).toBe(0);
    for (const weather of WEATHERS.filter((w) => w !== 'fog'))
      for (let h = 0; h < 24; h += 0.25) expect(look(h, weather).fogLie, `${weather} ${h}`).toBe(0);
  });

  it('comes in while the weather eases into fog in the morning, and goes as it eases out: never a pop', () => {
    for (const other of WEATHERS.filter((w) => w !== 'fog')) {
      const m = new SkyModel({ hour: 6, weather: other }, { reducedMotion: false });
      let p = m.step(0).look.fogLie;
      expect(p).toBe(0);
      for (const [to, rising] of [['fog', true], [other, false]] as const) {
        m.set({ hour: 6, weather: to });
        for (let t = 0; t < 45; t += 1 / 30) {
          const f = m.step(1 / 30).look.fogLie;
          expect(Math.abs(f - p) * 30, `${other} ${to} ${t}`).toBeLessThan(0.1);
          if (rising) expect(f).toBeGreaterThanOrEqual(p - 1e-12);
          else expect(f).toBeLessThanOrEqual(p + 1e-12);
          p = f;
        }
        expect(p).toBeCloseTo(rising ? fogLieAt(6) : 0, 9);
      }
    }
  });

  const lum = (c: readonly number[]) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
  const shown = (hour: number) => {
    const l = new SkyModel({ hour, weather: 'fog' }, { reducedMotion: false }).step(0).look;
    // (as the picture shows it: the outside is lifted for a lit room by night, glsl.ts NIGHT_LIFT)
    const lift = 1 + 2 * l.night * (1 - l.deep);
    return { fog: lum(l.fogCol) * lift, haze: lum(l.haze) * lift };
  };

  // (the reviewer, 2026-12-07, from the lounge at 19:00: leaving fog the sea came a third brighter in under two seconds
  // where the fog's own fade took 25; coming into it, it brightened before it dimmed) The land as the picture shows it
  // at a distance: the air before it, and the fog as thick as how far one sees makes it there, in the colour the shader
  // gives the land's fog (glsl.ts landAt: the air and the fog's colour, the fog's share at least half), lifted. Every
  // colour of it moves along a straight way, but the land is several of them together, so where the two weathers show
  // it nearly alike it may swell a little on the way: snow and fog at five in the morning (0.33 and 0.32 of the day's
  // at 10 km and beyond) and fog and the other weathers at ten at night (0.13 to 0.17) go by 0.011 at most out of their
  // way; that is what is held, under 0.03, with the rate. (This takes the land under the fog as the air's colour: in
  // the browser the lake at dusk is darker than the air, and with the air's and the fog's colours moving with the rest,
  // into fog at 19:00 the sea swelled by 7 of 255 before it dimmed: LOOK_WEATHER.colours is for that, which only a
  // browser trace shows.)
  it('a change of weather to or from fog comes in over seconds: never faster than about a tenth of the day\'s a second, never turning back', () => {
    const day = shown(12).fog;
    const DS = [1000, 3000, 10000, 30000];
    for (const hour of [5, 19, 22])
      for (const other of WEATHERS.filter((w) => w !== 'fog'))
        for (const [a, b] of [['fog', other], [other, 'fog']] as const) {
          const m = new SkyModel({ hour, weather: a }, { reducedMotion: false });
          m.step(0);
          m.set({ hour, weather: b });
          const seen = (): number[] => {
            const l = m.step(1 / 30).look;
            const lift = 1 + 2 * l.night * (1 - l.deep);
            const air = lum(l.haze), k = Math.max(l.fogSeen, 0.5), landFog = air * (1 - k) + lum(l.fogCol) * k;
            return DS.map((d) => {
              const fa = 1 - Math.exp(-d / l.fogDist);
              return (((1 - fa) * air + fa * landFog) * lift) / day;
            });
          };
          const first = seen();
          let p = first;
          const travelled = DS.map(() => 0);
          for (let t = 0; t < 40; t += 1 / 30) {
            const n = seen();
            n.forEach((v, i) => {
              const d = v - p[i]!;
              expect(Math.abs(d) * 30, `${hour} ${a} to ${b} at ${DS[i]} m, ${t.toFixed(2)} s`).toBeLessThan(0.1);
              travelled[i]! += Math.abs(d);
            });
            p = n;
          }
          // (how far it went out of its way: half of what it travelled beyond the change itself)
          DS.forEach((d, i) => expect((travelled[i]! - Math.abs(p[i]! - first[i]!)) / 2, `${hour} ${a} to ${b} at ${d} m`).toBeLessThan(0.03));
        }
  });

  // (the coordinator, 2026-12-07, from the lounge in real Chrome: from half past four to half past five a fog was a
  // blank bright wall, the lift for a lit room laid on a fog already given the day's colour)
  it('lies from first light, dim at first, the sun bringing its brightness: never brighter before sunrise than after', () => {
    expect(fogLieAt(3.5)).toBe(0);
    expect(fogLieAt(4.25)).toBeCloseTo(1, 6);
    const day = shown(7);
    let p = shown(3.5);
    let beforeSunrise = 0;
    for (let h = 3.5; h <= 7; h += 1 / 12) {
      const s = shown(h);
      expect(s.fog).toBeGreaterThanOrEqual(p.fog - 1e-12);
      if (sunAt(h).el < 0) beforeSunrise = Math.max(beforeSunrise, s.fog, s.haze);
      p = s;
    }
    // dim at first light, a little lighter than the night's fog; at sunrise still well under the day's
    expect(shown(4.25).fog).toBeLessThan(shown(3.5).fog * 1.3);
    expect(beforeSunrise).toBeLessThan(day.fog * 0.3);
    expect(beforeSunrise).toBeLessThan(day.haze * 0.3);
  });

  // (the same, the coordinator found, in the evening: from half past six to half past seven a bright even cream)
  it('in the evening dims and cools with the sun, falling from an hour before sunset to the night\'s fog without a jump', () => {
    let sunset = 18;
    while (sunAt(sunset).el > 0) sunset += 1 / 600;
    const before = shown(sunset - 1 / 60);
    let p = shown(sunset - 1);
    for (let h = sunset - 1; h <= 21.5; h += 1 / 12) {
      const s = shown(h);
      expect(s.fog).toBeLessThanOrEqual(p.fog + 1e-12);
      expect(s.haze).toBeLessThanOrEqual(p.haze + 1e-12);
      // no jump: five minutes never moves it by more than a twelfth of the day's (about twice its fall through the dusk)
      expect(p.fog - s.fog).toBeLessThan(shown(12).fog / 12);
      expect(p.haze - s.haze).toBeLessThan(shown(12).haze / 12);
      if (h > sunset) {
        expect(s.fog).toBeLessThanOrEqual(before.fog);
        expect(s.haze).toBeLessThanOrEqual(before.haze);
      }
      p = s;
    }
    // at sunset already well under the day's, and by nine the night's dark fog, as it is the rest of the night
    expect(before.fog).toBeLessThan(shown(12).fog * 0.4);
    expect(shown(21).fog).toBeCloseTo(shown(23).fog, 9);
    expect(shown(21).haze).toBeCloseTo(shown(23).haze, 9);
  });

  // Recorded: noon, the night and the afternoon before the morning was changed; the morning (half past three to a
  // quarter to twelve) as 2b7abd2a left it; and of the evening, 18:15, 19:00 and 20:00 as the fix round's sooner fade
  // (SUN_FULL) moved them.
  // (the reviewer, 2026-12-07: the Vibe Corner's round window in fog at 18:30, the sun 6 degrees up and the lamps coming
  // on, was a bright even disc, 205 of 255 against the day's 237: the fog then still had 60% of the day's light)
  it('in the evening goes down with the sun from about 20 degrees: at half past six well under half the day\'s', () => {
    const day = shown(12).fog;
    expect(shown(18.5).fog / day).toBeLessThan(0.42);
    expect(shown(18.5).fog / day).toBeGreaterThan(0.25);
    expect(shown(17).fog / day).toBeGreaterThan(0.95);
  });
  it('noon, the night and the morning in fog as recorded, and the evening as the evening\'s change left it', () => {
    const REST = JSON.parse(readFileSync(new URL('./fog-at-rest.json', import.meta.url), 'utf8')) as Record<string, { fogCol: number[]; haze: number[]; fogLie: number }>;
    expect(Object.keys(REST).length).toBe(44);
    for (const [hour, v] of Object.entries(REST)) {
      const l = new SkyModel({ hour: Number(hour), weather: 'fog' }, { reducedMotion: false }).step(0).look;
      v.fogCol.forEach((x, i) => expect(l.fogCol[i]).toBeCloseTo(x, 12));
      v.haze.forEach((x, i) => expect(l.haze[i]).toBeCloseTo(x, 12));
      expect(l.fogLie).toBeCloseTo(v.fogLie, 12);
    }
  });

});

// The house's light is held whole: the fingerprint of the entire SkyState (the northern lights' field included, at the
// values a page opening at that hour takes) in every weather at every quarter hour, recorded at the fix round on top of
// a4ae2f37 (equal to a4ae2f37's but for cloudy's lights, counted once there). A change to the look alone (the fog's
// colour, the morning's palettes) must leave every one of them; a change meant to move the house's light records them
// again (fingerprint.ts) and says so.
describe('the house\'s light', () => {
  it('is as recorded in every weather at every quarter hour', () => {
    const PRINTS = JSON.parse(readFileSync(new URL('./sky-state-prints.json', import.meta.url), 'utf8')) as Record<Weather, string[]>;
    const moved: string[] = [];
    for (const weather of WEATHERS) {
      expect(PRINTS[weather]).toHaveLength(96);
      for (let q = 0; q < 96; q++) {
        const s = new SkyModel({ hour: q / 4, weather }, { reducedMotion: false }).step(0).state;
        if (fingerprint(JSON.parse(JSON.stringify(s))) !== PRINTS[weather][q]) moved.push(`${weather} ${q / 4}`);
      }
    }
    expect(moved).toEqual([]);
  });
});

// (the reviewer, 2026-12-07, from the lounge: in rain and snow from five to half past, before the sun was up, the
// valley was a bright blank wall, mean 103 to 110, brighter than after sunrise) The weather's own greys come by the sun
// in the morning, as a fog's does; Taylor has looked at rain and the storm at night and liked them, so noon, the
// default dusk, ten at night and two in the morning are held in rain, storm and snow as they were recorded before
// (weather-held-prints.json: the whole look's fingerprint, fingerprint.ts, as 81681472 drew them).
describe('the morning in every weather', () => {
  const lum = (c: readonly number[]) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
  const KEYS = ['low', 'haze', 'fogCol', 'amb', 'overLow', 'overCloud', 'overZenith'] as const;
  const shownAt = (h: number, weather: Weather) => {
    const l = new SkyModel({ hour: h, weather }, { reducedMotion: false }).step(0).look;
    const lift = 1 + 2 * l.night * (1 - l.deep);
    return Object.fromEntries(KEYS.map((k) => [k, lum(l[k]) * lift])) as Record<(typeof KEYS)[number], number>;
  };
  // (a clear dawn's glow is brighter than the day low in the sky, and fog's dawn is its own, looked at and kept)
  it('under cloud, rain, storm and snow: every grey of the sky and the air, as shown, rises from the dark to the day and is never brighter than at noon', () => {
    for (const weather of ['cloudy', 'rain', 'storm', 'snow'] as const) {
      const noon = shownAt(12, weather);
      for (let h = 3; h <= 12; h += 1 / 12) {
        const s = shownAt(h, weather);
        for (const k of KEYS) expect(s[k] / noon[k], `${weather} ${k} at ${h.toFixed(2)}`).toBeLessThan(1.05);
      }
    }
  });
  it('in every weather, never brighter in the two hours before sunrise than in the two after', () => {
    let rise = 3;
    while (sunAt(rise).el < 0) rise += 1 / 60;
    for (const weather of WEATHERS)
      for (const k of KEYS) {
        let before = 0, after = 0;
        for (let h = rise - 2; h < rise; h += 1 / 12) before = Math.max(before, shownAt(h, weather)[k]);
        for (let h = rise; h <= rise + 2; h += 1 / 12) after = Math.max(after, shownAt(h, weather)[k]);
        expect(before, `${weather} ${k}`).toBeLessThanOrEqual(after);
      }
  });
  it('leaves rain, the storm and snow at noon, the default dusk, ten at night and two in the morning as they were', () => {
    const HELD = JSON.parse(readFileSync(new URL('./weather-held-prints.json', import.meta.url), 'utf8')) as Record<string, Record<string, string>>;
    for (const weather of ['rain', 'storm', 'snow'] as const)
      for (const hour of [12, 18.25, 22, 2]) {
        const look = new SkyModel({ hour, weather }, { reducedMotion: false }).step(0).look;
        expect(fingerprint(JSON.parse(JSON.stringify(look))), `${weather} ${hour}`).toBe(HELD[weather]![String(hour)]);
      }
  });
});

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

  // (the coordinator, 2026-12-07: the deep of the night moonless under the stars, the evening's moonrise over the lake
  // kept, the approved dusk without a moon)
  it('rides a low arc and is down for the whole of the deep of the night, and not up at the default dusk', () => {
    let top = -90;
    for (let h = 12; h < 36; h += 1 / 60) {
      const hour = h % 24;
      const m = moonAt(hour);
      top = Math.max(top, m.el);
      if (deepAt(hour) > 0) {
        expect(m.el).toBeLessThan(-1);
        expect(at(hour).moon.strength).toBe(0);
      }
    }
    expect(top).toBeGreaterThan(18);
    expect(top).toBeLessThan(26);
    const dusk = DEFAULT_PRESENTATION.hour;
    for (let h = dusk - 1; h <= dusk + 1; h += 0.05) expect(moonAt(h).el).toBeLessThan(-5);
    expect(at(dusk).moon.strength).toBe(0);
    // and it rises after it, over the lake
    expect(moonAt(20.5).el).toBeGreaterThan(0);
    expect(moonAt(20.5).az).toBeLessThan(110);
  });

  it('turns its bearing once a day with no jump at any hour, noon and midnight too', () => {
    let p = moonAt(0).az;
    for (let h = 0.01; h <= 24.0001; h += 0.01) {
      const az = moonAt(h % 24).az;
      const d = Math.abs(((az - p + 540) % 360) - 180);
      expect(d).toBeLessThan(0.5);
      p = az;
    }
  });

  // The approved dusk is held: the whole state the house is told at the default hour, in every weather, as recorded
  // when the night sky came (checked then against main before it, every field equal), but for the moon's direction,
  // which the painted arc moved while the moon is down and gives no light.
  it('the default dusk is the one approved, in every weather, but for where the moon is while it is down', () => {
    const DUSK = JSON.parse(readFileSync(new URL('./dusk-state.json', import.meta.url), 'utf8')) as Record<Weather, unknown>;
    const same = (a: unknown, b: unknown, path: string): void => {
      if (typeof b === 'number') {
        expect(typeof a, path).toBe('number');
        expect(Math.abs((a as number) - b), path).toBeLessThan(1e-9);
      } else if (b && typeof b === 'object') {
        expect(a && typeof a === 'object', path).toBe(true);
        expect(Object.keys(a as object).filter((k) => !(path === '.moon' && k === 'dir')).sort(), path).toEqual(Object.keys(b).sort());
        for (const k of Object.keys(b)) same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`);
      } else expect(a ?? null, path).toEqual(b);
    };
    expect(DEFAULT_PRESENTATION.hour).toBe(18.25);
    for (const weather of WEATHERS) {
      const s = at(DEFAULT_PRESENTATION.hour, weather);
      expect(s.moon.strength).toBe(0);
      same(JSON.parse(JSON.stringify(s)), DUSK[weather], '');
    }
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

  it('never more than three rises of the flash in any one second, and the flash reaches a strong strike', () => {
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

  // reviewer-12b, 2026-12-07: the rule is on everything lightning brightens, not the flash alone. A bolt, its channel
  // and the cloud it lights are each held to their own strike from rise to afterglow, so nothing jumps to another strike
  // and back. Counted as the review counted it: a rise is a climb of more than `thr` from the last low, and no one
  // second holds more than three, for the flash, each bolt's channel and glow, and the cloud, the land's lit term and the
  // bolt itself at fixed bearings, over hours of seeded storm at many frame times.
  it('never more than three rises a second in anything lightning brightens, at any frame time', () => {
    const ang = (a: number, b: number): number => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
    type B = { az: number; glow: number; reach: number; channel: number; kind: number; distance: number };
    const both = (lk: { bolt: B; bolt2: B }): B[] => [lk.bolt, lk.bolt2];
    const sigs: Array<[string, (lk: { flash: number; bolt: B; bolt2: B }) => number]> = [
      ['flash', (lk) => lk.flash],
      ['channel', (lk) => lk.bolt.channel],
      ['channel2', (lk) => lk.bolt2.channel],
      ['glow', (lk) => lk.bolt.glow],
      ['glow2', (lk) => lk.bolt2.glow],
    ];
    for (const az of [90, 105, 120, 200, 300]) {
      sigs.push([`cloud@${az}`, (lk) => both(lk).reduce((a, b) => a + (b.glow > 0.01 ? b.glow * Math.exp(-(ang(az, b.az) ** 2) / (b.reach * b.reach)) : 0), 0)]);
      sigs.push([`land@${az}`, (lk) => 0.21 * lk.flash + 0.65 * Math.min(1, both(lk).reduce((a, b) => a + b.glow * Math.exp(-((ang(az, b.az) / 55) ** 2)), 0))]);
      sigs.push([`bolt@${az}`, (lk) => both(lk).reduce((a, b) => a + (b.kind > 0 && ang(az, b.az) < 3 ? b.channel * Math.exp(-b.distance / 25000) : 0), 0)]);
    }
    let k = 12345;
    const rnd = (): number => ((k = (k * 16807) % 2147483647), k / 2147483647);
    const gens: Array<[string, () => number, number]> = [
      ['4 ms', () => 0.004, 900],
      ['16.7 ms', () => 1 / 60, 3600],
      ['33 ms', () => 1 / 30, 3600],
      ['100 ms', () => 0.1, 3600],
      ['500 ms', () => 0.5, 3600],
      ['4 to 500 ms', () => 0.004 + rnd() * 0.496, 3600],
      ['16 ms with spikes', () => (rnd() < 0.02 ? 0.25 : 1 / 60), 3600],
    ];
    const thr = 0.01;
    for (const [name, dt, seconds] of gens) {
      for (const seed of [1, 2, 3]) {
        const m = new SkyModel({ hour: 23, weather: 'storm' }, { reducedMotion: false, seed });
        m.step(0);
        const tr = sigs.map(() => ({ rising: false, low: 0, peak: 0, rises: [] as number[] }));
        let worst = 0, where = '';
        for (let t = 0; t < seconds; ) {
          const d = dt();
          t += d;
          const lk = m.step(d).look;
          sigs.forEach(([n, f], i) => {
            const v = f(lk);
            const T = tr[i]!;
            if (!T.rising) {
              T.low = Math.min(T.low, v);
              if (v - T.low > thr) {
                T.rising = true;
                T.peak = v;
                T.rises.push(t);
                while (T.rises.length && T.rises[0]! <= t - 1) T.rises.shift();
                if (T.rises.length > worst) {
                  worst = T.rises.length;
                  where = `${n} at ${name}, seed ${seed}, t ${t.toFixed(2)}`;
                }
              }
            } else {
              T.peak = Math.max(T.peak, v);
              if (T.peak - v > thr) {
                T.rising = false;
                T.low = v;
              }
            }
          });
        }
        expect(worst, where).toBeLessThanOrEqual(3);
      }
    }
  }, 120000);

  it('draws a bolt about every half minute or more often, each held from its rise to its afterglow', () => {
    const m = new SkyModel({ hour: 23, weather: 'storm' }, { reducedMotion: false, seed: 4 });
    let bolts = 0, was = [false, false];
    for (let t = 0; t < 1800; t += 1 / 60) {
      const lk = m.step(1 / 60).look;
      const now = [lk.bolt.kind > 0 && lk.bolt.channel > 0.3, lk.bolt2.kind > 0 && lk.bolt2.channel > 0.3];
      for (let i = 0; i < 2; i++) if (now[i] && !was[i]) bolts++;
      was = now;
    }
    expect(bolts).toBeGreaterThan(1800 / 30);
  });

  it('takes a step that is not a number, or runs backward, as no step: the sky goes on, and so does the thunder', () => {
    const m = new SkyModel({ hour: 23, weather: 'storm' }, { reducedMotion: false, seed: 5 });
    for (let t = 0; t < 10; t += 1 / 60) m.step(1 / 60);
    for (const bad of [NaN, -1, Infinity, -Infinity]) m.step(bad);
    let seq = 0;
    for (let t = 0; t < 120; t += 1 / 60) {
      const s = m.step(1 / 60).state;
      for (const v of [s.flash, s.dark, s.ambient.strength, s.sun.strength, s.moon.strength, ...s.sun.dir, ...s.moon.dir, ...s.ambient.sky]) expect(Number.isFinite(v)).toBe(true);
      if (s.strike) seq = s.strike.seq;
    }
    expect(seq).toBeGreaterThan(5);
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
  // (reviewer-12b: comparing `dark` at two and at eleven proved nothing, as it is 1 at both from the sun alone)
  it('leaves what the house is told about its light alone: the state is the same with the deep as without it', () => {
    for (const w of WEATHERS) {
      for (let h = 0; h <= 4.0001; h += 0.125) {
        const lit = { flash: 0.4, strike: null, bolt: CALM.bolt, bolt2: CALM.bolt2 };
        const withDeep = compose(h, WEATHER_TARGETS[w], 0.5, 0.5, lit, defaultSkyline);
        const without = compose(h, WEATHER_TARGETS[w], 0.5, 0.5, lit, defaultSkyline, 0);
        expect(withDeep.look.deep).toBe(deepAt(h));
        expect(without.look.deep).toBe(0);
        expect(withDeep.state).toEqual(without.state);
      }
    }
    expect(deepAt(2)).toBe(1);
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

  // the contract (`SkyState.gust`, 91bf5132): the sound swells the wind with the gust the glass is shown
  it('is told to the house: its number rising by one, its strength, its age in wall time, null when none lately', () => {
    const told = (reducedMotion: boolean) => {
      const m = new SkyModel({ hour: 23, weather: 'storm' }, { reducedMotion, seed: 3 });
      const out: Array<[number, number] | null> = [];
      let k = 99, prevSeq = 0, prevAge = -1, t = 0;
      const step = (weather: Weather, seconds: number) => {
        m.set({ hour: 23, weather });
        for (const end = t + seconds; t < end; ) {
          // frame times from 4 ms to half a second, seeded
          k = (k * 16807) % 2147483647;
          const dt = 0.004 + (k / 2147483647) * 0.496;
          t += dt;
          const { state, look } = m.step(dt);
          expect(state.gust).not.toBeUndefined();
          const g = state.gust ?? null;
          out.push(g ? [g.seq, g.strength] : null);
          if (!g) continue;
          for (const v of [g.seq, g.strength, g.age]) expect(Number.isFinite(v)).toBe(true);
          expect(g.strength).toBeGreaterThanOrEqual(0);
          expect(g.strength).toBeLessThanOrEqual(1);
          expect(g.age).toBeGreaterThanOrEqual(0);
          expect(g.age).toBeLessThan(12);
          expect(g.seq - prevSeq === 0 || g.seq - prevSeq === 1).toBe(true);
          if (g.seq === prevSeq) expect(g.age).toBeGreaterThan(prevAge);
          // the very gust the glass shows
          expect(g.seq).toBe(look.gust.n);
          prevSeq = g.seq;
          prevAge = g.age;
        }
      };
      step('storm', 600);
      const stormy = prevSeq;
      // the weather clears: the last gust is told for a while, then null
      step('clear', 120);
      expect(m.step(1 / 60).state.gust).toBeNull();
      return { out, stormy };
    };
    const a = told(false), b = told(true);
    expect(a.stormy).toBeGreaterThan(35);
    // and the same under reduced motion: the water is not shown then, the wind is still heard
    expect(b.out).toEqual(a.out);
    expect(new SkyModel({ hour: 23, weather: 'clear' }, { reducedMotion: false }).step(1 / 60).state.gust).toBeNull();
  });
});
