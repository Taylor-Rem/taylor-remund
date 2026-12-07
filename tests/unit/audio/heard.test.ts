// The bench heard from where one stands (Mixer.setHeard, for the world's development page): 1 unless set; on the
// master with the visitor's level and mute, eased as they are; a mixer made later starts where it was left; a closed
// context is let go.
import { afterEach, describe, expect, test } from 'vitest';
import { Mixer } from '../../../src/workshop/audio/mixer.ts';

interface FakeParam {
  value: number;
  targets: Array<[number, number, number]>;
  setTargetAtTime(v: number, t: number, tau: number): void;
}

/** Just enough of an audio context for the mixer's master: gains that record their automation. */
function fakeContext(): { ctx: BaseAudioContext; state: { value: string } } {
  const state = { value: 'running' };
  const node = (): object => {
    const n = { connect: (x: unknown) => x };
    return n;
  };
  const gain = (): object => {
    const p: FakeParam = {
      value: 1,
      targets: [],
      setTargetAtTime(v, t, tau) {
        this.targets.push([v, t, tau]);
      },
    };
    return { ...node(), gain: p };
  };
  const ctx = {
    currentTime: 0,
    destination: node(),
    get state() {
      return state.value;
    },
    createGain: gain,
    createWaveShaper: () => ({ ...node(), curve: null, oversample: 'none' }),
  };
  return { ctx: ctx as unknown as BaseAudioContext, state };
}

const last = (m: Mixer): number => {
  const p = m.master.gain as unknown as FakeParam;
  return p.targets.length ? p.targets[p.targets.length - 1]![0] : p.value;
};

describe('the bench heard from where one stands', () => {
  afterEach(() => Mixer.setHeard(1));

  test('is 1 unless set: a mixer starts at full', () => {
    const m = new Mixer(fakeContext().ctx);
    expect(m.master.gain.value).toBe(1);
    m.setLevel(0.8);
    expect(last(m)).toBeCloseTo(0.8, 9);
  });

  test('scales the master with the level, eased; the mute still wins', () => {
    const m = new Mixer(fakeContext().ctx);
    m.setLevel(0.5);
    Mixer.setHeard(0.1);
    expect(last(m)).toBeCloseTo(0.05, 9);
    // eased as the level is (a glide, never a step)
    const p = m.master.gain as unknown as FakeParam;
    expect(p.targets[p.targets.length - 1]![2]).toBeGreaterThan(0);
    m.setMuted(true);
    expect(last(m)).toBe(0);
    m.setMuted(false);
    Mixer.setHeard(5);
    expect(last(m)).toBeCloseTo(0.5, 9);
    Mixer.setHeard(-1);
    expect(last(m)).toBe(0);
  });

  test('a mixer made after it was set starts there; a closed context is let go', () => {
    Mixer.setHeard(0);
    const a = fakeContext();
    const m = new Mixer(a.ctx);
    expect(m.master.gain.value).toBe(0);
    a.state.value = 'closed';
    const before = (m.master.gain as unknown as FakeParam).targets.length;
    Mixer.setHeard(1);
    expect((m.master.gain as unknown as FakeParam).targets.length).toBe(before);
  });
});
