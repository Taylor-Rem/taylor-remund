// One wren, one visit. Nothing in this clock depends on the frame rate or the camera.
export type Bird =
  | 'bench'
  | 'rolling'
  | 'held'
  | 'braked'
  | 'gate'
  | 'fall'
  | 'caught'
  | 'return'
  | 'tray'
  | 'carried'
  | 'concert';
export type Result = 'saved' | 'lost' | 'foiled' | 'alone' | 'sprung';
export type Event =
  | 'tick'
  | 'whistle'
  | 'launch'
  | 'clamp'
  | 'snap'
  | 'gate'
  | 'boing'
  | 'fall'
  | 'patter'
  | 'rattle'
  | 'click'
  | 'scrape'
  | 'fanfare'
  | 'slip'
  | 'lift'
  | 'clink';
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export function smooth(x: number) {
  const u = clamp(x);
  return u * u * (3 - 2 * u);
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export class Run {
  time = 0;
  age = 0;
  turn = 1;
  losses = 0;
  helps = 0;
  catches = 0;
  bird: Bird = 'bench';
  x = 0.04;
  velocity = 0;
  spin = 0;
  since = 0;
  bypass = false;
  result: Result | null = null;
  after = 0;
  found = false;
  guardBroken = false;
  touched = false;
  pushed = false;
  nudges = 0;
  cocked = false;
  #release: Bird = 'bench';
  #pickup = 0;
  lever = -6;
  startle = -6;
  lastStop = -6;
  ping = -6;
  suspicion = 0;
  hover = false;
  emit: (e: Event) => void = () => {};
  get guard() {
    return this.losses === 1 && !this.guardBroken;
  }
  get rig() {
    return this.losses >= 2;
  }
  get loose() {
    return !this.result && (['bench', 'rolling', 'braked', 'gate'] as Bird[]).includes(this.bird);
  }
  get canPull() {
    return this.loose || this.bird === 'caught' || (this.bird === 'tray' && !this.cocked);
  }
  get action() {
    if (this.bird === 'caught') return 'Release spring';
    if (this.bird === 'tray') return 'Launch from cart';
    if (this.bird === 'gate') return 'Trip the stop';
    return 'Pull lever';
  }
  setBird(b: Bird) {
    this.bird = b;
    this.since = 0;
  }
  stop() {
    if (!this.loose) return;
    if (this.bird === 'braked') {
      this.setBird('rolling');
      this.velocity = 0.4;
      this.emit('tick');
      return;
    }
    this.touched = true;
    this.pushed = false;
    this.velocity = 0;
    this.setBird('braked');
    this.lastStop = this.time;
    this.emit('clamp');
  }
  grab() {
    if (!this.loose) return;
    this.#release = this.bird;
    this.#pickup = this.x;
    this.setBird('held');
    this.emit('tick');
  }
  move(x: number) {
    if (this.bird === 'held') this.x = Math.max(-0.53, Math.min(3.91, x));
  }
  release(cancel = false) {
    if (this.bird !== 'held') return;
    if (cancel) {
      this.x = this.#pickup;
      this.setBird(this.#release);
      return;
    }
    this.touched = true;
    if (this.x >= 2.86) {
      this.pushed = true;
      this.fall();
    } else {
      this.setBird('rolling');
      this.stop();
    }
  }
  pull() {
    if (!this.canPull) return;
    this.lever = this.time;
    this.emit('launch');
    if (this.bird === 'tray') {
      this.cocked = true;
      this.setBird('carried');
      this.emit('boing');
      return;
    }
    this.touched = true;
    this.pushed = true;
    this.nudges++;
    if (this.bird === 'caught') {
      this.bypass = true;
      this.fall();
      return;
    }
    if (this.bird === 'gate') {
      this.guardBroken = true;
      this.emit('snap');
    }
    this.setBird('rolling');
    this.velocity = 2.37;
  }
  call() {
    this.ping = this.time;
    this.emit('click');
  }
  fall() {
    this.x = 3.36;
    this.velocity = 0;
    this.setBird('fall');
    this.emit('fall');
  }
  fail(sprung: boolean) {
    this.guardBroken = true;
    this.setBird('tray');
    this.startle = this.time;
    this.emit('rattle');
    this.result = sprung ? 'sprung' : this.pushed ? 'lost' : 'alone';
    this.after = 0;
  }
  get tripTime() {
    return Math.min(this.age, 9.8);
  }
  // The same actor path must work for early drops and for visitors who hold on indefinitely.
  get back() {
    return this.result ? Math.max(0, Math.min(this.age - 9.85, this.after - 1.75)) : 0;
  }
  get lost() {
    return this.result === 'lost' || this.result === 'alone' || this.result === 'sprung';
  }
  get building() {
    return this.lost && this.losses === 1 && this.back > 5.18;
  }
  get duration() {
    return this.lost && this.losses === 1 ? 10.7 : 8.6;
  }
  private cycle() {
    const r = new Run();
    Object.assign(this, r, {
      time: this.time,
      turn: this.turn + 1,
      losses: this.losses + Number(this.lost),
      helps: this.helps + Number(this.result === 'saved'),
      catches: this.catches + Number(this.result === 'foiled'),
      emit: this.emit,
    });
  }
  advance(dt: number) {
    // Bound collisions and preserve cue order after a slow draw.
    const n = Math.ceil(dt * 60);
    for (let i = 0; i < n; i++) this.tick(dt / n);
  }
  private tick(d: number) {
    const old = this.age,
      was = this.back;
    this.age += d;
    this.time += d;
    this.since += d;
    this.suspicion += (Number(this.hover) - this.suspicion) * (1 - Math.exp(-9 * d));
    if (this.result) this.after += d;
    for (const [at, event] of cues) if (old < at && this.age >= at) this.emit(event);
    if (this.age >= 7.48) this.found = true;
    if (!this.result && this.age > 3.55 && this.bird === 'bench') this.setBird('rolling');
    if (this.bird === 'rolling') {
      const free = 0.275 + 0.125 * clamp((this.age - 3) / 6);
      this.velocity = mix(this.velocity, free, 1 - Math.exp(-d * (this.velocity > 1 ? 0.27 : 3.8)));
      this.x += this.velocity * d;
      this.spin += this.velocity * d * 7.2;
      if (this.x > 1.86 && this.guard) {
        this.x = 1.86;
        this.setBird('gate');
        this.velocity = 0;
        this.startle = this.time;
        this.emit('gate');
      } else if (this.x >= 2.93) this.fall();
    } else if (this.bird === 'fall' && this.since > 0.42) {
      if (this.rig && !this.bypass) {
        this.setBird('caught');
        this.emit('boing');
        this.startle = this.time;
      } else this.fail(this.bypass);
    } else if (this.bird === 'caught' && this.since > 2.75) {
      this.setBird('return');
      this.emit('boing');
    } else if (this.bird === 'return' && this.since > 1.63) {
      this.x = 0.04;
      this.setBird('bench');
      this.result = 'foiled';
      this.after = 0;
      this.emit('whistle');
    }
    if (this.bird === 'return' && this.since >= 0.78 && this.since - d < 0.78) this.emit('clink');
    // After a successful test he gets curious about what happens without the stop.
    if (this.guard && this.catches > 0 && this.bird === 'gate' && !this.touched && this.since > 1.33) {
      this.guardBroken = true;
      this.setBird('rolling');
      this.velocity = 1.2;
      this.emit('snap');
    }
    if (
      !this.result &&
      this.age >= 11.36 &&
      this.since > 0.77 &&
      (this.bird === 'braked' || this.bird === 'gate')
    ) {
      this.result = this.bird === 'braked' ? 'saved' : 'foiled';
      this.after = 0;
      this.emit('whistle');
    }
    // Hold a new verdict still long enough to read it. Delay return while the visitor has custody.
    if (this.result) {
      const r = this.back;
      if (was < 0.18 && r >= 0.18) this.emit('slip');
      if (was < 3.37 && r >= 3.37 && this.bird === 'tray') {
        this.setBird('carried');
        this.emit('lift');
      }
      if (was < 4.86 && r >= 4.86) {
        this.setBird('concert');
        this.x = 0.04;
        this.emit('clink');
      }
      if (was < 5.46 && r >= 5.46) this.emit(this.result === 'saved' ? 'fanfare' : 'whistle');
      if (this.building) for (const t of [5.91, 6.51, 7.16, 7.77]) if (was < t && r >= t) this.emit('snap');
      if (r >= this.duration) this.cycle();
    }
  }
}
const cues: [number, Event][] = [
  [0.24, 'tick'],
  [0.84, 'tick'],
  [1.22, 'whistle'],
  [2.36, 'click'],
  [3.23, 'patter'],
  [3.62, 'patter'],
  [4.37, 'patter'],
  [5.13, 'scrape'],
  [5.68, 'rattle'],
  [6.56, 'rattle'],
  [7.42, 'clink'],
];
