// The outside keeps its side of the contract (contract.ts `Outside`) where no graphics card is needed: `ready` always
// settles (on dispose, and with the sky alone when the land's worker fails or says nothing), nothing is made after
// dispose, and a pane's water runs toward `-(normal × along)`: a skylight's pools at its low edge.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera, ShaderMaterial, Vector3, type WebGLRenderer } from 'three';
import type { PaneSpec } from '../../../../src/workshop/view/world/contract.ts';
import { createOutside } from '../../../../src/workshop/view/world/sky/index.ts';
import { paneAxes } from '../../../../src/workshop/view/world/materials/sky-glass.ts';
import { fogDistance, hazeOf } from '../../../../src/workshop/view/world/sky/glsl.ts';

// enough of a renderer for everything before the land is painted
const renderer = { domElement: undefined, getPixelRatio: () => 1 } as unknown as WebGLRenderer;
const pane: PaneSpec = { id: 'p', centre: [0, 2, 0], normal: [0, 0, 1], along: [1, 0, 0], width: 2, height: 3, kind: 'wall' };
const make = (): ReturnType<typeof createOutside> => createOutside({ renderer, panes: [pane], eye: [9, 2.2, 12], reducedMotion: false });

/** A worker that fails as it loads, or one that never answers. */
function fakeWorker(mode: 'fails' | 'silent'): void {
  class W {
    onmessage: ((e: MessageEvent) => void) | null = null;
    onerror: ((e: { message: string; preventDefault(): void }) => void) | null = null;
    onmessageerror: (() => void) | null = null;
    terminated = false;
    constructor() {
      if (mode === 'fails') setTimeout(() => this.onerror?.({ message: 'no such module', preventDefault: () => {} }), 0);
    }
    postMessage(): void {}
    terminate(): void {
      this.terminated = true;
    }
  }
  vi.stubGlobal('Worker', W);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('ready always settles', () => {
  it('resolves on a dispose that comes before the land, and nothing is baked after', async () => {
    const o = make();
    o.dispose();
    await expect(o.ready).resolves.toBeUndefined();
  });

  it('resolves with the sky alone, and says so, when the worker fails', async () => {
    fakeWorker('fails');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const o = make();
    await expect(o.ready).resolves.toBeUndefined();
    expect(warn.mock.calls.some((c) => String(c[0]).includes('sky alone'))).toBe(true);
    o.dispose();
  });

  it('resolves with the sky alone when a worker says nothing for too long', async () => {
    vi.useFakeTimers();
    fakeWorker('silent');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const o = make();
    let settled = false;
    void o.ready.then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(10000);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(200000);
    expect(settled).toBe(true);
    expect(warn.mock.calls.some((c) => String(c[0]).includes('sky alone'))).toBe(true);
    o.dispose();
  });
});

describe('after dispose', () => {
  it('set, update and glass do nothing and make nothing', () => {
    const o = make();
    const cam = new PerspectiveCamera(50, 1, 0.1, 3000);
    const before = o.update(0.016, cam);
    const g = o.glass(pane);
    expect(g).toBeInstanceOf(ShaderMaterial);
    o.dispose();
    o.set({ hour: 3, weather: 'storm' });
    const after = o.update(0.016, cam);
    expect(after).toEqual(before);
    // the pane it had is handed back as it was; a new one gets no new material
    expect(o.glass(pane)).toBe(g);
    expect(o.glass({ ...pane, id: 'q' })).not.toBeInstanceOf(ShaderMaterial);
  });
});

describe('the camera on a rig', () => {
  it('centres the dome on the camera in the world, not on its place in its parent', () => {
    const o = make();
    const rig = new PerspectiveCamera();
    const cam = new PerspectiveCamera(50, 1, 0.1, 3000);
    rig.position.set(10, 0, 4);
    rig.add(cam);
    cam.position.set(1, 2, 3);
    o.update(0.016, cam);
    const dome = o.object.children[0]!;
    expect(dome.position.toArray()).toEqual([11, 2, 7]);
    o.dispose();
  });
});

describe('which way water runs on a pane', () => {
  it('a wall pane and a round one: up is straight up, and water runs down', () => {
    expect(paneAxes(pane).up.toArray().map((x) => Math.round(x * 1e6) / 1e6)).toEqual([0, 1, 0]);
    const round: PaneSpec = { ...pane, id: 'r', normal: [0, 0, 1], along: [1, 0, 0], kind: 'round' };
    expect(paneAxes(round).up.y).toBeCloseTo(1, 6);
  });

  it('a skylight whose normal × along runs up the slope pools at its low edge', () => {
    // pitched 20 degrees toward the east, its width along north-south (the sky page's skylight)
    const p = (20 * Math.PI) / 180;
    const sky: PaneSpec = { id: 's', centre: [9, 12, 12], normal: [Math.sin(p), Math.cos(p), 0], along: [0, 0, -1], width: 8, height: 8.5, kind: 'skylight' };
    const { up, low } = paneAxes(sky);
    // up the glass is up the slope: higher, and toward the west (away from the side it faces)
    expect(up.y).toBeGreaterThan(0);
    expect(up.x).toBeLessThan(0);
    // the edge water gathers at is the lowest of the four
    const c = new Vector3(...sky.centre);
    const a = new Vector3(...sky.along);
    const edges = [c.clone().addScaledVector(up, sky.height / 2), c.clone().addScaledVector(a, sky.width / 2), c.clone().addScaledVector(a, -sky.width / 2)];
    for (const e of edges) expect(low.y).toBeLessThan(e.y);
    expect(low.y).toBeCloseTo(c.y - Math.sin(p) * sky.height / 2, 6);
  });

  it('the same skylight given the other way round (normal × along down the slope) pools at what is then its low edge', () => {
    // along reversed: normal × along now points down the slope, so `-(normal × along)` (where the water goes) is up it.
    // The contract forbids this; the test shows the material follows the rule it is given rather than guessing.
    const p = (20 * Math.PI) / 180;
    const sky: PaneSpec = { id: 's', centre: [9, 12, 12], normal: [Math.sin(p), Math.cos(p), 0], along: [0, 0, 1], width: 8, height: 8.5, kind: 'skylight' };
    expect(paneAxes(sky).up.y).toBeLessThan(0);
  });
});

describe('one air for everything out there', () => {
  it('haze rises with distance and stops short of white', () => {
    expect(hazeOf(0)).toBe(0);
    expect(hazeOf(1000)).toBeLessThan(hazeOf(10000));
    expect(hazeOf(1e6)).toBeLessThanOrEqual(0.86);
  });

  it('fog, rain and snow close in on the same distances the shader uses', () => {
    expect(fogDistance({ fog: 0, rain: 0, snow: 0 })).toBe(200000);
    expect(fogDistance({ fog: 1, rain: 0, snow: 0 })).toBeCloseTo(240, 6);
    expect(fogDistance({ fog: 0, rain: 1, snow: 0 })).toBeCloseTo(2600, 6);
    expect(fogDistance({ fog: 0, rain: 0, snow: 1 })).toBeCloseTo(3800, 6);
  });
});
