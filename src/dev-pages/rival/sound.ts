import type { Event } from './run.ts';
// Tiny modal resonators. The left tin, right chute and the wren have distinct registers.
export function workshopAudio() {
  let ctx: AudioContext | undefined;
  let active = false;
  function note(
    hz: number,
    vol: number,
    decay: number,
    pan = 0,
    delay = 0,
    end = hz,
    shape: OscillatorType = 'sine',
  ) {
    if (!ctx || !active) return;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      stereo = ctx.createStereoPanner(),
      at = ctx.currentTime + delay;
    osc.type = shape;
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(end, at + decay * 0.56);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(vol, at + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    stereo.pan.value = pan;
    osc.connect(gain).connect(stereo).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + decay + 0.04);
  }
  function emit(e: Event) {
    if (e === 'whistle' || e === 'fanfare') {
      note(873, 0.052, 0.238, -0.1, 0, 1324);
      note(1263, 0.048, 0.358, -0.1, 0.162, 1708);
      if (e === 'fanfare') {
        note(1742, 0.053, 0.235, -0.41, 0.48, 1486);
        note(2081, 0.048, 0.312, -0.46, 0.67, 2292);
        note(1312, 0.048, 0.34, 0, 1, 1962);
        note(1968, 0.043, 0.34, -0.43, 1, 2943);
      }
    } else if (e === 'rattle' || e === 'patter' || e === 'scrape') {
      const tin = e === 'rattle';
      for (let i = 0; i < 5; i++)
        note(
          (tin ? 642 : 133) * (1 + 0.47 * Math.sin(i * 12)),
          0.053,
          tin ? 0.261 : 0.093,
          -0.65,
          0.056 * i,
          tin ? 794 : 76,
          'triangle',
        );
    } else if (e === 'fall' || e === 'launch' || e === 'boing' || e === 'slip') {
      const falling = e === 'fall';
      note(falling ? 670 : 125, 0.079, 0.5, 0.51, 0, falling ? 82 : 659, 'triangle');
      note(346, 0.046, 0.29, 0.28, 0.122, falling ? 68 : 868);
    } else {
      const f = { tick: 467, gate: 192, clamp: 279, clink: 1638, click: 1024, snap: 195, lift: 577 }[e];
      note(f, 0.093, 0.166, 0.06, 0, f * 0.85, 'triangle');
      note(f * 1.75, 0.03, 0.247, 0.14, 0.037);
    }
  }
  return {
    emit,
    toggle() {
      ctx ??= new AudioContext();
      void ctx.resume();
      active = !active;
      if (active) emit('clink');
      return active;
    },
  };
}
