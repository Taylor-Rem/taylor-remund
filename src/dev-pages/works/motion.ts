// All dimensions are in the same units as Spring Loaded. Tray origins are their undersides.
export const R = 3.18,
  axle = 4.28,
  top = axle + R,
  tray = top + 0.05,
  fly = 9.36,
  header = 11.9;
export const machines = ['Desktop', 'Laptop'] as const;
export const titles = ['Spring Loaded', 'Ledger', 'Before the Guns', 'Council'] as const;
export const layouts = ['Highboy', 'Roundhouse', 'Back wall'] as const;
export type Layout = 0 | 1 | 2;
export type Point = [number, number, number];
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export const ease = (x: number) => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};
export function path(t: number, keys: number[][]) {
  let [a, v] = keys[0]!;
  for (const [b, w] of keys.slice(1)) {
    if (t <= b!) return mix(v!, w!, ease((t - a!) / (b! - a!)));
    a = b;
    v = w;
  }
  return v!;
}
export function bed(angle: number, id: number): Point {
  const theta = angle + id * Math.PI;
  return [0, axle + R * Math.cos(theta), -R * Math.sin(theta)];
}
export function port(l: Layout): Point {
  return l === 0 ? [8.34, 5.36, 0] : l === 1 ? [11.93, 5.36, 0] : [0, 6.1, -8.94];
}
export const spinRadius = 3.95;
export const spacing = 2.07;
export function slot(l: Layout, i: number, index: number, reach: number): Point {
  const [x, y, z] = port(l);
  const a = ((i - index) * 2 * Math.PI) / 3;
  if (l === 0) return [x, y + (i - index) * spacing, -4.63 * (1 - reach)];
  if (l === 1) return [x + spinRadius * Math.sin(a), y, -spinRadius * (1 - Math.cos(a))];
  return [(i - index) * 5.81, y, z];
}

const driveCues: [number, string][] = [
  [0, 'Checking the manifest'],
  [0.88, 'Ring clear'],
  [1.42, 'Secure coffee'],
  [2.1, 'Withdraw locking pins'],
  [2.75, 'Turn the carousel'],
  [6.85, 'Align the bed'],
  [7.24, 'Seat locking pins'],
  [7.94, 'Reconnect tools'],
];
const craneCues: [number, string][] = [
  [0, 'Check the manifest'],
  [1.34, 'Park the instruments'],
  [2.38, 'Hook four corners'],
  [3.05, 'Lift clear'],
  [4.31, 'Traverse to archive'],
  [6.37, 'Lower into storage'],
  [7.76, 'Release tray'],
  [9.88, 'Index the archive'],
  [11.86, 'Pick up new tray'],
  [13.42, 'Close the hooks'],
  [13.99, 'Lift clear'],
  [15.35, 'Return to bench'],
  [17.26, 'Seat tray'],
  [18.15, 'Release and reconnect'],
];
export type Leg = 'wheel' | 'hoist';
export class Works {
  layout: Layout = 0;
  turns = 0;
  shelves = [2, -1, 3];
  decks = [0, 1];
  index = 1;
  leg: Leg | null = null;
  elapsed = 0;
  requested = -1;
  next = -1;
  lastSwitch = -10;
  brake = false;
  clock = 0;
  rings = 0;
  bellTime = -10;
  // Each project has one adjustment. Its own clock only runs on powered beds.
  settings = [0, 0, 0, 0];
  ticks = [0, 0, 0, 0];
  get active() {
    return this.turns % 2;
  }
  get current() {
    return this.decks[this.active]!;
  }
  get end() {
    return this.leg === 'wheel' ? 9 : 19;
  }
  get status() {
    if (this.brake) return 'Emergency brake';
    if (!this.leg) return 'Pins seated';
    return (this.leg === 'wheel' ? driveCues : craneCues).filter(([t]) => this.elapsed >= t).at(-1)![1];
  }
  ring() {
    this.rings = this.clock - this.bellTime < 2 ? this.rings + 1 : 1;
    this.bellTime = this.clock;
  }
  tune() {
    if (!this.leg && !this.brake) this.settings[this.current] = (this.settings[this.current]! + 1) % 3;
  }
  request(id: number) {
    if (id < 0 || id >= titles.length || !Number.isInteger(id)) return;
    if (this.leg || this.brake) {
      this.next = id;
      return;
    }
    if (id === this.current) {
      this.tune();
      return;
    }
    this.leg = this.decks.includes(id) ? 'wheel' : 'hoist';
    this.requested = id;
    this.elapsed = 0;
  }
  exchange() {
    if (!this.leg && !this.brake) {
      this.request(this.decks[1 - this.active]!);
      this.next = this.shelves.find((x) => x >= 0)!;
    }
  }
  advance(dt: number) {
    if (this.brake) {
      this.clock += dt;
      this.power(dt);
      return;
    }
    if (!this.leg && this.next !== -1) this.dequeue();
    const delta = this.leg ? Math.min(dt, this.end - this.elapsed) : dt;
    this.clock += delta;
    this.power(delta);
    if (!this.leg) return;
    const old = this.elapsed;
    this.elapsed += delta;
    if (old < 1 && this.elapsed >= 1) this.ring();
    if (this.elapsed < this.end) return;
    if (this.leg === 'wheel') this.turns++;
    else {
      const from = this.shelves.indexOf(this.requested),
        to = this.shelves.indexOf(-1);
      this.shelves[to] = this.current;
      this.shelves[from] = -1;
      this.decks[this.active] = this.requested;
      this.index = from;
    }
    this.lastSwitch = this.clock;
    this.elapsed = 0;
    this.leg = null;
    this.requested = -1;
    this.dequeue();
    if (dt - delta > 1e-8) this.advance(dt - delta);
  }
  private power(dt: number) {
    for (const [i, id] of this.decks.entries()) {
      // The brake holds the transmission. An energized platform still runs its own project.
      const parked = i === this.active && this.leg === 'hoist';
      const live = parked ? Math.max(0, 2.4 - this.elapsed) : Infinity;
      this.ticks[id]! += parked && this.brake && live > 0 ? dt : Math.min(dt, live);
    }
  }
  private dequeue() {
    const n = this.next;
    this.next = -1;
    if (n >= 0 && n !== this.current) this.request(n);
  }
  frame() {
    const w = this.leg === 'wheel' ? this.elapsed : 0,
      c = this.leg === 'hoist' ? this.elapsed : 0;
    const lift = path(w, [
      [0, 0],
      [2.8, 0],
      [7.05, 1],
    ]);
    const angle = (this.turns + lift) * Math.PI;
    const beds = [bed(angle, 0), bed(angle, 1)];
    const pin = path(w, [
      [0, 1],
      [2.1, 1],
      [2.65, 0],
      [7.24, 0],
      [7.55, 1],
    ]);
    const clear = this.leg
      ? path(this.elapsed, [
          [0, 0],
          [1.18, 0],
          [2.04, 1],
          [this.end - 1.22, 1],
          [this.end - 0.34, 0],
        ])
      : 0;
    const [x, y, z] = port(this.layout);
    const dest = c ? this.shelves.indexOf(this.requested) : this.index;
    const index = mix(
      this.index,
      dest,
      path(c, [
        [0, 0],
        [9.91, 0],
        [11.22, 1],
      ]),
    );
    const reach = path(c, [
      [0, 0],
      [4.35, 0],
      [6.25, 1],
      [8.82, 1],
      [9.87, 0],
      [11.25, 0],
      [11.99, 1],
      [15.38, 1],
      [17, 0],
    ]);
    const slots = this.shelves.map((_, i) =>
      slot(this.layout, i, index, i === (c < 10 ? this.index : dest) ? reach : 0),
    );
    const traverse = path(c, [
      [0, 0.49],
      [0.75, 0.49],
      [1.93, 0],
      [4.31, 0],
      [6.37, 1],
      [15.35, 1],
      [17.26, 0],
      [18.64, 0],
      [19, 0.49],
    ]);
    const level = path(c, [
      [0, fly],
      [1.94, fly],
      [2.68, tray],
      [3.05, tray],
      [4.31, fly],
      [6.37, fly],
      [7.76, y],
      [8.04, y],
      [8.82, fly],
      [12, fly],
      [13.42, y],
      [13.99, y],
      [15.35, fly],
      [17.26, fly],
      [17.99, tray],
      [18.22, tray],
      [18.64, fly],
    ]);
    const hook: Point = [x * traverse, level, z * traverse];
    const jaws = path(c, [
      [0, 0],
      [2.68, 0],
      [3, 1],
      [7.76, 1],
      [8.03, 0],
      [13.42, 0],
      [13.9, 1],
      [18, 1],
      [18.21, 0],
    ]);
    const pos: Point[] = [],
      owners: string[] = [];
    for (const [i, id] of this.decks.entries()) {
      const [a, b, d] = beds[i]!;
      pos[id] = [a, b + 0.05, d];
      owners[id] = machines[i]!;
    }
    for (const [i, id] of this.shelves.entries())
      if (id >= 0) {
        pos[id] = slots[i]!;
        owners[id] = 'Archive';
      }
    if (c >= 3) {
      pos[this.current] = c < 7.76 ? hook : slots[this.index]!;
      owners[this.current] = c < 7.76 ? 'Hoist' : 'Archive';
    }
    if (c >= 13.9) {
      pos[this.requested] = c < 18 ? hook : [0, tray, 0];
      owners[this.requested] = c < 18 ? 'Hoist' : machines[this.active]!;
    }
    return { angle, beds, pin, clear, slots, index, reach, hook, jaws, pos, owners, w, c };
  }
}
export type Motion = ReturnType<Works['frame']>;
