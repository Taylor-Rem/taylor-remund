// The house at night (WD1c): the default dusk and the evening's lamps held against the values recorded on main before
// it (rig-before-night.json, by rig-snapshot.ts), the lamps turned down after midnight by the hour and the wall's time,
// the low moon's light through the glass, the northern lights' faint wash, and the round window's cool answer.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Mesh, MeshBasicMaterial, Object3D } from 'three';
import { WEATHERS, type SkyLight, type SkyState, type V3 } from '../../../../src/workshop/view/world/contract.ts';
import { SKY_LIGHT, TURN_DOWN, TURN_EASE, nightShare, turnDown, type Turned } from '../../../../src/workshop/view/world/house/light.ts';
import { WALL_GLASS } from '../../../../src/workshop/view/world/house/wash.ts';
import { LOFT } from '../../../../src/workshop/view/world/house/layout.ts';
import { RIG_VIEWS, house, rigAt, rigOf, skyAt } from './rig-snapshot.ts';

const RECORDED = JSON.parse(readFileSync(new URL('./rig-before-night.json', import.meta.url), 'utf8')) as Record<string, Record<string, unknown>>;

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
function movedTableLamps(rec: Record<string, unknown>): Record<string, unknown> {
  const { house: H } = house();
  const was = H.lights.sources.filter((s) => s.id.startsWith('tableLamp')).map((s) => [s.at.x, s.at.y + TABLE_LAMP_DROP, s.at.z]);
  const points = (rec['points'] as Array<{ at: number[] }>).map((p) => {
    const hit = was.find((w) => Math.abs(w[0]! - p.at[0]!) < 1e-5 && Math.abs(w[1]! - p.at[1]!) < 1e-5 && Math.abs(w[2]! - p.at[2]!) < 1e-5);
    return hit ? { ...p, at: [p.at[0]!, Math.round((p.at[1]! - TABLE_LAMP_DROP) * 1e6) / 1e6, p.at[2]!] } : p;
  });
  return { ...rec, points };
}

const withAurora = (sky: SkyState, aurora: SkyLight | null | undefined): SkyState => ({ ...sky, aurora });

describe('the default dusk and the evening', () => {
  it('the default dusk is as it was, in every weather and every view (but for the table lamps\' light, lowered into the gourd)', () => {
    for (const w of WEATHERS) {
      for (const v of RIG_VIEWS) {
        const key = `18.25 ${w} ${v}`;
        same(rigAt(skyAt(18.25, w), v), movedTableLamps(RECORDED[key]!), key);
      }
    }
  });

  it('the evening\'s lamps, pools, shades and hemisphere are as they were until midnight', () => {
    for (const h of [19, 20, 21, 22, 23, 23.5, 23.9]) {
      for (const v of RIG_VIEWS) {
        const key = `${h} clear ${v}`;
        const now = rigAt(skyAt(h), v);
        const was = RECORDED[key]!;
        for (const k of ['sources', 'pools', 'shades', 'setLit', 'ambient']) same(now[k], was[k], `${key} ${k}`);
      }
    }
  });
});

describe('the house turned down for the night', () => {
  it('keeps all of the lamps\' light through the evening, half from one until the morning, all again by ten', () => {
    for (let h = 10; h < 24; h += 0.25) expect(nightShare(h), `${h}`).toBe(1);
    expect(nightShare(0)).toBe(1);
    expect(nightShare(0.5)).toBeCloseTo(0.75, 6);
    for (let h = TURN_DOWN.to; h <= TURN_DOWN.back; h += 0.25) expect(nightShare(h), `${h}`).toBe(TURN_DOWN.low);
    expect(TURN_DOWN.low).toBe(0.5);
    // continuous all the way round the clock
    for (let h = 0; h < 24; h += 0.01) expect(Math.abs(nightShare(h + 0.01) - nightShare(h)), `${h}`).toBeLessThan(0.02);
  });

  it('turns them down by the wall\'s time: one slow change at any clock, never a step, never past its target', () => {
    // the hour racing at an hour a second from 23:00 to 05:00 and resting there, and dragged at once from 22:00 to 02:00
    const runs: Array<(t: number) => number> = [(t) => Math.min(23 + t, 29), (t) => (t < 0.5 ? 22 : 2)];
    for (const hourAt of runs) {
      for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
        let s: Turned | null = null;
        let prev = -1;
        let reached = Infinity;
        for (let t = 0; t < 20; t += dt) {
          s = turnDown(s, nightShare(hourAt(t) % 24), dt);
          if (prev >= 0) {
            expect(prev - s.v, `${t}`).toBeGreaterThanOrEqual(-1e-12); // only ever down
            expect(prev - s.v, `${t}`).toBeLessThanOrEqual(TURN_EASE.rate * dt + 1e-12);
          }
          expect(s.v).toBeGreaterThanOrEqual(TURN_DOWN.low - 1e-12);
          if (reached === Infinity && s.v < TURN_DOWN.low + 0.02) reached = t;
          prev = s.v;
        }
        // (from all of it to half takes at least the rate's own time, and is over within twenty seconds)
        expect(reached, `${dt}`).toBeGreaterThan((1 - TURN_DOWN.low - 0.02) / TURN_EASE.rate);
        expect(reached).toBeLessThan(20);
      }
    }
    // the first frame takes it at once (a page opening at two opens turned down)
    expect(turnDown(null, 0.5, 1 / 60).v).toBe(0.5);
  });

  it('halves the lamps at two in the morning and leaves the fire as it was', () => {
    for (const v of ['room', 'relax', 'vibe', 'loft'] as const) {
      const late = rigAt(skyAt(23.9), v), deep = rigAt(skyAt(2), v);
      const power = (r: Record<string, unknown>): Map<string, number> => new Map((r['sources'] as Array<{ id: string; p: number }>).map((s) => [s.id, s.p]));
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
});

describe('the low moon', () => {
  it('lets the low moon in at ten, strong enough to lay its panes across the floors, and none at one', () => {
    const { house: H, lit } = house();
    rigOf(H, lit, skyAt(22), 'relax');
    const s22 = skyAt(22);
    expect(s22.moon.strength).toBeGreaterThan(0.3);
    expect(H.lights.sun.intensity).toBeCloseTo(s22.moon.strength * SKY_LIGHT.moon * Math.min(1, s22.moon.dir[1] * 8), 5);
    expect(H.lights.sun.color.toArray()).toEqual([...s22.moon.colour]);
    rigOf(H, lit, skyAt(1), 'relax');
    expect(H.lights.sun.intensity).toBe(0);
    // the old painted patch under the skylight is gone: the low moon never reaches the bed through it
    let patch = false;
    H.object.traverse((o: Object3D) => {
      if (o.name === 'house-moon-patch') patch = true;
    });
    expect(patch).toBe(false);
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
    // blue: its blue the strongest; brighter with the moon up at ten than at two
    for (const p of [at22, at2]) expect(p.c[2]!).toBeGreaterThan(Math.max(p.c[0]!, p.c[1]!));
    expect(at22.c[2]!).toBeGreaterThan(at2.c[2]!);
  });
});

/** The wash's patches of a mounted house: visible, colour, where. */
function washOf(H: { object: Object3D }): Map<string, { v: boolean; c: number[]; at: number[] }> {
  const out = new Map<string, { v: boolean; c: number[]; at: number[] }>();
  H.object.traverse((o) => {
    if (!o.name.startsWith('house-wash:')) return;
    const m = o as Mesh;
    out.set(o.name.slice('house-wash:'.length), { v: m.visible, c: (m.material as MeshBasicMaterial).color.toArray(), at: m.position.toArray() });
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
    expect([...w.keys()].sort()).toEqual(['bay-east', 'bay-south', 'east-gable', 'north-east', 'skylight']);
    for (const [id, p] of w) {
      expect(p.v, id).toBe(true);
      // faint: never more than a few hundredths of light added; their colour (green leading)
      expect(Math.max(...p.c), id).toBeLessThan(0.3);
      expect(p.c[1]!, id).toBeGreaterThan(p.c[2]!);
      expect(p.c[2]!, id).toBeGreaterThan(p.c[0]!);
    }
    // the skylight's on the loft, under the glass; the strongest of them
    const sky = w.get('skylight')!;
    expect(sky.at[0]!).toBeLessThan(-13);
    expect(sky.at[2]!).toBeGreaterThan(18);
    expect(sky.at[2]!).toBeLessThan(34);
    for (const [id, p] of w) if (id !== 'skylight') expect(p.c[1]!, id).toBeLessThan(sky.c[1]!);
    // leaning toward the north-east and lower, the skylight's share falls and the north window's rises
    rigOf(H, lit, withAurora(skyAt(2), lights(1, HALF)), 'loft');
    const h = washOf(H);
    expect(h.get('skylight')!.c[1]!).toBeLessThan(sky.c[1]!);
    // in the same place: the daybed's top under the glass, whatever their lean
    expect(h.get('skylight')!.at).toEqual(sky.at);
    expect(sky.at[1]!).toBeGreaterThan(LOFT + 1);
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

  it('along the sky\'s own path (rising from rest to overhead) the skylight\'s patch never moves and, once on, stays on', () => {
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
          // the skylight's patch always, and under reduced motion every patch, keeps one place
          if (id === 'skylight' || reducedMotion) {
            if (seen.has(id)) expect(p.at, `${id} ${s}`).toEqual(seen.get(id));
            else seen.set(id, p.at);
          }
        }
      }
      expect(on).toBe(true);
      expect(seen.size).toBe(reducedMotion ? 5 : 1);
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
