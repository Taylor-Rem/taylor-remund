import { describe, it, expect } from 'vitest';
import { initial, perform, tick, Visit, busy, rail, type Shop } from '../../src/dev-pages/hold/shop.ts';
import { boardRight } from '../../src/workshop/sim/machines/shared/ledger-rail.ts';
import { position, layouts } from '../../src/dev-pages/hold/layouts.ts';
import { rules, rehearsal, Evaluator, observe } from '../../studies/hold-this/interpreter.ts';

function advance(s: Shop, n: number) {
  for (let i = 0; i < n; i++) tick(s);
}
function ledger() {
  const s = initial();
  perform(s, 'dish');
  advance(s, 260);
  expect(perform(s, 'ledger')).toBe(true);
  return s;
}
function finish(s: Shop) {
  for (let i = 0; i < 440 && busy(s); i++) tick(s);
  expect(busy(s)).toBe(false);
}
describe('Hold This', () => {
  it('respects withdrawal before contact, remembers help, and returns the favor', () => {
    const s = initial();
    perform(s, 'hold');
    perform(s, 'dish');
    advance(s, 27);
    perform(s, 'dish');
    expect(s.act).toBe('miss');
    expect(s.clip).toBe('near');
    perform(s, 'dish');
    advance(s, 35);
    expect(s.clip).toBe('paw');
    expect(perform(s, 'dish')).toBe(false);
    advance(s, 230);
    expect(s).toMatchObject({ helped: 1, clip: 'fitted', payment: 'visitor', offers: 1, quiet: true, wake: 0 });
    perform(s, 'clip');
    perform(s, 'bell');
    expect(s.wake).toBeGreaterThan(0);
  });
  it('does his own work and steals a listen in private', () => {
    const s = initial();
    advance(s, 900);
    expect(s).toMatchObject({ helped: 0, clip: 'near', wire: true, quiet: true });
    perform(s, 'fetch');
    advance(s, 150);
    expect(s.quiet).toBe(false);
    expect(s.wake).toBe(0);
    perform(s, 'fetch');
    advance(s, 150);
    expect(s.mute).toBe(true);
  });
  it('reaches for a remembered tool and revises that belief after a look', () => {
    const s = ledger();
    perform(s, 'driver');
    advance(s, 240);
    expect(s.act).toBe('seek');
    expect(observe(s).driverLastSeen).toBe('left');
    advance(s, 30);
    expect(s.act).toBe('stare');
    advance(s, 65);
    expect(s.belief.driver).toBe('right');
  });
  it('preserves a rewind point with beliefs and action in progress', () => {
    const v = new Visit();
    v.do('dish');
    advance(v.state, 17);
    const snapshot = structuredClone(v.state);
    v.do('bell');
    advance(v.state, 100);
    v.do('undo');
    expect(v.state).toEqual(snapshot);
  });
  it('distinguishes completion from success and can recover on a new pass', () => {
    const s = ledger();
    perform(s, 'feed');
    perform(s, 'pull');
    advance(s, 101);
    perform(s, 'guard');
    expect(s.belief.checked).toBe(null);
    finish(s);
    expect(s.wrong).toEqual([0]);
    expect(s.cups[1]?.place?.at).toBe('stock');
    perform(s, 'pull');
    finish(s);
    expect(s.belief.checked).toBe(true);
    expect(s.pulls).toBe(2);
  });
  it('requires permission, and interruption keeps physical progress', () => {
    const s = ledger();
    expect(perform(s, 'delegate')).toBe(false);
    perform(s, 'dish');
    perform(s, 'delegate');
    perform(s, 'dish');
    advance(s, 200);
    expect(s.payment).toBe('visitor');
    expect(s.pulls).toBe(0);
    perform(s, 'dish');
    perform(s, 'clamp');
    perform(s, 'wind');
    advance(s, 99);
    perform(s, 'clamp');
    expect(s.mode).toBe('manual');
    expect(s.cups.some((t) => t.place?.at === 'stock')).toBe(true);
    const stopped = structuredClone(s.cups);
    advance(s, 100);
    expect(s.cups).toEqual(stopped);
    perform(s, 'delegate');
    finish(s);
    expect(s.phase).toBe('balanced');
  });
  it('preserves nine identities and never verifies a wrong board at any interruption', () => {
    for (let at = 0; at < 280; at++) {
      const s = ledger();
      perform(s, 'dish');
      perform(s, 'delegate');
      advance(s, at);
      perform(s, 'stop');
      expect(s.cups).toHaveLength(9);
      expect(s.cups.filter((t) => t.here)).toHaveLength(s.payment === 'rail' ? 9 : 8);
      perform(s, 'delegate');
      finish(s);
      expect(s.belief.checked).toBe(true);
      expect(
        boardRight(
          rail,
          rail.map(() => false),
          s.cups,
        ),
      ).toBe(true);
    }
  });
  it('keeps the raised decks separated over the full out-and-back path', () => {
    const d = layouts[2].d + 0.4;
    for (let i = 0; i <= 1000; i++) {
      const a = position(2, 1, i / 1000),
        b = position(2, -1, i / 1000);
      expect(Math.abs(a.z - b.z) >= d || Math.abs(a.y - b.y) >= 2).toBe(true);
    }
  });
});
describe('isolated interpretation', () => {
  it('handles ambiguity, off-menu proposals and permission before the first move', async () => {
    const s = ledger(),
      e = new Evaluator();
    expect(await e.ask(s, 'Lift that', rehearsal)).toBe('clarify');
    expect(await e.ask(s, 'Read my files', rehearsal)).toBe('rejected');
    expect(await e.ask(s, 'balance the ledger', rules)).toBe('needs permission');
    perform(s, 'dish');
    const phrase = 'Could you settle these four months?';
    expect(await e.ask(s, phrase, rules)).toBe('clarify');
    expect(await e.ask(s, phrase, rehearsal)).toBe('started');
    expect(s.belief.checked).toBeNull();
    finish(s);
    expect(s.belief.checked).toBe(true);
  });
  it('discards stale and cancelled proposals and survives provider failure', async () => {
    const s = ledger(),
      e = new Evaluator();
    perform(s, 'dish');
    const late = e.ask(s, 'balance the ledger', rules);
    perform(s, 'dish');
    expect(await late).toBe('changed');
    const paused = e.ask(s, 'show me', rules);
    await e.ask(s, 'stop', rules);
    expect(await paused).toBe('cancelled');
    expect(
      await e.ask(s, 'show me', async () => {
        throw Error();
      }),
    ).toBe('unavailable');
    expect(s.mode).toBe('manual');
  });
});
