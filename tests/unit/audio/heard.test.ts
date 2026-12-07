// The bench heard from where one stands (Mixer.setHeard, for the world's development page): 1 unless set; on the
// master with the visitor's level and mute, eased as they are; a mixer made later starts where it was left; a closed
// context is let go (as it closes, where the context says so; otherwise at the next setting); a value that is not a
// number is ignored.
import { afterEach, describe, expect, test } from 'vitest';
import { Mixer } from '../../../src/workshop/audio/mixer.ts';

interface FakeParam {
  value: number;
  targets: Array<[number, number, number]>;
  setTargetAtTime(v: number, t: number, tau: number): void;
}

/** Just enough of an audio context for the mixer's master: gains that record their automation (`events`: one that
 * says when its state changes, as a real one does; without, one that never says). */
function fakeContext(o: { events?: boolean } = {}): { ctx: BaseAudioContext; state: { value: string }; close(): void } {
  const state = { value: 'running' };
  const heard: Array<() => void> = [];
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
    ...(o.events ? { addEventListener: (type: string, f: () => void) => type === 'statechange' && heard.push(f) } : {}),
  };
  const close = (): void => {
    state.value = 'closed';
    for (const f of heard) f();
  };
  return { ctx: ctx as unknown as BaseAudioContext, state, close };
}

/** The mixers the class keeps for setHeard (private: read here only to see that a closed one is let go). */
const live = (): Set<Mixer> => (Mixer as unknown as { live: Set<Mixer> }).live;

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

  test('a context that closes lets its mixer go at once, with no setting needed', () => {
    const a = fakeContext({ events: true });
    const m = new Mixer(a.ctx);
    expect(live().has(m)).toBe(true);
    a.close();
    expect(live().has(m)).toBe(false);
  });

  test('a value that is not a number changes nothing', () => {
    const m = new Mixer(fakeContext().ctx);
    Mixer.setHeard(0.25);
    const p = m.master.gain as unknown as FakeParam;
    const n = p.targets.length;
    for (const v of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) Mixer.setHeard(v);
    expect(p.targets.length).toBe(n);
    expect(last(m)).toBeCloseTo(0.25, 9);
    expect(new Mixer(fakeContext().ctx).master.gain.value).toBeCloseTo(0.25, 9);
  });
});
