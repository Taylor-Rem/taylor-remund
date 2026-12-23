import { Works, ease, mix, type Point } from '../works/motion.ts';
export const office: Point = [-6.574, 7.066, 0.124],
  bench: Point = [-0.35, 7.71, -1.089],
  ledge: Point = [-5.73, 9.39, -3.52],
  tin: Point = [5.513, 6.83, 3.71],
  service: Point = [-3.214, 7.26, -3.102];
const rear: Point = [-5.667, 7.26, -3.119],
  elbow: Point = [-0.511, 7.26, -3.119],
  rung: Point = [-5.565, 0.018, 3.098];
export const limit = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export function lerp(a: Point, b: Point, u: number): Point {
  return [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
}
export type Mode =
  | 'work'
  | 'operator'
  | 'listen'
  | 'tap'
  | 'check'
  | 'held'
  | 'flight'
  | 'land'
  | 'spring'
  | 'salvage'
  | 'perch'
  | 'run'
  | 'climb'
  | 'jump'
  | 'ride'
  | 'deploy'
  | 'stow'
  | 'dress';
export type Stop = 'floor' | 'shelf' | 'desk' | 'bin' | 'panel';
type Move = { kind: Mode; d: number; end: Point; arc: number };
export class Shift {
  works = new Works();
  kind: Mode = 'work';
  time = 0;
  age = 0;
  job = 0;
  done = 0;
  requested = -1;
  at: Point = [...bench];
  pending: Move[] = [];
  from: Point = [...bench];
  move: Move | null = null;
  out = 1;
  chair = false;
  vx = 0;
  vy = 0;
  grabs = 0;
  shake = 0;
  destination: Stop = 'desk';
  armed = false;
  savedTool = false;
  trinket = false;
  fault = false;
  noiseAt = -10;
  helped = false;
  repairs = 0;
  strikes = 0;
  nextFault = 25;
  solveAt = 0;
  surprised = -10;
  lastGrab = -10;
  releaseTime = -10;
  target?: Stop;
  to: Point = bench;
  airtime = 0;
  ping: (note: string) => void = () => {};
  get occupied() {
    return this.kind === 'held' || this.kind === 'flight' || this.kind === 'spring';
  }
  get seat() {
    return this.chair ? ([-0.36, 7.635, -1.404] as Point) : bench;
  }
  get phase() {
    return this.move ? Math.min(1, this.age / this.move.d) : 0;
  }
  get direction() {
    return this.move ? Math.atan2(this.move.end[0] - this.from[0], this.move.end[2] - this.from[2]) : 0;
  }
  get working() {
    return this.kind === 'work' && this.job < 4.12;
  }
  get driver() {
    return this.working || (this.savedTool && this.kind === 'held' && this.age < 1.45);
  }
  get running() {
    return this.kind === 'operator' && !!this.works.leg;
  }
  get noisy() {
    return this.fault && this.time >= this.solveAt;
  }
  set(k: Mode) {
    this.kind = k;
    this.age = 0;
  }
  add(kind: Mode, d: number, end: Point, arc = 0) {
    this.pending.push({ kind, d, end, arc });
  }
  run(to: Point, d = 0.84) {
    this.add('run', d, to);
  }
  jump(to: Point, h = 0.89, d = 0.674) {
    this.add('jump', d, to, h);
  }
  pause(k: Mode, d: number) {
    this.add(k, d, this.pending.at(-1)?.end ?? this.at);
  }
  depart() {
    if (this.chair) this.add('ride', 0.959, elbow);
    else this.jump(elbow, 0.493, 0.55);
    this.run(service, 0.74);
  }
  toOffice() {
    this.run(rear, 0.689);
    this.run(office, 0.913);
  }
  toDesk() {
    this.run(elbow, 0.846);
    if (this.chair) this.add('ride', 0.953, this.seat);
    else this.jump(this.seat, 0.57, 0.622);
    this.pause('dress', 0.6);
  }
  next() {
    const m = this.pending.shift();
    if (!m) {
      this.move = null;
      this.resume();
      return;
    }
    this.from = [...this.at];
    this.move = m;
    this.set(m.kind);
    if (m.kind === 'jump' || m.kind === 'ride') this.ping(m.kind);
  }
  resume() {
    if (this.works.leg || this.out < 1) {
      this.at = [...office];
      this.set('operator');
      return;
    }
    this.at = [...this.seat];
    this.trinket = false;
    this.set('work');
  }
  request(id: number) {
    if (id < 0 || id >= 4) return;
    if (this.works.current === id && !this.works.leg && this.requested < 0) {
      this.works.tune();
      this.surprised = this.time;
      this.ping('tick');
      return;
    }
    this.requested = id;
    this.ping('click');
  }
  ring() {
    this.works.ring();
    this.surprised = this.time;
  }
  loosen() {
    if (!this.fault) {
      this.noiseAt = this.time;
      this.strikes = 0;
      this.helped = false;
      this.fault = true;
      this.solveAt = this.time;
      this.ping('clatter');
    } else this.strike(true);
  }
  strike(visitor: boolean) {
    if (!this.fault || (!this.noisy && !visitor)) return;
    this.strikes++;
    this.ping('hammer');
    this.surprised = this.time;
    if (visitor || this.strikes >= 3) {
      this.fault = false;
      this.helped = visitor;
      this.repairs++;
      this.nextFault = this.time + 69;
    } else if (this.strikes === 2) this.solveAt = this.time + 1.596;
  }
  grab() {
    if (this.kind === 'held') return;
    this.savedTool = this.working;
    this.armed = false;
    this.move = null;
    this.pending = [];
    this.vx = 0;
    this.vy = 0;
    this.grabs++;
    this.lastGrab = this.time;
    this.shake = 0;
    this.set('held');
    this.ping('tick');
  }
  drag(x: number, y: number, z: number, dt: number) {
    if (this.kind !== 'held') return;
    const dx = x - this.at[0],
      dy = y - this.at[1];
    this.shake = Math.min(1.75, this.shake + 0.221 * Math.hypot(dx, dy));
    this.vx = limit(mix(this.vx, dx / Math.max(0.016, dt), 0.52), -15, 15);
    this.vy = limit(mix(this.vy, dy / Math.max(0.016, dt), 0.52), -13, 10);
    this.at = [limit(x, -8.3, 9), limit(y, 0.19, 12.45), z];
  }
  release(drop = false, aim?: Stop) {
    if (this.kind !== 'held') return;
    this.releaseTime = this.time;
    if (drop) this.vx = this.vy = 0;
    this.target = undefined;
    if (aim) {
      const point = aim === 'bin' ? tin : aim === 'shelf' ? ledge : aim === 'panel' ? office : this.seat;
      // Buttons and aim assistance supply an arc instead of teleporting to a target.
      const duration = Math.max(0.44, Math.min(1.18, 0.65 + Math.abs(this.at[0] - point[0]) * 0.042));
      this.vx = (point[0] - this.at[0]) / duration;
      this.vy =
        (point[1] + (aim === 'bin' ? 0.77 : aim === 'desk' ? 7.71 - point[1] : 0) - this.at[1]) / duration +
        11.955 * duration;
      this.target = aim;
      this.to = point;
      this.from = [...this.at];
      this.airtime = duration;
      this.vx = this.vy = 0;
    }
    this.armed = this.grabs >= 5 && this.grabs % 2 === 1;
    this.set('flight');
    this.ping('jump');
  }
  land(where: Stop, at: Point) {
    this.at = at;
    this.destination = where;
    this.set('land');
    this.ping(where === 'bin' ? 'clatter' : 'thump');
  }
  // Route back from a physical landing. The project clock is independent of this route.
  recover() {
    const waiting = this.works.leg || this.out < 1;
    if (this.destination === 'bin') {
      this.pause('salvage', 2.235);
      if (waiting) {
        this.jump([3.67, 0.018, 3.67], 0.59, 0.944);
        this.floorRoute();
      } else {
        this.jump([2.61, 7.69, 1.193], 1.325, 0.84);
        this.jump(this.seat, 0.938, 0.82);
      }
    } else if (this.destination === 'shelf') {
      this.pause('perch', 0.94);
      this.jump(rear, 0.58, 0.722);
      if (waiting) this.run(office, 0.881);
      else {
        this.run(service, 0.72);
        this.toDesk();
      }
    } else if (this.destination === 'floor') {
      this.floorRoute();
    } else if (this.destination === 'panel') {
      if (!waiting) {
        this.run(rear);
        this.run(service, 0.61);
        this.toDesk();
      } else this.pause('dress', 0.57);
    } else {
      if (waiting) this.jump(office, 1.21, 1.062);
      else if (Math.hypot(this.at[0] - this.seat[0], this.at[2] - this.seat[2]) > 0.59)
        this.jump(this.seat, 0.58, 0.56);
      else this.run(this.seat, 0.28);
    }
    if (this.destination === 'floor' && !waiting) {
      this.run(rear);
      this.run(service, 0.69);
      this.toDesk();
    }
    if (this.pending.at(-1)?.kind !== 'dress') this.pause('dress', 0.693);
    this.next();
  }
  floorRoute() {
    this.run(rung, Math.max(0.37, Math.abs(this.at[0] - rung[0]) / 5.52));
    this.add('climb', 2.754, [rung[0], 6.841, rung[2]]);
    this.jump(office, 1.023, 0.727);
  }
  advance(dt: number) {
    const steps = Math.ceil(dt * 90);
    for (let i = 0; i < steps; i++) this.tick(dt / steps);
  }
  private tick(d: number) {
    this.time += d;
    this.age += d;
    const t = this.age;
    const r = this.works;
    // If the operator leaves the controls, the clutch holds its place.
    if (!r.leg || this.kind === 'operator') r.advance(d);
    else r.clock += d;
    if (this.kind === 'held') {
      this.shake *= Math.exp(-d * 2.13);
      return;
    }
    if (this.kind === 'flight') {
      const old = this.at[1];
      this.vy -= 23.91 * d;
      let x = this.at[0] + this.vx * d,
        y = old + this.vy * d;
      if (x < -8.33 || x > 9) {
        x = limit(x, -8.33, 9);
        this.vx *= -0.47;
      }
      this.at = [x, y, mix(this.at[2], 3.181, Math.min(1, d * 3.78))];
      if (this.armed && (t > 0.24 || y < 0.18)) {
        this.set('spring');
        this.from = [...this.at];
        this.ping('boing');
        return;
      }
      if (this.armed) return;
      if (this.target) {
        this.at[2] = mix(this.from[2], this.to[2], ease(t / this.airtime));
        if (t >= this.airtime) {
          if (this.target === 'desk' && (r.leg || this.out !== 1)) this.land('panel', [...office]);
          else this.land(this.target, [...this.to]);
        }
        return;
      }
      if (this.vy >= 0) return;
      const crosses = (h: number) => y <= h && old >= h - 0.001;
      if (Math.abs(x - tin[0]) < 1.054 && crosses(tin[1] + 0.77)) return this.land('bin', [...tin]);
      if (Math.abs(x - ledge[0]) < 1.53 && crosses(ledge[1])) return this.land('shelf', [...ledge]);
      if (x < -4.43 && crosses(office[1])) return this.land('panel', [...office]);
      if (!r.leg && this.out === 1 && Math.abs(x) < 3.235 && crosses(7.71))
        return this.land('desk', [x, 7.71, this.at[2] > 0.025 ? 1.24 : -1.16]);
      if (y <= 0.018) this.land('floor', [x, 0.018, 3.45]);
      return;
    }
    if (this.kind === 'spring') {
      const waiting = r.leg || this.out < 1;
      const dest = waiting ? office : this.seat;
      this.at = lerp(this.from, dest, ease(t / 1.196));
      this.at[1] += 1.631 * Math.sin((Math.PI * t) / 1.196);
      if (t >= 1.196) {
        this.armed = false;
        this.land(waiting ? 'panel' : 'desk', [...dest]);
      }
      return;
    }
    if (this.kind === 'land') {
      if (t > 0.42) this.recover();
      return;
    }
    if (this.kind === 'operator') {
      if (!r.leg && !r.brake) {
        if (this.out > 0 && this.out < 1) {
          this.out = Math.max(0, this.out - d);
          return;
        }
        if (this.requested >= 0 && this.requested !== r.current) {
          r.request(this.requested);
          this.requested = -1;
        } else if (t > 0.618) {
          this.requested = -1;
          this.pause('deploy', 1.155);
          this.run(rear, 0.891);
          this.run(service, 0.67);
          this.toDesk();
          this.next();
        }
      }
      return;
    }
    if (this.move) {
      const m = this.move,
        u = this.phase;
      this.at = lerp(this.from, m.end, ease(u));
      this.at[1] += m.arc * 4 * u * (1 - u);
      if (m.kind === 'deploy') this.out = ease(u);
      if (m.kind === 'stow') this.out = 1 - ease(u);
      if (m.kind === 'salvage' && u > 0.55 && !this.trinket) {
        this.trinket = true;
        this.ping('tick');
      }
      if (m.kind === 'tap' && t >= 0.358 && t - d < 0.358) this.strike(false);
      if (u >= 1) {
        if (m.kind === 'jump') this.ping('thump');
        if (m.kind === 'check' && this.noisy) {
          this.pending = [];
          this.pause('listen', 0.729);
          this.pause('tap', 0.67);
          this.pause('check', 1.064);
          this.toDesk();
        }
        this.next();
      }
      return;
    }
    if (this.requested !== -1 && this.requested !== r.current) {
      this.depart();
      this.toOffice();
      this.pause('stow', 1.186);
      this.job = 0;
      this.next();
      return;
    }
    this.requested = -1;
    if (this.time > this.nextFault && !this.fault) this.loosen();
    if (this.fault) {
      this.pause('listen', 1.172);
      this.depart();
      this.pause('tap', 0.633);
      this.pause('tap', 0.633);
      this.pause('check', 2.053);
      this.toDesk();
      this.next();
      return;
    }
    this.job += d;
    if (this.job >= 4.12 && this.job - d < 4.12) {
      this.done++;
      r.tune();
      this.ping('song');
    }
    if (this.job > 11.76) {
      this.job = 0;
      if (this.done % 2 === 1) {
        this.depart();
        this.run(rear, 0.642);
        this.jump(ledge, 0.865, 0.842);
        this.pause('perch', 1.599);
        this.jump(rear, 0.587, 0.756);
        this.run(service, 0.651);
        this.toDesk();
        this.next();
      }
    }
  }
}
