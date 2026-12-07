// /dev/world/'s free roam (src/dev-pages/world/free.ts): the camera's stepping as plain code, its address, where it
// takes its lights and how much of the bench it hears; and that flying off lets go of what the bench holds.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BENCH_EAR, FREE, STILL, benchHeardAt, decode, direction, encode, fromPose, inputOf, lensBy, look, nearestPlace, step, toPose, wheelSpeed, type FreeInput, type FreeState,
} from '../../../../src/dev-pages/world/free.ts';
import { releaseOnLeave } from '../../../../src/dev-pages/world/leave-bench.ts';
import { POSES } from '../../../../src/workshop/view/world/house/views.ts';

const at = (pos: [number, number, number], yaw = 0, pitch = 0): FreeState => ({ pos, yaw, pitch, fov: 60, vel: [0, 0, 0], speed: 10 });
const keys = (...codes: string[]): FreeInput => inputOf(new Set(codes), { shift: false, alt: false });
const run = (s0: FreeState, i: FreeInput, seconds: number, fps: number): FreeState => {
  let s = s0;
  const n = Math.round(seconds * fps);
  for (let k = 0; k < n; k++) s = step(s, i, 1 / fps);
  return s;
};

describe('free roam: flying', () => {
  it('W moves along the view, S back, A and D to the sides, E and Q up and down the world', () => {
    const s0 = at([0, 0, 0]);
    expect(run(s0, keys('KeyW'), 1, 60).pos[2]).toBeLessThan(-8); // yaw 0 looks toward -z
    expect(run(s0, keys('KeyS'), 1, 60).pos[2]).toBeGreaterThan(8);
    expect(run(s0, keys('KeyD'), 1, 60).pos[0]).toBeGreaterThan(8);
    expect(run(s0, keys('KeyA'), 1, 60).pos[0]).toBeLessThan(-8);
    expect(run(s0, keys('KeyE'), 1, 60).pos[1]).toBeGreaterThan(8);
    expect(run(s0, keys('KeyQ'), 1, 60).pos[1]).toBeLessThan(-8);
    // looking up, W climbs (one flies where one looks); turned left a quarter, W goes toward -x
    expect(run(at([0, 0, 0], 0, 45), keys('KeyW'), 1, 60).pos[1]).toBeGreaterThan(5);
    expect(run(at([0, 0, 0], 90), keys('KeyW'), 1, 60).pos[0]).toBeLessThan(-8);
    // diagonals are no faster than straight
    const d = run(s0, keys('KeyW', 'KeyD'), 1, 60).pos;
    expect(Math.hypot(d[0], d[2])).toBeCloseTo(Math.hypot(run(s0, keys('KeyW'), 1, 60).pos[2]), 6);
  });

  it('eases in and out: it starts gently and coasts a little after the key is let go', () => {
    const s0 = at([0, 0, 0]);
    const first = step(s0, keys('KeyW'), 1 / 60);
    expect(-first.pos[2]).toBeLessThan((10 / 60) * 0.1);
    const going = run(s0, keys('KeyW'), 1, 60);
    const after = run(going, STILL, 1, 60);
    expect(after.pos[2]).toBeLessThan(going.pos[2] - 0.5);
    expect(Math.hypot(...after.vel)).toBeLessThan(0.01);
  });

  it('draws the same path at 30 and at 120 frames a second', () => {
    const s0 = at([3, 2, 1], 30, -10);
    for (const i of [keys('KeyW'), keys('KeyW', 'KeyD', 'KeyE'), keys('KeyS', 'KeyA')]) {
      const a = run(run(s0, i, 1.5, 30), STILL, 0.5, 30);
      const b = run(run(s0, i, 1.5, 120), STILL, 0.5, 120);
      for (let k = 0; k < 3; k++) expect(a.pos[k]).toBeCloseTo(b.pos[k]!, 9);
    }
    // the arrows turn at the same rate either way, and the lens keys
    const t30 = run(s0, keys('ArrowLeft', 'ArrowUp', 'Equal'), 0.5, 30), t120 = run(s0, keys('ArrowLeft', 'ArrowUp', 'Equal'), 0.5, 120);
    expect(t30.yaw).toBeCloseTo(t120.yaw, 9);
    expect(t30.pitch).toBeCloseTo(t120.pitch, 9);
    expect(t30.fov).toBeCloseTo(t120.fov, 9);
    expect(t30.yaw).toBeCloseTo(30 + FREE.turn * 0.5, 6);
  });

  it('Shift goes faster and Alt slower', () => {
    const s0 = at([0, 0, 0]);
    const plain = -run(s0, keys('KeyW'), 1, 60).pos[2];
    const fast = -run(s0, inputOf(new Set(['KeyW']), { shift: true, alt: false }), 1, 60).pos[2];
    const slow = -run(s0, inputOf(new Set(['KeyW']), { shift: false, alt: true }), 1, 60).pos[2];
    expect(fast / plain).toBeCloseTo(FREE.fast, 6);
    expect(slow / plain).toBeCloseTo(FREE.slow, 6);
  });

  it('is held in its box round the house, and stops against its side', () => {
    const far = run(at([0, 0, 0]), keys('KeyW'), 60, 60);
    expect(far.pos[2]).toBe(FREE.box.min[2]);
    expect(far.vel[2]).toBe(0);
    const high = run(at([0, 0, 0]), keys('KeyE'), 60, 60);
    expect(high.pos[1]).toBe(FREE.box.max[1]);
    // sliding along the side still moves
    const slide = run(far, keys('KeyW', 'KeyD'), 1, 60);
    expect(slide.pos[0]).toBeGreaterThan(far.pos[0] + 3);
    expect(slide.pos[2]).toBe(FREE.box.min[2]);
  });

  it('looks round with no limit but the pitch, held just short of straight up and down', () => {
    const s = at([0, 0, 0]);
    expect(look(s, 0, 1000).pitch).toBe(FREE.pitch);
    expect(look(s, 0, -1000).pitch).toBe(-FREE.pitch);
    expect(FREE.pitch).toBeLessThan(90);
    expect(Math.abs(look(s, 720 + 30, 0).yaw - 30)).toBeLessThan(1e-9);
    expect(run(s, keys('ArrowUp'), 10, 60).pitch).toBe(FREE.pitch);
  });

  it('the wheel changes the speed (away faster), the lens keys and a pinch the lens, each in its range', () => {
    const s = at([0, 0, 0]);
    expect(wheelSpeed(s, -100).speed).toBeGreaterThan(s.speed);
    expect(wheelSpeed(s, 100).speed).toBeLessThan(s.speed);
    expect(wheelSpeed(s, -1e6).speed).toBe(FREE.speed.max);
    expect(wheelSpeed(s, 1e6).speed).toBe(FREE.speed.min);
    expect(lensBy(s, 2).fov).toBe(30);
    expect(lensBy(s, 1e6).fov).toBe(FREE.fov.min);
    expect(lensBy(s, 1e-6).fov).toBe(FREE.fov.max);
    expect(run(s, keys('Minus'), 1, 60).fov).toBeGreaterThan(s.fov);
  });

  it('begins from any pose with the same look, and gives one back', () => {
    for (const v of ['room', 'relax', 'loft', 'bench'] as const) {
      const p = POSES[v];
      const s = fromPose(p);
      const d = direction(s.yaw, s.pitch);
      const want = [p.target[0] - p.pos[0], p.target[1] - p.pos[1], p.target[2] - p.pos[2]];
      const n = Math.hypot(...want);
      for (let k = 0; k < 3; k++) expect(d[k]).toBeCloseTo(want[k]! / n, 6);
      expect(s.fov).toBe(p.fov);
      const back = toPose(s);
      expect(back.pos).toEqual(p.pos);
      expect(back.fov).toBe(p.fov);
    }
  });
});

describe('free roam: the address', () => {
  it('carries the pose and comes back to it', () => {
    const s = { pos: [12.345, -3.21, 40.5] as [number, number, number], yaw: -123.46, pitch: 12.34, fov: 55.56 };
    const text = encode(s);
    expect(text).toBe('12.35,-3.21,40.5,-123.5,12.3,55.6');
    const back = decode(text)!;
    expect(back.pos).toEqual([12.35, -3.21, 40.5]);
    expect(back.yaw).toBeCloseTo(-123.5, 9);
    expect(back.pitch).toBeCloseTo(12.3, 9);
    expect(back.fov).toBeCloseTo(55.6, 9);
    expect(encode(back)).toBe(text);
  });

  it('says nothing for an address that does not carry one, and holds an odd one in the box and the limits', () => {
    for (const bad of [null, '', '1,2,3', '1,2,3,4,5,x', '1,2,3,4,5,6,7']) expect(decode(bad), String(bad)).toBeNull();
    const odd = decode('1e6,-1e6,0,370,95,500')!;
    expect(odd.pos).toEqual([FREE.box.max[0], FREE.box.min[1], 0]);
    expect(odd.yaw).toBeCloseTo(10, 9);
    expect(odd.pitch).toBe(FREE.pitch);
    expect(odd.fov).toBe(FREE.fov.max);
  });
});

describe('free roam: where one is', () => {
  it('takes the lights of the nearest place, and keeps the one it has until another is nearer by a margin', () => {
    expect(nearestPlace([39, -1, 21])).toBe('relax');
    expect(nearestPlace([10, 0.5, 15])).toBe('room');
    expect(nearestPlace([-20, 15.6, 36])).toBe('vibe');
    expect(nearestPlace([-19.5, 15.6, 22])).toBe('loft');
    expect(nearestPlace([0, 2, 2])).toBe('bench');
    // halfway between the loft's bed and the corner: whichever it had
    expect(nearestPlace([-19.75, 15.6, 29.2], 'vibe')).toBe('vibe');
    expect(nearestPlace([-19.75, 15.6, 29.2], 'loft')).toBe('loft');
  });

  it('hears the bench in full where its view stands, 24 dB down at the room\'s rail, and nothing from the far rooms', () => {
    expect(benchHeardAt(POSES.bench.pos)).toBe(1);
    expect(benchHeardAt(POSES.bench.target)).toBe(1);
    expect(20 * Math.log10(benchHeardAt(POSES.room.pos))).toBeCloseTo(-24, 0);
    expect(benchHeardAt(POSES.relax.pos)).toBe(0);
    expect(benchHeardAt([39, -1, 21])).toBe(0);
    expect(benchHeardAt(POSES.vibe.pos)).toBeLessThan(0.03);
    expect(benchHeardAt(POSES.loft.pos)).toBeLessThan(0.03);
    // falling steadily with the distance
    let last = 1;
    for (let x = 0; x <= 40; x += 1) {
      const h = benchHeardAt([x, 10, 15]);
      expect(h).toBeLessThanOrEqual(last + 1e-12);
      last = h;
    }
    expect(BENCH_EAR.full).toBeLessThan(BENCH_EAR.quiet);
  });
});

describe('free roam and the bench', () => {
  it('flying off from the bench\'s view lets go of what the bench holds; from another view it touches nothing', () => {
    const calls: string[] = [];
    const g = { cancelAll: () => calls.push('cancel'), held: { id: 'crate' } };
    const input = { key: (k: string) => (calls.push(k), true) };
    expect(releaseOnLeave('bench', 'free', g, input, 1)).toBe(true);
    expect(calls).toEqual(['cancel', 'Escape']);
    calls.length = 0;
    for (const v of ['room', 'vibe', 'relax', 'loft'] as const) expect(releaseOnLeave(v, 'free', g, input, 1)).toBe(false);
    expect(calls).toEqual([]);
  });

  it('the page lets go of the bench on entering free roam, keeps the veil over it, and leaves through a view\'s own way', () => {
    const src = readFileSync(new URL('../../../../src/dev-pages/world/main.ts', import.meta.url), 'utf8');
    const enter = src.slice(src.indexOf('function enterFree('), src.indexOf('function leaveFree('));
    expect(enter).toMatch(/releaseOnLeave\(view, 'free', ws!?\.gestures, ws!?\.input/);
    expect(enter).toMatch(/veil\.style\.display = 'block'/);
    expect(enter.indexOf('releaseOnLeave(')).toBeLessThan(enter.indexOf('free = start'));
    // a view's button or number leaves free roam by go(): its travel, or a dissolve where the path would cross the house
    const go = src.slice(src.indexOf('function go('), src.indexOf('function stopDrag('));
    expect(go).toMatch(/if \(free\) \{\s*leaveFree\(\);/);
    expect(go).toMatch(/how = 'dissolve'/);
    // nothing stored
    expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB/);
  });
});
