import { type Works } from './motion.ts';
export function sound() {
  let ctx: AudioContext | undefined,
    on = false,
    prior = '',
    bell = -10,
    step = -1;
  function tone(
    hz: number,
    volume: number,
    duration: number,
    finish = hz,
    shape: OscillatorType = 'sine',
    delay = 0,
  ) {
    if (!on || !ctx) return;
    const c = ctx,
      o = c.createOscillator(),
      gain = c.createGain(),
      at = c.currentTime + delay;
    o.type = shape;
    o.frequency.setValueAtTime(hz, at);
    o.frequency.exponentialRampToValueAtTime(finish, at + duration);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    o.connect(gain);
    gain.connect(c.destination);
    o.start(at);
    o.stop(at + duration + 0.02);
  }
  function toggle() {
    if (!ctx) ctx = new AudioContext();
    on = !on;
    if (on) {
      void ctx.resume();
      tone(526, 0.104, 0.19);
      tone(789, 0.063, 0.28, 789, 'sine', 0.1);
    } else void ctx.suspend();
    return on;
  }
  function play(r: Works) {
    if (r.bellTime !== bell) {
      bell = r.bellTime;
      if (bell >= 0) {
        tone(976, 0.091, 1.42);
        tone(1469, 0.04, 0.853);
        tone(3249, 0.017, 0.426);
      }
    }
    if (prior !== r.status) {
      if (prior !== '') {
        tone(148, 0.126, 0.248, 53, 'triangle');
        tone(886, 0.046, 0.154, 180, 'triangle', 0.035);
        if (r.brake) tone(650, 0.051, 0.48, 91, 'sawtooth');
        else if (!r.leg) tone(r.active ? 790 : 396, 0.091, 0.628);
      }
      prior = r.status;
    }
    if (r.leg && !r.brake) {
      const f = r.frame(),
        u = Math.floor(r.leg === 'wheel' ? (f.angle * 96) / (2 * Math.PI) : r.elapsed * 11);
      if (u !== step) {
        step = u;
        tone(360 + 117 * (u % 3), 0.024, 0.113, 112, 'triangle');
        tone(r.leg === 'wheel' ? 67 : 151, 0.052, 0.242, 62, 'triangle');
      }
    }
  }
  return { toggle, play };
}
