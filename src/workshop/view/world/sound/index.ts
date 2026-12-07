/**
 * The world's sound (plan WD4; contract.ts `CreateWorldSound`): what the house sounds like from where one stands,
 * following the sky's state. Rain on the nearest glass, drops on the skylight overhead, a broad wall of it in the glass
 * bay; the wind; the fire's breath and crackle; thunder for each lightning strike, as far behind it as the strike was
 * distant, from small far grumbles to a near bolt's crack (`SkyState.strike`; under reduced motion the sky still sends
 * strikes, without the flash, and the thunder is heard); the wind swelling with each of the sky's gusts, and the rain
 * thrown at the glass with it (`SkyState.gust`, sent under reduced motion too); drips after rain; the hush of snow.
 * Procedural: nothing is a recording.
 *
 *   const sound = createWorldSound({ panes: house.panes, hearth });
 *   button.onclick = () => sound.setOn(!sound.on);          // only ever from a click, a tap or a key
 *   sound.update(dt, sky, cameraPos, cameraFacing);         // every frame
 *
 * Silent until switched on. On, off, the tab hidden and shown, and the bench's own mute all fade over about a second.
 * The bench's mute is obeyed, never written: it is read from the visitor's storage under the bench's key
 * (src/workshop/audio/mute.ts; a test holds the two keys equal), on every change another tab makes and a few times a
 * second here, since a change in this same page raises no storage event.
 *
 * One `AudioContext` of its own, made inside the first switch-on. Presentation only: it decides nothing and keeps
 * nothing (Lifecycle: none).
 */
import type { CreateWorldSound, SkyState, SoundScene, V3, WorldSound } from '../contract.ts';
import { Engine, renderAllSoftly, FADE_TAU, type Meter, type Rendered } from './engine.ts';

export { Engine, renderAll, type Meter, type Rendered } from './engine.ts';
export { hear, targets, TUNING } from './levels.ts';

/** The bench's stored mute (src/workshop/audio/mute.ts `KEY`). Read here, never written. */
export const BENCH_MUTE_KEY = 'workshop.sound.muted';

export function benchMuted(): boolean {
  try {
    return globalThis.localStorage?.getItem(BENCH_MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

/** The sound as the development pages see it: the contract's, and a look at its levels. */
export interface WorldSoundDev extends WorldSound {
  /** null until the first switch-on has rendered */
  meter(): Meter | null;
  /** 'off', 'starting', 'on', 'muted', 'hidden', or 'unavailable' (switched on and could not start: off again) */
  readonly status: string;
  /** the context, once made (the measuring page renders its own offline) */
  readonly context: AudioContext | null;
  /** how the start went: the page thread's pieces (ms) and where the rendering ran */
  readonly startup: Readonly<Startup>;
}

export interface Startup {
  /** in the switch's own click: making the context */
  gesture: number;
  /** building the graph once the samples are in (the longest piece on the page's thread) */
  engine: number;
  /** where the samples were rendered, and how long that took from the click (off the thread when 'worker') */
  rendered: 'worker' | 'page';
  render: number;
}

/** Render everything in a worker; rejects if there is none to be had. */
function renderOffThread(sr: number): Promise<Rendered> {
  return new Promise((resolve, reject) => {
    let w: Worker;
    try {
      w = new Worker(new URL('./render-worker.ts', import.meta.url), { type: 'module' });
    } catch (e) {
      reject(e);
      return;
    }
    w.onmessage = (e: MessageEvent<Rendered>) => {
      w.terminate();
      resolve(e.data);
    };
    w.onerror = (e) => {
      w.terminate();
      reject(e);
    };
    w.postMessage({ sr });
  });
}

export function createWorldSound(scene: SoundScene): WorldSoundDev {
  let on = false;
  let disposed = false;
  let ctx: AudioContext | null = null;
  let engine: Engine | null = null;
  let starting = false;
  /** the last start failed (the switch shows it until the next try) */
  let failed = false;
  let muted = benchMuted();
  let pollT = 0;
  let sleepTimer: ReturnType<typeof setTimeout> | null = null;
  const doc = typeof document !== 'undefined' ? document : null;
  const hidden = (): boolean => doc?.visibilityState === 'hidden';

  /** Fold on, the mute and the tab into one: the master fades, and the context sleeps once it is silent. */
  const apply = (): void => {
    if (!ctx || disposed) return;
    const audible = on && !muted && !hidden();
    if (sleepTimer) {
      clearTimeout(sleepTimer);
      sleepTimer = null;
    }
    if (audible) {
      void ctx.resume().catch(() => {});
      engine?.setAudible(true, ctx.currentTime);
    } else {
      engine?.setAudible(false, ctx.currentTime);
      // asleep once faded (five time constants: under -40 dB); a hidden tab's timers still run, if slowly
      const c = ctx;
      sleepTimer = setTimeout(() => {
        sleepTimer = null;
        if (!disposed && !(on && !muted && !hidden())) void c.suspend().catch(() => {});
      }, FADE_TAU * 5 * 1000);
    }
  };

  const onStorage = (e: StorageEvent): void => {
    if (e.key !== null && e.key !== BENCH_MUTE_KEY) return;
    const m = benchMuted();
    if (m !== muted) {
      muted = m;
      apply();
    }
  };
  const onVisibility = (): void => apply();
  doc?.addEventListener('visibilitychange', onVisibility);
  globalThis.addEventListener?.('storage', onStorage);

  /** How long each piece of the start took on the page's own thread (ms), and where the rendering ran. */
  const startup: Startup = { gesture: 0, engine: 0, rendered: 'worker', render: 0 };
  const clock = (): number => globalThis.performance?.now() ?? 0;

  /** The sound could not start (no audio here, or the rendering failed): the switch goes back to off and says so. */
  const fail = (): void => {
    failed = true;
    on = false;
    starting = false;
    const c = ctx;
    ctx = null;
    engine = null;
    if (c) void c.close().catch(() => {});
  };

  const start = (): void => {
    // inside the gesture: the context is made and resumed here; the rendering runs off the page's thread
    const t0 = clock();
    let c: AudioContext;
    try {
      c = new AudioContext({ latencyHint: 'playback' });
    } catch {
      // no Web Audio, or the browser refused a context: never thrown at the page
      fail();
      return;
    }
    ctx = c;
    failed = false;
    void c.resume().catch(() => {});
    starting = true;
    startup.gesture = clock() - t0;
    const t1 = clock();
    void renderOffThread(c.sampleRate)
      .catch(() => {
        // no worker (an old browser, a blocked script): on this thread then, one bed or one grain's variants at a time
        startup.rendered = 'page';
        return renderAllSoftly(c.sampleRate, () => new Promise((r) => setTimeout(r, 0)));
      })
      .then((rendered) => {
        startup.render = clock() - t1;
        starting = false;
        if (disposed || ctx !== c) return;
        const t2 = clock();
        engine = new Engine(c, rendered, scene);
        startup.engine = clock() - t2;
        apply();
      })
      .catch(() => {
        // the rendering failed on this thread too, or the graph could not be built
        if (!disposed && ctx === c) fail();
      });
  };

  let settled = false;
  /** a failure inside a frame has been told to the console (once) */
  let reported = false;
  const frame = (dt: number, sky: SkyState, listener: V3, facing: V3): void => {
    if (disposed) return;
    // the bench's mute, set in this page, raises no storage event: read it a few times a second
    pollT += dt;
    if (pollT >= 0.25) {
      pollT = 0;
      const m = benchMuted();
      if (m !== muted) {
        muted = m;
        apply();
      }
    }
    if (!engine || !ctx || ctx.state !== 'running') return;
    if (!settled) {
      // the first frame after the rendering: the levels start where the sky is (the master's fade-in is the fade)
      engine.settle(sky, listener, facing);
      settled = true;
    }
    engine.step(dt, sky, listener, facing, ctx.currentTime);
  };

  return {
    get on() {
      return on;
    },
    get context() {
      return ctx;
    },
    startup,
    get status() {
      if (disposed) return 'off';
      if (!on) return failed ? 'unavailable' : 'off';
      if (!engine) return 'starting';
      if (muted) return 'muted';
      if (hidden()) return 'hidden';
      return 'on';
    },
    setOn(v: boolean) {
      if (disposed || v === on) return;
      on = v;
      if (on && !ctx && !starting) start();
      else apply();
    },
    update(dt: number, sky: SkyState, listener: V3, facing: V3) {
      // called every frame by a page that is not this module's: nothing thrown here may stop that page's picture
      try {
        frame(dt, sky, listener, facing);
      } catch (e) {
        if (!reported) {
          reported = true;
          console.error('world sound: a frame failed; the sound carries on', e);
        }
      }
    },
    meter() {
      return engine ? engine.meter() : null;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      doc?.removeEventListener('visibilitychange', onVisibility);
      globalThis.removeEventListener?.('storage', onStorage);
      if (sleepTimer) clearTimeout(sleepTimer);
      const c = ctx;
      const e = engine;
      engine = null;
      if (c) {
        // a short fade, then everything stops and the context closes
        e?.setAudible(false, c.currentTime, 0.02);
        setTimeout(() => {
          e?.stop();
          void c.close().catch(() => {});
        }, 150);
      }
    },
  };
}

/** It is the contract's. */
export const CREATE: CreateWorldSound = createWorldSound;
