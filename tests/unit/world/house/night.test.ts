// The house at night (WD1c): the default dusk, the evening and the morning held against the values recorded on main
// before it (rig-before-night.json and rig-before-night-more.json, by rig-snapshot.ts) but for what they gained, by
// name; the lamps turned down after midnight by the hour and the wall's time, and woken at dawn; the low moon's light
// through the glass, kept off the bench and out of the skylight, eased by the wall's time; the northern lights' faint
// wash; and the round window's cool answer. The numbers that say how strong things are are pinned here, absolutely:
// a change of strength in the code is a change here too.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Box3, type Mesh, type MeshBasicMaterial, type Object3D } from 'three';
import { WEATHERS, type SkyLight, type SkyState, type V3, type ViewId } from '../../../../src/workshop/view/world/contract.ts';
import { TURN_DOWN, nightShare, turnDown } from '../../../../src/workshop/view/world/house/light.ts';
import { VIEW_LIGHTS } from '../../../../src/workshop/view/world/house/furnish.ts';
import { WALL_GLASS } from '../../../../src/workshop/view/world/house/wash.ts';
import { HALL, LOFT, SERVICE, SKYLIGHT, roofY, solids } from '../../../../src/workshop/view/world/house/layout.ts';
import { SHADOW_LAYER } from '../../../../src/workshop/view/kit/realize.ts';
import { RIG_VIEWS, house, houseBuild, rigAt, rigOf, skyAt } from './rig-snapshot.ts';

const RECORDED = JSON.parse(readFileSync(new URL('./rig-before-night.json', import.meta.url), 'utf8')) as Record<string, Rig>;
const MORE = JSON.parse(readFileSync(new URL('./rig-before-night-more.json', import.meta.url), 'utf8')) as Record<string, Rig>;

type Rig = Record<string, unknown>;
interface Point {
  i: number;
  c: number[];
  at: number[];
  d: number;
}
interface Sun {
  i: number;
  c: number[];
  at: number[];
}

// ---- the strengths, pinned (the coordinator's, from the stills of 2026-12-07)
/** The moon's shadowed light indoors: never more than this (a full sun's is 5.2), and at ten on a clear night at least
 *  the second (strong enough to lay its panes). */
const MOON_MOST = 3.6;
const MOON_AT_TEN_LEAST = 2;
/** Through cloud, and through mist, rain, snow or a storm: all but none. */
const MOON_CLOUDY_MOST = 0.15;
const MOON_WEATHER_MOST = 0.05;
/** The round window's light: its noon, and by night never more than half of it (the moon's added included). */
const WINDOW_NOON = 40;
const WINDOW_NIGHT_MOST = 20;
/** Its painted pool at night: no more than this at its brightest (about half of what the stills of 77793968 showed). */
const WINDOW_POOL_MOST = 0.12;
/** No light through the glass changes by more than this a second of wall time (a sun or a moon over two seconds). */
const GLASS_RATE_MOST = 2.7;
/** The lamps: from all of their light to half takes at least this many seconds of wall time, at any frame rate. */
const TURN_SECONDS_LEAST = 6;
/** A lamp left on by day in the Vibe Corner (a quarter of its light): its shade's glow at any hour, at least. */
const DAY_LAMP_GLOW = 0.625;
/** The northern lights' wash under the skylight, at full overhead: its brightest channel, at most (it was 0.19 at
 *  77a4e75d, where the loft read mint: the review of 2026-12-07 asked for about half). */
const WASH_SKY_MOST = 0.1;

/** Every number within a millionth (the snapshot rounds to millionths), every key the same. */
function same(a: unknown, b: unknown, path: string): void {
  if (typeof b === 'number') {
    expect(typeof a, path).toBe('number');
    expect(Math.abs((a as number) - b), path).toBeLessThan(2.1e-6);
  } else if (Array.isArray(b)) {
    expect(Array.isArray(a), path).toBe(true);
    expect((a as unknown[]).length, path).toBe(b.length);
    b.forEach((x, i) => same((a as unknown[])[i], x, `${path}[${i}]`));
  } else if (b && typeof b === 'object') {
    expect(Object.keys(a as object).sort(), path).toEqual(Object.keys(b).sort());
    for (const k of Object.keys(b)) same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`);
  } else expect(a, path).toEqual(b);
}

/** The table lamps' light, moved down into the gourd's top on purpose (WD1c, the mint ring): where it was, where it is. */
const TABLE_LAMP_DROP = 0.25;
function movedTableLamps(rec: Rig): Rig {
  const { house: H } = house();
  const was = H.lights.sources.filter((s) => s.id.startsWith('tableLamp')).map((s) => [s.at.x, s.at.y + TABLE_LAMP_DROP, s.at.z]);
  const points = (rec['points'] as Point[]).map((p) => {
    const hit = was.find((w) => Math.abs(w[0]! - p.at[0]!) < 1e-5 && Math.abs(w[1]! - p.at[1]!) < 1e-5 && Math.abs(w[2]! - p.at[2]!) < 1e-5);
    return hit ? { ...p, at: [p.at[0]!, Math.round((p.at[1]! - TABLE_LAMP_DROP) * 1e6) / 1e6, p.at[2]!] } : p;
  });
  return { ...rec, points };
}

const dayOf = (sky: SkyState): number => Math.min(1, Math.max(0, (sky.ambient.strength - 0.06) / 0.94));

/**
 * The rig now against main's, all of it but what the night gained on purpose, each by name:
 *  - the table lamps' light, a quarter lower (into the gourd: the mint ring);
 *  - the round window's night light (the Vibe Corner's `window@vibe`), once the day is under its night share: a
 *    quarter of its noon in the night sky's own blue, more with the moon, never half its noon (its strength and its
 *    hue; where it is and how far it reaches are main's);
 *  - the moon's light through the glass while it is up (the shadowed light's strength; its colour and where it comes
 *    from are main's): under its ceiling.
 */
function asIntended(now: Rig, was: Rig, sky: SkyState, view: ViewId, key: string): void {
  const want = movedTableLamps(was);
  const got: Rig = {};
  for (const k of Object.keys(want)) got[k] = now[k];
  const wi = VIEW_LIGHTS[view].indexOf('window@vibe');
  if (wi >= 0 && dayOf(sky) < 0.25) {
    const a = (got['points'] as Point[])[wi]!, b = (want['points'] as Point[])[wi]!;
    same(a.at, b.at, `${key} the window's light: where`);
    same(a.d, b.d, `${key} the window's light: its reach`);
    expect(a.i, `${key} the window's light`).toBeLessThanOrEqual(WINDOW_NIGHT_MOST);
    expect(a.c[2], `${key} the window's light: blue`).toBe(Math.max(...a.c));
    got['points'] = (got['points'] as Point[]).map((p, i) => (i === wi ? b : p));
  }
  if (sky.moon.strength > 0 && sky.sun.strength === 0) {
    const a = got['sun'] as Sun, b = want['sun'] as Sun;
    same(a.c, b.c, `${key} the moon's light: its colour`);
    same(a.at, b.at, `${key} the moon's light: where from`);
    expect(a.i, `${key} the moon's light`).toBeLessThanOrEqual(MOON_MOST);
    got['sun'] = b;
  }
  same(got, want, key);
}

const withAurora = (sky: SkyState, aurora: SkyLight | null | undefined): SkyState => ({ ...sky, aurora });
const power = (r: Rig): Map<string, number> => new Map((r['sources'] as Array<{ id: string; p: number }>).map((s) => [s.id, s.p]));
const windowLight = (r: Rig): number => (r['points'] as Point[])[VIEW_LIGHTS.vibe.indexOf('window@vibe')]!.i;

describe('the default dusk, the evening and the morning', () => {
  it('the default dusk is as it was, in every weather and every view (but for the table lamps\' light, lowered into the gourd)', () => {
    for (const w of WEATHERS) {
      for (const v of RIG_VIEWS) {
        const key = `18.25 ${w} ${v}`;
        same(rigAt(skyAt(18.25, w), v), movedTableLamps(RECORDED[key]!), key);
      }
    }
  });

  it('the evening and the morning are main\'s in every light, but for what the night gained, by name', () => {
    const cases = [...Object.entries(RECORDED).filter(([k]) => !k.startsWith('18.25 ')), ...Object.entries(MORE)];
    expect(cases.length).toBe(35 + 180);
    for (const [key, was] of cases) {
      const [h, w, v] = key.split(' ') as [string, (typeof WEATHERS)[number], ViewId];
      const sky = skyAt(Number(h), w);
      asIntended(rigAt(sky, v), was, sky, v, key);
    }
  });
});

describe('the house turned down for the night', () => {
  it('keeps all of the lamps\' light through the day and the evening, half from one until it wakes at dawn', () => {
    for (let h = 6.5; h < 24; h += 0.25) expect(nightShare(h), `${h}`).toBe(1);
    expect(nightShare(0)).toBe(1);
    expect(nightShare(0.5)).toBeCloseTo(0.75, 6);
    for (let h = 1; h <= 5.5; h += 0.25) expect(nightShare(h), `${h}`).toBe(0.5);
    expect(nightShare(6)).toBeCloseTo(0.75, 6);
    expect(TURN_DOWN.low).toBe(0.5);
    // continuous all the way round the clock
    for (let h = 0; h < 24; h += 0.01) expect(Math.abs(nightShare(h + 0.01) - nightShare(h)), `${h}`).toBeLessThan(0.02);
  });

  it('wakes unseen on a clear morning: the lamps only go out as the day comes, never brighten first', () => {
    for (const v of ['room', 'relax', 'vibe', 'loft'] as const) {
      let prev: Map<string, number> | null = null;
      for (let i = 0; i <= 40; i++) {
        const now = power(rigAt(skyAt(5 + i * 0.05), v));
        if (prev) for (const [id, p] of now) if (id !== 'fire') expect(p, `${v} ${5 + i * 0.05} ${id}`).toBeLessThanOrEqual(prev.get(id)! + 1e-6);
        prev = now;
      }
    }
  });

  it('turns them down by the wall\'s time: from all to half over six seconds at least, at any clock and frame rate', () => {
    // the hour racing at an hour a second from 23:00 to 05:00 and resting there, and dragged at once from 22:00 to 02:00
    const runs: Array<(t: number) => number> = [(t) => Math.min(23 + t, 29), (t) => (t < 0.5 ? 22 : 2)];
    for (const hourAt of runs) {
      for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
        let s = turnDown(null, nightShare(hourAt(0)), dt);
        let prev = s.v;
        let reached = Infinity;
        for (let t = dt; t < 20; t += dt) {
          s = turnDown(s, nightShare(hourAt(t) % 24), dt);
          expect(prev - s.v, `${t}`).toBeGreaterThanOrEqual(-1e-12); // only ever down
          expect(prev - s.v, `${t}`).toBeLessThanOrEqual(0.1 * dt); // never a tenth of the range in a second
          expect(s.v).toBeGreaterThanOrEqual(0.5 - 1e-12);
          if (reached === Infinity && s.v <= 0.51) reached = t;
          prev = s.v;
        }
        expect(reached, `${dt}`).toBeGreaterThanOrEqual(TURN_SECONDS_LEAST);
        expect(reached).toBeLessThan(20);
      }
    }
    // the first frame takes it at once (a page opening at two opens turned down)
    expect(turnDown(null, 0.5, 1 / 60).v).toBe(0.5);
  });

  it('keeps its state in place, and a frame that did not happen changes nothing', () => {
    const s = turnDown(null, 1, 1 / 60);
    for (const [target, dt] of [[0.5, Number.NaN], [0.5, 0], [0.5, -1], [0.5, Infinity], [Number.NaN, 1 / 60]] as const) {
      expect(turnDown(s, target, dt)).toBe(s);
      expect(s.v, `${target} ${dt}`).toBe(1);
      expect(s.a, `${target} ${dt}`).toBe(1);
    }
    expect(turnDown(s, 0.5, 1 / 60)).toBe(s);
    expect(s.v).toBeLessThan(1);
  });

  it('halves the lamps at two in the morning and leaves the fire as it was', () => {
    for (const v of ['room', 'relax', 'vibe', 'loft'] as const) {
      const late = rigAt(skyAt(23.9), v), deep = rigAt(skyAt(2), v);
      const a = power(late), b = power(deep);
      for (const [id, p] of a) {
        if (id === 'fire') expect(b.get(id), id).toBeCloseTo(p, 5);
        else if (p > 0) expect(b.get(id)! / p, id).toBeCloseTo(0.5, 2);
      }
      // the shades still glow, a little less
      expect(deep['shades'] as number).toBeGreaterThan(0.6);
      expect(deep['shades'] as number).toBeLessThan(late['shades'] as number);
    }
  });

  it('leaves a lamp left on by day its glow at every hour, in every weather (the turning down is the night\'s)', () => {
    for (const w of WEATHERS) {
      for (let h = 0.5; h <= 10; h += 0.5) expect(rigAt(skyAt(h, w), 'vibe')['shades'] as number, `${w} ${h}`).toBeGreaterThanOrEqual(DAY_LAMP_GLOW - 1e-6);
    }
  });
});

describe('the low moon', () => {
  it('lets the low moon in at ten, strong enough to lay its panes and under its ceiling, and none at one', () => {
    const { house: H, lit } = house();
    const s22 = skyAt(22);
    rigOf(H, lit, s22, 'relax');
    expect(H.lights.sun.intensity).toBeGreaterThanOrEqual(MOON_AT_TEN_LEAST);
    expect(H.lights.sun.intensity).toBeLessThanOrEqual(MOON_MOST);
    expect(H.lights.sun.color.toArray()).toEqual([...s22.moon.colour]);
    // (dragged from ten to one, it fades over two seconds or so of wall time, then is gone)
    rigOf(H, lit, skyAt(1), 'relax', 360);
    expect(H.lights.sun.intensity).toBe(0);
    expect(rigAt(skyAt(1), 'relax')['sun']).toMatchObject({ i: 0 });
    // the old painted patch under the skylight is gone
    let patch = false;
    H.object.traverse((o: Object3D) => {
      if (o.name === 'house-moon-patch') patch = true;
    });
    expect(patch).toBe(false);
  });

  it('is never more than its ceiling, in any view or weather, and through cloud, mist, rain, snow or a storm all but none', () => {
    for (const w of WEATHERS) {
      for (let h = 19.5; h < 24; h += 0.25) {
        for (const v of ['room', 'relax', 'loft', 'vibe'] as const) {
          const i = (rigAt(skyAt(h, w), v)['sun'] as Sun).i;
          expect(i, `${w} ${h} ${v}`).toBeLessThanOrEqual(w === 'clear' ? MOON_MOST : w === 'cloudy' ? MOON_CLOUDY_MOST : MOON_WEATHER_MOST);
        }
      }
    }
  });

  it('lets a sun or a moon going behind a ridge, or coming out, take two seconds of wall time at least, at the fastest clock', () => {
    // the development clock at its fastest (an hour a second) through the moon's rise and its setting behind the far
    // ridge, the sun's going behind the west wall, and its rise over the east ridge; and the round window as the moon sets
    const runs: Array<[number, ViewId]> = [[19.9, 'relax'], [23.2, 'relax'], [16.3, 'relax'], [6, 'relax'], [23.2, 'vibe'], [19.9, 'vibe']];
    for (const [from, view] of runs) {
      for (const dt of [1 / 60, 1 / 144]) {
        const { house: H } = house();
        H.setShare(1);
        H.setViews(view, view, 0);
        let sun = -1, win = -1;
        let moved = 0;
        for (let t = 0; t < 2.5; t += dt) {
          H.light(skyAt((from + t) % 24), dt);
          const i = H.lights.sun.intensity;
          const wi = view === 'vibe' ? H.lights.points[VIEW_LIGHTS.vibe.indexOf('window@vibe')]!.intensity : 0;
          if (sun >= 0) {
            expect(Math.abs(i - sun), `${from} ${view} ${t}`).toBeLessThanOrEqual(GLASS_RATE_MOST * dt + 1e-9);
            // (the window: its moon's part at most a clear full moon's over two seconds, and the night's own as it falls)
            if (view === 'vibe' && from > 23) expect(Math.abs(wi - win), `${from} window ${t}`).toBeLessThanOrEqual(10 * dt + 1e-9);
          }
          moved = Math.max(moved, Math.abs(i - (sun < 0 ? i : sun)));
          sun = i;
          win = wi;
        }
        // (something happened in each run)
        if (view === 'relax') expect(moved, `${from}`).toBeGreaterThan(0);
      }
    }
  });

  it('keeps its shadowed light off the bench and out of the skylight, by boxes only the shadow sees, cast only by the moon', () => {
    const { house: H, lit } = house();
    const screens: Object3D[] = [];
    H.lights.root.traverse((o) => {
      if (o.name === 'house-moon-screen') screens.push(o);
    });
    expect(screens.length).toBe(2);
    H.lights.root.updateMatrixWorld(true);
    const boxes = screens.map((o) => {
      expect(o.layers.mask, 'only the shadow\'s camera sees it').toBe(1 << SHADOW_LAYER);
      expect((o as Mesh).castShadow).toBe(true);
      return new Box3().setFromObject(o);
    });
    // the bench's corner: the bench and all it holds, and its own wall to the top, inside; the hall's floor in front free
    const bench = solids().find((s) => s.name === 'bench')!;
    const inBench = boxes.find((b) => b.containsPoint({ x: 0, y: 0, z: 0 } as never))!;
    for (const p of [bench.min, bench.max, [SERVICE.x0, SERVICE.top, HALL.z0], [SERVICE.x1, SERVICE.top, HALL.z0]] as V3[]) expect(inBench.containsPoint({ x: p[0], y: p[1], z: p[2] } as never), `${p}`).toBe(true);
    expect(inBench.max.z).toBeLessThan(6.5);
    expect(inBench.max.y).toBeLessThan(LOFT);
    // the skylight's: the glass's four corners inside
    const sky = boxes.find((b) => b !== inBench)!;
    for (const x of [SKYLIGHT.x0, SKYLIGHT.x1]) for (const z of [SKYLIGHT.z0, SKYLIGHT.z1]) expect(sky.containsPoint({ x, y: roofY(z) - 0.1, z } as never), `${x} ${z}`).toBe(true);
    rigOf(H, lit, skyAt(22), 'room');
    expect(screens.every((o) => o.visible)).toBe(true);
    // cast only while the moon gives the light: not by day, not with no light, not where the house has no share
    for (const [h, v] of [[13, 'room'], [1, 'room'], [18.25, 'room'], [22, 'bench']] as const) {
      const { house: H2, lit: lit2 } = house();
      rigOf(H2, lit2, skyAt(h), v);
      H2.lights.root.traverse((o) => {
        if (o.name === 'house-moon-screen') expect(o.visible, `${h} ${v}`).toBe(false);
      });
    }
  });

  it('gives the Vibe Corner its cool answer from the round window: by night, more with the moon before it, none at dusk', () => {
    const pool = (sky: SkyState): { v: boolean; c: number[] } => {
      const { house: H, lit } = house();
      rigOf(H, lit, sky, 'vibe');
      let out = { v: false, c: [0, 0, 0] };
      H.lights.root.traverse((o) => {
        const m = o as Mesh;
        if (m.name === 'house-window-pool:window@vibe') out = { v: m.visible, c: (m.material as MeshBasicMaterial).color.toArray() };
      });
      return out;
    };
    for (const w of WEATHERS) expect(pool(skyAt(18.25, w)).v, w).toBe(false);
    const at22 = pool(skyAt(22)), at2 = pool(skyAt(2));
    expect(at22.v && at2.v).toBe(true);
    // blue toward cyan, not violet: its blue the strongest, its green well over its red; brighter with the moon up at
    // ten than at two, and never more than about half what it was
    for (const p of [at22, at2]) {
      expect(p.c[2]!).toBe(Math.max(...p.c));
      expect(p.c[1]!).toBeGreaterThan(p.c[0]! * 1.5);
    }
    expect(at22.c[2]!).toBeGreaterThan(at2.c[2]!);
    expect(at22.c[2]!).toBeLessThanOrEqual(WINDOW_POOL_MOST);
  });

  it('lets the round window\'s light fall from dusk to its night share without dipping under it, and never be half its noon by night', () => {
    expect(windowLight(rigAt(skyAt(12), 'vibe'))).toBeCloseTo(WINDOW_NOON, 6);
    for (const w of WEATHERS) {
      let prev = Infinity;
      for (let h = 18.25; h <= 20.001; h += 0.05) {
        const i = windowLight(rigAt(skyAt(h, w), 'vibe'));
        expect(i, `${w} ${h}`).toBeLessThanOrEqual(prev + 1e-6);
        prev = i;
      }
      // its night share, a quarter of its noon
      expect(prev, w).toBeCloseTo(WINDOW_NOON / 4, 6);
      for (let h = 20; h < 24; h += 0.25) {
        const i = windowLight(rigAt(skyAt(h, w), 'vibe'));
        expect(i, `${w} ${h}`).toBeGreaterThanOrEqual(prev - 1e-6);
        expect(i, `${w} ${h}`).toBeLessThanOrEqual(WINDOW_NIGHT_MOST);
      }
    }
  });
});

/** The wash's patches of a mounted house: visible, colour, where, how large. */
function washOf(H: { object: Object3D }): Map<string, { v: boolean; c: number[]; at: number[]; s: number[] }> {
  const out = new Map<string, { v: boolean; c: number[]; at: number[]; s: number[] }>();
  H.object.traverse((o) => {
    if (!o.name.startsWith('house-wash:')) return;
    const m = o as Mesh;
    out.set(o.name.slice('house-wash:'.length), { v: m.visible, c: (m.material as MeshBasicMaterial).color.toArray(), at: m.position.toArray(), s: m.scale.toArray() });
  });
  return out;
}

// (the sky's own values, read from its fill of the field on the page: strong, about half, at rest)
const STRONG: V3 = [0.02, 1, -0.08], HALF: V3 = [0.09, 0.95, -0.3], REST: V3 = [0.26, 0.49, -0.83], OVER = STRONG;
const unit = (d: V3): V3 => {
  const n = Math.hypot(...d);
  return [d[0] / n, d[1] / n, d[2] / n];
};
const lights = (strength: number, dir: V3): SkyLight => ({ dir: unit(dir), colour: [0.1, 0.8, 0.42], strength });

describe('the northern lights\' wash', () => {
  it('takes nothing from them when they are absent, null or nothing: the house exactly as without them', () => {
    const sky = skyAt(2);
    const base = rigAt(sky, 'room');
    for (const a of [undefined, null, lights(0, REST), lights(0, STRONG)]) {
      const { house: H, lit } = house();
      same(rigOf(H, lit, withAurora(sky, a), 'room'), base, `${JSON.stringify(a)}`);
      for (const [id, p] of washOf(H)) expect(p.v, id).toBe(false);
    }
  });

  it('washes under the skylight most when they stand overhead, and before the walls\' glass, faintly, in their colour', () => {
    const { house: H, lit } = house({ reducedMotion: false });
    rigOf(H, lit, withAurora(skyAt(2), lights(1, STRONG)), 'loft');
    const w = washOf(H);
    expect([...w.keys()].sort()).toEqual(['bay-east', 'bay-south', 'east-gable', 'north-east', 'skylight', 'skylight-bed']);
    for (const [id, p] of w) {
      expect(p.v, id).toBe(true);
      // faint: never more than a few hundredths of light added; their colour (green leading)
      expect(Math.max(...p.c), id).toBeLessThan(0.3);
      expect(p.c[1]!, id).toBeGreaterThan(p.c[2]!);
      expect(p.c[2]!, id).toBeGreaterThan(p.c[0]!);
    }
    // the hall's two fainter still, and near their glass (the coordinator's stills: the hall read teal-green)
    for (const id of ['east-gable', 'north-east']) expect(Math.max(...w.get(id)!.c), id).toBeLessThanOrEqual(0.04);
    expect(HALL.x1 - w.get('east-gable')!.at[0]!).toBeLessThanOrEqual(10);
    expect(w.get('north-east')!.at[2]! - HALL.z0).toBeLessThanOrEqual(5.5);
    // the skylight's: on the loft's boards under the glass, and on the daybed's top inside the bed's own footprint;
    // the strongest of them
    const sky = w.get('skylight')!, top = w.get('skylight-bed')!;
    expect(sky.at[1]).toBeCloseTo(LOFT + 0.05, 6);
    expect(sky.at[0]!).toBeLessThan(-13);
    expect(sky.at[2]!).toBeGreaterThan(18);
    expect(sky.at[2]!).toBeLessThan(34);
    const bed = houseBuild().things.find((t) => t.placement.id === 'daybed')!;
    const turned = Math.abs(Math.sin((bed.placement.yaw * Math.PI) / 180)) > 0.7;
    const half = turned ? [bed.thing.size[2] / 2, bed.thing.size[0] / 2] : [bed.thing.size[0] / 2, bed.thing.size[2] / 2];
    expect(top.at[1]!).toBeGreaterThan(LOFT + 1);
    // (the pool's rim wavers out to 1.08 of its radius)
    expect(Math.abs(top.at[0]! - bed.placement.at[0]) + top.s[0]! * 1.08).toBeLessThanOrEqual(half[0]! + 1e-6);
    expect(Math.abs(top.at[2]! - bed.placement.at[2]) + top.s[2]! * 1.08).toBeLessThanOrEqual(half[1]! + 1e-6);
    // the boards' patch beside the bed on the room's side (east, toward the loft's open edge), none of it under the bed
    expect(sky.at[0]!).toBeGreaterThan(bed.placement.at[0]);
    expect(sky.at[0]! - sky.s[0]! * 1.08).toBeGreaterThanOrEqual(bed.placement.at[0] + half[0]!);
    expect(sky.at[0]! + sky.s[0]! * 1.08).toBeLessThanOrEqual(-13);
    // a broad faint spill, fainter than the bed's top
    expect(sky.c[1]!).toBeLessThan(top.c[1]! * 0.75);
    // a touch of cool green: at most about half of what it was; cooler and less saturated than their own colour (a
    // share of the way toward the night sky's blue), and still green, not aqua
    const sat = (c: readonly number[]): number => (Math.max(...c) - Math.min(...c)) / Math.max(...c);
    const theirs = lights(1, STRONG).colour;
    for (const p of [sky, top]) {
      expect(Math.max(...p.c)).toBeLessThanOrEqual(WASH_SKY_MOST);
      expect(sat(p.c)).toBeLessThan(sat(theirs));
      expect(p.c[2]! / p.c[1]!).toBeGreaterThan(theirs[2] / theirs[1] + 0.1);
      expect(p.c[2]!).toBeLessThan(p.c[1]! * 0.85);
    }
    for (const [id, p] of w) if (!id.startsWith('skylight')) expect(p.c[1]!, id).toBeLessThan(top.c[1]!);
    // leaning toward the north-east and lower, the skylight's share falls and the north window's rises
    rigOf(H, lit, withAurora(skyAt(2), lights(1, HALF)), 'loft');
    const h = washOf(H);
    expect(h.get('skylight')!.c[1]!).toBeLessThan(sky.c[1]!);
    // in the same places, whatever their lean
    expect(h.get('skylight')!.at).toEqual(sky.at);
    expect(h.get('skylight-bed')!.at).toEqual(top.at);
    expect(h.get('north-east')!.c[1]!).toBeGreaterThan(w.get('north-east')!.c[1]!);
    // and its pool reaches further in from the north wall
    expect(h.get('north-east')!.at[2]!).toBeGreaterThan(w.get('north-east')!.at[2]!);
    // every wall's pool lies inside its glass, whatever their lean
    for (const dir of [STRONG, HALF, REST, [1, 0.2, 0] as V3, [0, 0.2, 1] as V3, [0, 0.2, -1] as V3]) {
      rigOf(H, lit, withAurora(skyAt(2), lights(1, dir)), 'loft');
      H.object.traverse((o) => {
        const g = WALL_GLASS.find((x) => o.name === `house-wash:${x.name}`);
        if (!g || !o.visible) return;
        const east = g.normal[0] !== 0, sign = east ? g.normal[0] : g.normal[2];
        const reach = east ? o.position.x + sign * o.scale.x : o.position.z + sign * o.scale.z;
        expect(sign * (g.line - reach), `${g.name} ${dir}`).toBeGreaterThan(0.3);
      });
    }
  });

  it('follows their strength and adds no movement of its own', () => {
    const { house: H, lit } = house({ reducedMotion: false });
    const sky = skyAt(2);
    let prev: Map<string, { v: boolean; c: number[]; at: number[] }> | null = null;
    // their strength as the sky gives it (never more than a tenth of its range a second), the direction held
    for (let t = 0, k = 0.01; t < 12; t += 1 / 60, k = Math.min(1, k + 0.08 / 60)) {
      rigOf(H, lit, withAurora(sky, lights(k, STRONG)), 'relax', 1);
      const now = washOf(H);
      for (const [id, p] of now) {
        if (!p.v) continue;
        // linear in their strength: the same colour per unit of strength every frame, in the same place
        const per = p.c.map((x) => x / k);
        if (prev?.get(id)?.v) {
          const q = prev.get(id)!;
          const k0 = k - 0.08 / 60;
          q.c.forEach((x, i) => expect(x / k0, `${id} ${t}`).toBeCloseTo(per[i]!, 6));
          expect(q.at, id).toEqual(p.at);
        }
      }
      prev = now;
    }
  });

  it('along the sky\'s own path (rising from rest to overhead) the skylight\'s patches never move and, once on, stay on', () => {
    for (const reducedMotion of [false, true]) {
      const { house: H, lit } = house({ reducedMotion });
      const seen = new Map<string, number[]>();
      let on = false;
      for (let i = 1; i <= 40; i++) {
        const s = i / 40, u = Math.min(1, s * 2), v = Math.max(0, s * 2 - 1);
        const dir = [0, 1, 2].map((j) => (s < 0.5 ? REST[j]! + (HALF[j]! - REST[j]!) * u : HALF[j]! + (OVER[j]! - HALF[j]!) * v)) as unknown as V3;
        rigOf(H, lit, withAurora(skyAt(2), lights(s, dir)), 'loft', 1);
        for (const [id, p] of washOf(H)) {
          if (id === 'skylight') {
            if (on) expect(p.v, `${s}`).toBe(true);
            on ||= p.v;
          }
          if (!p.v) continue;
          // the skylight's patches always, and under reduced motion every patch, keep one place
          if (id.startsWith('skylight') || reducedMotion) {
            if (seen.has(id)) expect(p.at, `${id} ${s}`).toEqual(seen.get(id));
            else seen.set(id, p.at);
          }
        }
      }
      expect(on).toBe(true);
      expect(seen.size).toBe(reducedMotion ? 6 : 2);
    }
  });

  it('is nothing at the default dusk and by day, as the sky gives them there', () => {
    for (const [hour, w] of [[18.25, 'clear'], [13, 'clear'], [2, 'storm']] as const) {
      const { house: H, lit } = house();
      rigOf(H, lit, withAurora(skyAt(hour, w), lights(0, REST)), 'room');
      for (const [id, p] of washOf(H)) expect(p.v, `${hour} ${w} ${id}`).toBe(false);
    }
  });
});
