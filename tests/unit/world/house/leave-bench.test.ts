import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { VIEWS } from '../../../../src/workshop/view/world/contract.ts';
import { releaseOnLeave } from '../../../../src/dev-pages/world/leave-bench.ts';
import { Gestures, type Command, type GestureWorld, type PointerKind, type Role, type Sample, type Target } from '../../../../src/workshop/input/gesture.ts';
import type { Id, Intent, Vec3 } from '../../../../src/workshop/sim/types.ts';

/** A flat bench with one crate (a disc at 100,100, radius 30 px) and one mouth; x px is world x / 100, y px world z / 100. */
function bench() {
  const things: { id: Id; role: Role; x: number; y: number; r: number }[] = [
    { id: 'crate', role: 'part', x: 100, y: 100, r: 30 },
    { id: 'mouth', role: 'mouth', x: 400, y: 100, r: 40 },
  ];
  const world = {
    get bracketed() {
      return false;
    },
    at(x: number, y: number, _kind: PointerKind, exclude: Id | null, holding: unknown = null): Target {
      for (const t of things) {
        if (t.id === exclude || (t.role === 'mouth' && !holding)) continue;
        if (Math.hypot(x - t.x, y - t.y) <= t.r) return { id: t.id, role: t.role, point: [x / 100, 0.3, y / 100] };
      }
      return { id: null, role: 'none', point: [x / 100, 0, y / 100] };
    },
    beginCarry() {},
    carryTarget: (x: number, y: number): Vec3 => [x / 100, 0.5, y / 100],
    spot: (x: number, y: number): Vec3 => [x / 100, 0, y / 100],
    endCarry() {},
    usable: () => ['crate'],
    destinations: () => ['mouth'],
    where: (id: Id): Vec3 | null => {
      const t = things.find((k) => k.id === id);
      return t ? [t.x / 100, 0.2, t.y / 100] : null;
    },
    role: (id: Id): Role => things.find((k) => k.id === id)?.role ?? 'none',
  } satisfies GestureWorld;
  const g = new Gestures(world);
  const intents: Intent[] = [];
  const run = (cs: Command[]): void => {
    for (const c of cs) if (c.type === 'intent' && c.intent.type !== 'carry' && c.intent.type !== 'hover') intents.push(c.intent);
  };
  // the bench's input as the page reaches it: a key, then what it asked for at once (input/dom.ts's `key`)
  const keys: string[] = [];
  const input = {
    key(k: string, t = 0): boolean {
      keys.push(k);
      const used = g.key(k, t);
      run(g.drain());
      return used;
    },
  };
  let t = 0;
  const s = (x: number, y: number, dt = 16): Sample => ({ id: 1, kind: 'mouse', x, y, t: (t += dt), button: 0 });
  return { g, input, intents, keys, s, drain: () => run(g.drain()) };
}

describe('leaving the bench\'s view', () => {
  it('lets go of what the bench holds exactly when the page leaves the bench for another view', () => {
    for (const from of VIEWS) {
      for (const to of VIEWS) {
        const calls: number[] = [];
        const keys: string[] = [];
        const did = releaseOnLeave(from, to, { cancelAll: (t) => calls.push(t), held: { id: 'crate' } }, { key: (k) => (keys.push(k), true) }, 42);
        const want = from === 'bench' && to !== 'bench';
        expect(did, `${from} -> ${to}`).toBe(want);
        expect(calls, `${from} -> ${to}`).toEqual(want ? [42] : []);
        expect(keys, `${from} -> ${to}`).toEqual(want ? ['Escape'] : []);
      }
    }
  });

  it('a part carried by a drag: the pointer is cancelled and it is let go; no key is sent', () => {
    const b = bench();
    b.g.down(b.s(100, 100));
    for (let i = 1; i <= 6; i++) b.g.move(b.s(100 + i * 12, 100));
    b.drain();
    expect(b.g.held).toMatchObject({ id: 'crate', tap: false });
    releaseOnLeave('bench', 'vibe', b.g, b.input, 500);
    b.drain();
    expect(b.g.held).toBeNull();
    expect(b.intents.at(-1)).toMatchObject({ type: 'release' });
    expect(b.keys).toEqual([]);
  });

  it('a part taken by a tap (no pointer down) is let go where it is, as Escape lets it go', () => {
    const b = bench();
    b.g.down(b.s(100, 100));
    b.g.up(b.s(101, 100));
    b.drain();
    expect(b.g.held).toMatchObject({ id: 'crate', tap: true });
    releaseOnLeave('bench', 'relax', b.g, b.input, 500);
    expect(b.g.held).toBeNull();
    expect(b.keys).toEqual(['Escape']);
    expect(b.intents.at(-1)).toEqual({ type: 'release', velocity: [0, 0, 0] });
  });

  it('a part held by the keys (Enter on it) is let go the same way, and the stage keeps no hold', () => {
    const b = bench();
    b.input.key('Tab');
    expect(b.g.focused).toBe('crate');
    b.input.key('Enter');
    expect(b.g.keyHold).not.toBeNull();
    b.keys.length = 0;
    releaseOnLeave('bench', 'loft', b.g, b.input, 500);
    expect(b.g.held).toBeNull();
    expect(b.g.keyHold).toBeNull();
    expect(b.keys).toEqual(['Escape']);
    expect(b.intents.at(-1)).toEqual({ type: 'release', velocity: [0, 0, 0] });
  });

  it('with nothing held no Escape is sent (an Escape with nothing held would give the bench\'s view back)', () => {
    const b = bench();
    releaseOnLeave('bench', 'room', b.g, b.input, 500);
    expect(b.keys).toEqual([]);
    expect(b.intents).toEqual([]);
  });

  it('is called by the page\'s go, before any travel, cut or dissolve, with the bench\'s own gestures and input', () => {
    const src = readFileSync(new URL('../../../../src/dev-pages/world/main.ts', import.meta.url), 'utf8');
    const go = src.slice(src.indexOf('function go('), src.indexOf('// ---- input'));
    const release = go.indexOf('releaseOnLeave(');
    expect(release).toBeGreaterThan(0);
    expect(go.slice(release, release + 80)).toMatch(/\bws!?\.gestures, ws!?\.input\b/);
    for (const how of ["how === 'travel'", "how === 'dissolve'", 'arrive(to)']) expect(go.indexOf(how), how).toBeGreaterThan(release);
  });
});
