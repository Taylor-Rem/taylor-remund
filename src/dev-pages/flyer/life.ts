// Patch's original shift owns job progress, the carousel clutch and routes.
// Only the visitor, flight and personal projects can borrow his body.
import { Shift, limit, bench, tin, ledge, office, lerp, type Stop } from '../elbow/life.ts';
import { ease, mix, type Point } from '../works/motion.ts';
export { limit, bench, tin, ledge, office };
export type Aim = Stop | 'swing' | 'pillow';
export const pillow: Point = [8.47, 1.23, 4.7],
  pivot: Point = [-9.03, 13.87, 4.43];
export const ropeLength = 3.08,
  grip = 2.94,
  floor = 0.018,
  gravity = 24;
const h = 1 / 120;
type Beat = 'swing' | 'nest' | 'build' | 'invite' | 'pilot' | 'corkscrew' | 'bow' | 'slide';
export class Flyer extends Shift {
  beat: Beat | null = null;
  bank = 0;
  spin = 0;
  impulse = 0;
  impactAt = -10;
  impactX = 0;
  impactZ = 0;
  impactPlace: Aim = 'floor';
  contacts = 0;
  private playing = false;
  swingAngle = 0;
  swingV = 0;
  aiming?: Aim;
  launchSpeed = 0;
  travel = 0;
  mood = 0;
  research = 0;
  catches = 0;
  trick = 0;
  throws = 0;
  history: Aim[] = [];
  revision = 0;
  built = 0;
  tests = 0;
  misses = 0;
  trim = 0;
  cool = 0;
  plan: 'pilot' | 'corkscrew' | null = null;
  lastPlay = -100;
  askAt = Infinity;
  invites = 0;
  sign = 1;
  pointer = 0;
  approach = 1;
  private debt = 0;
  private aimTime = 0;
  private aimZ = 0;
  private startBank = 0;
  private swingReady = true;
  private launchAt = -100;
  get display() {
    return this.beat ?? this.kind;
  }
  get busy() {
    return !!this.works.leg || this.out < 1;
  }
  get ready() {
    return !!this.revision && this.cool <= this.time && !this.busy;
  }
  get playful() {
    return this.mood > 0.8;
  }
  get glasses() {
    return (
      this.revision > 0 &&
      (this.kind === 'held' ||
        this.kind === 'flight' ||
        this.beat === 'invite' ||
        this.beat === 'nest' ||
        this.beat === 'bow')
    );
  }
  get hand() {
    return [
      pivot[0] + ropeLength * Math.sin(this.swingAngle),
      pivot[1] - ropeLength * Math.cos(this.swingAngle),
      pivot[2],
    ] as Point;
  }
  get pad() {
    return this.time - this.impactAt;
  }
  get overdrive() {
    return 17 + this.trim * 3;
  }
  private start(b: Beat, k: 'flight' | 'land' | 'dress' = 'dress') {
    this.from = [...this.at];
    this.startBank = this.bank;
    this.beat = b;
    this.set(k);
  }
  override grab() {
    if (this.kind === 'held') return;
    if (this.kind === 'flight' && this.time - this.launchAt > 0.13) {
      this.catches++;
      this.research += 0.52;
      this.mood += 0.6;
    }
    this.beat = null;
    this.playing = false;
    this.plan = null;
    this.bank = this.spin = 0;
    this.aiming = undefined;
    super.grab();
  }
  override drag(x: number, y: number, z: number, dt: number) {
    if (this.kind !== 'held') return;
    const dx = x - this.at[0],
      dy = y - this.at[1];
    this.shake = limit(this.shake + 0.19 * Math.hypot(dx, dy), 0, 1.8);
    this.vx = limit(dx / Math.max(dt, 0.016), -24, 24);
    this.vy = limit(dy / Math.max(dt, 0.016), -20, 18);
    this.at = [limit(x, -10.87, 11.24), limit(y, 0.06, 12.55), z];
  }
  toss(hard = false) {
    const dir = this.at[0] > 1 ? -1 : 1;
    this.vx = dir * (hard ? 24 : 10);
    this.vy = hard ? 13 : 9;
    this.release();
  }
  override release(drop = false, aim?: Aim) {
    if (this.kind !== 'held') return;
    this.from = [...this.at];
    this.releaseTime = this.launchAt = this.time;
    this.contacts = this.travel = 0;
    this.swingReady = true;
    if (drop) this.vx = this.vy = 0;
    if (aim === 'desk' && this.busy) aim = 'panel';
    this.aiming = aim;
    // Solve a ballistic arc to feet at the surface, including from below.
    // Aimed releases only exempt intervening ledges on the way in.
    if (aim) {
      const end =
        aim === 'swing'
          ? this.hand
          : aim === 'desk'
            ? bench
            : aim === 'bin'
              ? tin
              : aim === 'shelf'
                ? ledge
                : aim === 'panel'
                  ? office
                  : aim === 'pillow'
                    ? pillow
                    : ([0, floor, 4.7] as Point);
      const y = end[1] + (aim === 'swing' ? -grip : aim === 'bin' ? 0.92 : 0);
      const dx = end[0] - this.at[0],
        dy = y - this.at[1];
      const secs = Math.max(0.39 + Math.abs(dx) * 0.044, Math.sqrt((Math.abs(dy) * 2) / gravity) + 0.184);
      this.vx = dx / secs;
      this.vy = dy / secs + 0.5 * gravity * secs;
      this.aimTime = secs;
      this.aimZ = end[2];
    }
    this.launchSpeed = Math.hypot(this.vx, this.vy);
    this.sign = Math.sign(this.vx) || 1;
    const game = this.launchSpeed > 6 && aim !== 'desk' && aim !== 'panel';
    this.playing = game;
    this.trick = game
      ? this.playful
        ? (this.catches + this.throws + Math.round(this.launchSpeed)) % 3
        : 0
      : -1;
    this.spin = game ? -this.sign * limit(this.launchSpeed * 0.41, 4, 12) : 0;
    if (game) {
      this.throws++;
      this.mood = Math.min(6, this.mood + 0.9);
      this.lastPlay = this.time;
      this.askAt = this.time + 7 + Math.min(4, this.invites);
    }
    // A vigorous sideways throw can starve the outboard burner. His first
    // repair buys more headroom. One cool-down leaves ordinary play open.
    if (!aim && game && this.ready && this.launchSpeed >= 9) {
      this.plan = Math.abs(this.vx) > this.overdrive ? 'corkscrew' : 'pilot';
    }
    this.set('flight');
    this.ping(game ? 'zip' : 'tick');
  }
  private impact(place: Aim, v: number) {
    this.impactAt = this.time;
    this.impactX = this.at[0];
    this.impactZ = this.at[2];
    this.impactPlace = place;
    this.impulse = Math.min(1, v / 14);
    this.contacts++;
    if (v > 3)
      this.ping(
        place === 'bin'
          ? 'clatter'
          : place === 'pillow'
            ? 'poof'
            : place === 'desk'
              ? 'plink'
              : place === 'swing'
                ? 'twang'
                : 'boing',
      );
  }
  private remember(place: Aim) {
    const novel = !this.history.includes(place);
    if (this.playing && (this.travel > 2.1 || this.launchSpeed > 7)) {
      this.research +=
        limit(this.travel / 12, 0.21, 1.3) + (novel ? 0.47 : 0) + Math.min(0.34, this.contacts * 0.09);
      this.history.push(place);
      if (this.history.length > 5) this.history.shift();
      this.mood = Math.min(6, this.mood + 0.46);
      this.lastPlay = this.time;
      this.askAt = this.time + 4.9 + Math.min(5, this.invites);
    }
    this.travel = this.launchSpeed = 0;
    this.aiming = undefined;
    this.plan = null;
  }
  private stop(place: Stop) {
    this.remember(place);
    this.destination = place;
    this.spin = 0;
    this.bank = 0;
    if (place === 'floor' && Math.abs(this.vx) > 1.8) this.start('slide', 'land');
    else this.set('land');
  }
  private integrate() {
    const t = this.age,
      old = this.at[1];
    this.vy -= gravity * h * 0.5;
    this.at[0] += this.vx * h;
    this.at[1] += this.vy * h;
    this.travel += Math.hypot(this.vx, this.vy) * h;
    this.vy -= gravity * h * 0.5;
    const x = this.at[0],
      y = this.at[1],
      aim = this.aiming;
    this.at[2] = aim ? mix(this.from[2], this.aimZ, ease(t / this.aimTime)) : mix(this.at[2], 4.72, h * 5);
    this.bank += this.spin * h;
    if (!aim && (x < -10.92 || x > 11.32)) {
      this.at[0] = limit(x, -10.92, 11.32);
      this.vx *= -0.69;
      this.spin *= -0.66;
      this.ping('twang');
    }
    if (!aim && y > 13.08 && this.vy > 0) {
      this.vy *= -0.46;
      this.ping('tick');
    }
    if (this.plan && (t > 0.335 || y < 0.52)) {
      this.tests++;
      this.cool = this.time + 3.2;
      this.start(this.plan, 'flight');
      this.ping('jet');
      this.plan = null;
      return;
    }
    if (this.vy > 0) return;
    if (aim && t + 1e-6 < this.aimTime) return;
    const crosses = (surface: number) => y <= surface + 0.0001 && old >= surface - 0.0001;
    const [ax, ay] = this.hand;
    if (this.swingReady && (aim === 'swing' || (!aim && Math.abs(x - ax) < 0.91 && crosses(ay - grip)))) {
      this.swingV = limit(this.vx / ropeLength, -2.67, 2.67) || 2.12;
      this.impact('swing', 9);
      this.aiming = undefined;
      if (this.playing) this.research += 0.48;
      this.bank = 0;
      this.start('swing', 'flight');
      return;
    }
    if (aim === 'bin' || (!aim && Math.abs(x - tin[0]) < 1.014 && crosses(tin[1] + 0.92))) {
      this.impact('bin', 12);
      this.at = [...tin];
      this.stop('bin');
      return;
    }
    if (aim === 'pillow' || (!aim && Math.abs(x - pillow[0]) < 2.25 && crosses(pillow[1]))) {
      this.nest();
      return;
    }
    if (aim === 'shelf' || (!aim && Math.abs(x - ledge[0]) < 1.49 && crosses(ledge[1]))) {
      this.impact('shelf', 9);
      this.at = [limit(x, -6.96, -4.57), ledge[1], ledge[2]];
      this.stop('shelf');
      return;
    }
    if (aim === 'panel' || (!aim && x < -4.48 && x > -8.44 && crosses(office[1]))) {
      this.impact('panel', 9);
      this.at = [...office];
      this.stop('panel');
      return;
    }
    const desk = !this.busy && (aim === 'desk' || (!aim && Math.abs(x) < 3.12 && crosses(bench[1])));
    if (!desk && y > floor && aim !== 'floor') return;
    this.at[1] = desk ? bench[1] : floor;
    this.at[2] = desk ? (aim === 'desk' ? bench[2] : 1.3) : 4.72;
    const speed = -this.vy,
      place = desk ? 'desk' : 'floor';
    this.impact(place, speed);
    this.aiming = undefined;
    if (aim || speed < 4.45 || this.contacts >= 4) {
      this.stop(place);
      return;
    }
    this.vy = speed * (desk ? 0.56 : 0.435);
    this.vx *= desk ? 0.82 : 0.76;
    this.spin *= 0.55;
    this.bank = Math.atan2(Math.sin(this.bank), Math.cos(this.bank));
  }
  private nest() {
    this.at = [limit(this.at[0], 6.97, 10), pillow[1], pillow[2]];
    this.impact('pillow', 15);
    this.remember('pillow');
    this.bank = 0;
    this.destination = 'floor';
    this.start('nest', 'land');
  }
  override recover() {
    this.beat = null;
    super.recover();
  }
  private performBeat(b: Beat) {
    const t = this.age;
    if (b === 'swing') {
      if (t < 0.12) this.at = lerp(this.from, [this.hand[0], this.hand[1] - grip, pivot[2]], ease(t / 0.12));
      else this.at = [this.hand[0], this.hand[1] - grip, pivot[2]];
      if (t > 1.86) {
        this.vx = 4.25;
        this.vy = 2.54;
        this.spin = 1.5;
        this.swingReady = false;
        this.beat = null;
        this.set('flight');
        this.ping('zip');
      }
    } else if (b === 'pilot') {
      const u = ease((t - 0.65) / 1.49);
      this.at = lerp(this.from, bench, u);
      this.at[0] += this.sign * 1.175 * Math.sin(t * 3.28) * (1 - u);
      this.at[1] = mix(mix(this.from[1], 9.46, ease(t / 0.57)) + 0.19 * Math.sin(t * 9), bench[1], u);
      this.at[2] = mix(this.from[2], bench[2], ease((t - 1.59) / 0.55));
      this.bank =
        Math.atan2(Math.sin(this.startBank), Math.cos(this.startBank)) * (1 - ease(t / 0.49)) +
        0.18 * this.sign * Math.sin(t * 5) * (1 - u);
      if (t > 2.14) {
        this.bank = 0;
        this.remember('desk');
        this.destination = 'desk';
        this.start('bow', 'land');
        this.ping('ding');
      }
    } else if (b === 'corkscrew') {
      const u = ease((t - 0.84) / 2.33);
      this.at = lerp(this.from, pillow, u);
      this.at[0] = mix(this.at[0], -6.78, Math.sin(Math.PI * u) ** 2);
      this.at[1] =
        mix(mix(this.from[1], 9.14, ease(t / 0.46)), pillow[1], u) +
        Math.sin(u * Math.PI) * (1.98 + 2.61 * Math.cos(u * Math.PI * 4));
      this.bank = this.startBank * (1 - ease(t / 0.36)) - Math.PI * 6 * ease((t - 0.823) / 2.37);
      if (t > 0.8 && t - h <= 0.8) this.ping('sputter');
      if (t > 3.17) {
        this.misses++;
        this.built = 0;
        this.nest();
      }
    } else if (b === 'bow') {
      if (t > 1.38) this.recover();
    } else if (b === 'slide') {
      this.at[0] = limit(this.at[0] + this.vx * h, -10.95, 11.31);
      this.vx *= Math.exp(-h * 5.2);
      if (t > 0.595) {
        this.beat = null;
        this.set('land');
      }
    } else if (b === 'nest') {
      if (t > 1.22 && t - h <= 1.22) this.ping('laugh');
      if (t > 2.21) {
        this.beat = null;
        this.jump([5.46, floor, 4.84], 0.81, 0.62);
        this.run([-5.565, floor, 3.098], 1.86);
        this.add('climb', 2.45, [-5.565, 6.84, 3.098]);
        this.jump(office);
        if (!this.busy) {
          this.run([-5.667, 7.26, -3.119]);
          this.run([-3.214, 7.26, -3.102]);
          this.toDesk();
        }
        this.next();
      }
    } else if (b === 'build') {
      if (Math.floor(this.built * 3.5) !== Math.floor((this.built + h) * 3.5)) this.ping('click');
      this.built += h;
      if (this.built >= 2.64) {
        this.revision++;
        this.trim = Math.min(5, this.misses);
        this.built = 0;
        this.ping('ding');
        this.askAt = this.time + 0.48;
        this.beat = null;
        this.set('work');
      }
    } else if (b === 'invite') {
      const lean = ease(t / 0.76) * (1 - 0.18 * ease((t - 1.45) / 0.48)) * (1 - ease((t - 3.47) / 0.86));
      this.at = lerp(bench, [this.approach * 1.39, bench[1], 1.31], lean);
      if (t > 1.32 && t - h <= 1.32) this.ping('pip');
      if (t > 2.08 && t - h <= 2.08) this.ping('click');
      if (t > 4.35) {
        this.at = [...bench];
        this.beat = null;
        this.set('work');
      }
    }
  }
  private step() {
    this.swingV -= h * ((gravity / ropeLength) * Math.sin(this.swingAngle) + this.swingV * 0.64);
    this.swingAngle += this.swingV * h;
    this.mood = Math.max(0, this.mood - 0.024 * h);
    if (this.beat || this.kind === 'flight' || this.kind === 'land') {
      this.time += h;
      this.age += h;
      if (!this.works.leg) this.works.advance(h);
      else this.works.clock += h;
      if (this.beat) this.performBeat(this.beat);
      else if (this.kind === 'flight') this.integrate();
      else if (this.age > (this.destination === 'bin' ? 0.16 : this.playful ? 1.03 : 0.51)) this.recover();
      else if (this.playful && this.age > 0.55 && this.age - h <= 0.55) this.ping('laugh');
      return;
    }
    if (this.kind === 'held') {
      this.vx *= Math.exp(-8 * h);
      this.vy *= Math.exp(-8 * h);
    }
    if (this.kind === 'work' && !this.fault && this.requested < 0 && !this.busy) {
      if (this.time > this.nextFault && (this.time - this.lastPlay < 15 || this.askAt < Infinity))
        this.nextFault = this.time + 16;
      const invent = (!this.revision && this.research >= 3.1) || (this.misses > this.trim && this.trim < 5);
      if (invent && this.age > 0.36) {
        this.start('build');
        return;
      }
      if (this.time >= this.askAt && this.job >= 5.26 && this.age > 0.48 && this.playful) {
        this.approach = this.pointer < -0.1 ? -1 : 1;
        this.invites++;
        this.askAt = Infinity;
        this.start('invite');
        return;
      }
    }
    if (this.mood <= 0.8 && this.time - this.lastPlay > 17) this.askAt = Infinity;
    super.advance(h);
  }
  override advance(dt: number) {
    this.debt += dt;
    while (this.debt >= h - 1e-10) {
      this.debt -= h;
      this.step();
    }
  }
}
