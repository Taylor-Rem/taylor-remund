/**
 * Plan L1, behind one switch (`withWorkstation`, sim/scenes/bench.ts; off): the workstation, the same machine for every
 * crate (REWRITE.md § G "The direction after P4's integration", parts 1, 2 and 5). The machine carries the controls;
 * whatever makes a crate that crate is its fixture (the seam: shared/fixture.ts), which comes out of the crate onto the
 * bed when the crate docks and goes back in when it is ejected. Simulation only: nothing here is drawn.
 *
 * Its rules (plan W1 to W6), each a test in tests/scenario/workstation.test.ts:
 * - W1 *Dock*: a project crate that has a fixture, set down by the visitor in the chuck's mouth, is taken into the
 *   machine's custody under that placing (its location `in` the chuck); one pull of UNDO puts it back where it was.
 *   One crate at a time. Plan L4 (M6: the machine's front is the belt, so nothing is set down there): a crate the chuck
 *   does not take stays standing where it was put, on the collar, and is not thrown aside: a crate with no fixture, a
 *   second crate while one is docked or one already waits on the collar (both under the visitor's placing, with a slip
 *   naming why), and a crate whose rest there was not a visitor's placing of it (an eject's, an undo's or a reset's
 *   restore, the crew's, a knock). Anything that is not a crate rests where it is. (Fix round R5: a second crate let go
 *   there while one is docked or waits is lifted out and set down at the reject place, `funnel.out`, with its slip.)
 *   THE HAND-OVER (§ E5 D2), kept on purpose: a crate let go over the collar while the visitor's next action begins
 *   before it rests (another control worked in the next step) comes to rest under that newer action's transaction, not
 *   its own let-go's, so it is not docked: it waits on the collar, says nothing, and a hand docks it by setting it there
 *   again. Docking it under the newer action would put the docking under the wrong action for UNDO.
 * - W2 *The carriage*: a durable setting (`CARRIAGE`, a stop 0..), turned by the handwheel (`turn`: a value 0..1 over
 *   the docked fixture's stops; `press`: the next stop). One gesture, one transaction.
 * - W3 *The lever* (`press`): the docked fixture runs for real at the carriage's stop, as work under the press's
 *   transaction, a beat at a time. A press while a run is going is refused (a slip), as is a press with nothing
 *   docked or with the carriage past the fixture's trays.
 * - W4 *Eject* (`press`): any run is cancelled, the fixture's loose parts are gathered back, the fixture goes back into
 *   the crate, the crate comes up the well to stand on the collar's top, shut, where it waits for the hand (plan L4,
 *   M6); it docks again only when a visitor sets it down there again. All under the press; UNDO docks it again as it was.
 * - W5 *The funnel*: a part let go in it (or set there: its mouth's drop point) is offered to the docked fixture; what
 *   it does not want (or anything, with nothing docked) comes back out, set down at the funnel's `out` (plan L4, M7).
 * - W6 *The seam*: everything particular to a crate is a `Fixture` (shared/fixture.ts); this file names none.
 *
 * The lifecycles it keeps (the plan's Lifecycle section):
 * - Dock: `empty → docked → empty` (`DOCK_NEXT`), read from the crates' durable locations (one crate's is `in` the
 *   chuck, or none is): one source of truth. Its one writer is `writeDock`, which refuses a dock when docked and an eject
 *   when empty by name; the dock (a visitor's placing) and eject call it; UNDO and reset restore what it wrote. Plan L4:
 *   eject writes the crate at rest on the collar, in its own transaction; a crate at rest in the chuck's mouth docks only
 *   when its rest was a visitor's placing of it (`placing`): never by the eject's own rest, an undo's or a reset's
 *   restore, or the system's.
 * - Run: `idle → running → idle` (`RUN_NEXT`), transient; its one writer `setRun`. It ends by finishing, an UNDO of its
 *   transaction (rule 10: its job's abort), an eject, a reset. Never resumed after a reload (nothing of it is saved).
 *   The Button's bracket freezes it (no beat while a rung plays).
 *
 * Deterministic, in steps. No visible words: names and slips are content ids (listed in `WORKSTATION_IDS`).
 */
import type { Cause, Id, Intent, Location, Outcome, Part, Pose, Restore, SimEvent, StationId, Vec3, WorkstationView } from '../types.ts';
import type { LostReason, MachineUnit, SimContext } from '../context.ts';
import type { Change, Job } from '../history.ts';
import type { UnitFactory } from '../scene.ts';
import { Beat, Lamp, gesture, handleTxn } from '../machine.ts';
import { HZ, steps } from '../clock.ts';
import { qaxis, qyaw, yawOf } from '../math.ts';
import { admits, isTxn, jobCause, type BedPoint, type Fixture, type FixtureFactory, type FixtureHost, type FixtureRun } from './shared/fixture.ts';

/** The carriage's durable field, on the workstation's own id: which stop (0-based). */
export const CARRIAGE = 'carriage';

/** Tune here. Seconds, units per second. */
export const WORKSTATION_TUNING = {
  /** A run's first beat comes this long after the lever (or the docking), then a beat (one part moved) every `beat`. */
  // (plan L2, drawn: 0.25 and 0.12 before. The first beat waits for the docking's show, the crate down the well and the
  // trays out, and a beat is long enough for one token's hop to be seen on its own)
  firstBeat: 0.65,
  beat: 0.2,
  /** A part in the funnel slower than this is taken in (a gentle drop); faster, it flies through. */
  funnelSpeed: 4,
} as const;

/** The content ids this machine speaks in (the owner's words: see the report). */
export const WORKSTATION_IDS = {
  slip: {
    /** The lever or eject pressed with no crate docked. */
    empty: 'slip.workstation.empty',
    /** The lever pressed while a run is going. */
    running: 'slip.workstation.running',
    /** The lever pressed with the carriage past the docked fixture's trays. */
    noTray: 'slip.workstation.no-tray',
    /** A second crate set in the chuck while one is docked. */
    oneAtATime: 'slip.workstation.one-at-a-time',
    /** A crate with no fixture set in the chuck. */
    noFixture: 'slip.workstation.no-fixture',
    /** Something the docked fixture does not take set in the funnel (or anything, with nothing docked). */
    notWanted: 'slip.workstation.not-wanted',
  },
} as const;

export interface WorkstationSpec {
  readonly id: Id;
  readonly station: StationId;
  /** Its name, a content id. */
  readonly name: string;
  /**
   * The chuck: its mouth (the scene's `mouths`: its drop point is the collar's top, where a crate is set down to dock and
   * where an ejected one waits for the hand, plan L4 M6); where a docked crate's bottom middle sits (sunk in the well).
   */
  readonly chuck: { readonly mouth: Id; readonly seat: Vec3 };
  /** The funnel: its mouth (for `place`), its catching volume (a cylinder: middle `c`, radius `r`, height `h`), and where what it does not take is set down. */
  readonly funnel: { readonly mouth: Id; readonly c: Vec3; readonly r: number; readonly h: number; readonly out: Vec3 };
  /** The bed's face: its frame's origin (the upper way's top line at x 0) and its slant (radians about +X). */
  readonly bed: { readonly origin: Vec3; readonly tilt: number };
  /** The rail's top, from its first place to its last. */
  readonly rail: { readonly from: Vec3; readonly to: Vec3 };
  /** The carriage's stops (the most any fixture may have). */
  readonly stops: number;
  /** (Plan L3, H4) What the page is asked to look at when a crate docks, and to look back from when it is ejected (the view registers it as a pick target never pressed: its box the fixture on the bed; sim/machines/crates.ts "Asking for the camera"). */
  readonly look?: Id;
  readonly handwheel: { readonly id: Id; readonly name: string };
  readonly lever: { readonly id: Id; readonly name: string };
  readonly eject: { readonly id: Id; readonly name: string };
  /** The fixtures this machine takes (each names its own crate). */
  readonly fixtures: readonly FixtureFactory[];
}

/**
 * The bed's face, both ways (the fixtures' geometry): `bed(x, s, out)` a pose on it (x along the bed from its origin, s
 * down its slope, out off its face; turned with its slant), and `toBed(p)` a world point in that frame. (Review 3 item 8,
 * plan L3: `bed` gave x as world x while `toBed` took the origin's x off, harmless only while that x was 0.) Pure.
 */
export function bedGeometry(b: { readonly origin: Vec3; readonly tilt: number }): { bed(x: number, s: number, out?: number): Pose; toBed(p: Vec3): BedPoint } {
  const [ox, oy, oz] = b.origin;
  const ct = Math.cos(b.tilt), st = Math.sin(b.tilt);
  const bedQ = qaxis([1, 0, 0], b.tilt);
  return {
    bed: (x, s, out = 0) => ({ p: [ox + x, oy + out * ct - s * st, oz + out * st + s * ct], q: bedQ }),
    toBed: (p) => {
      const dy = p[1] - oy, dz = p[2] - oz;
      return { x: p[0] - ox, s: -dy * st + dz * ct, out: dy * ct + dz * st };
    },
  };
}

export interface WorkstationUnit extends MachineUnit {
  view(): WorkstationView;
}

export function workstation(spec: WorkstationSpec): UnitFactory {
  return (ctx) => createWorkstation(ctx, spec);
}

/** The dock's states, declared once with their legal transitions (plan Lifecycle "Dock"). */
export const DOCK_STATES = ['empty', 'docked'] as const;
export type DockState = (typeof DOCK_STATES)[number];
export const DOCK_NEXT: Readonly<Record<DockState, readonly DockState[]>> = { empty: ['docked'], docked: ['empty'] };
/** The run's states (plan Lifecycle "Run"; the fixture keeps what a run is doing inside it). */
export const RUN_STATES = ['idle', 'running'] as const;
export type RunState = (typeof RUN_STATES)[number];
export const RUN_NEXT: Readonly<Record<RunState, readonly RunState[]>> = { idle: ['running'], running: ['idle'] };

export function createWorkstation(ctx: SimContext, spec: WorkstationSpec): WorkstationUnit {
  const T = WORKSTATION_TUNING;
  const S = WORKSTATION_IDS.slip;
  const beat = new Beat(ctx);
  const lamp = new Lamp(ctx);
  const wheel = gesture();
  if (!(ctx.scene.mouths ?? []).some((m) => m.id === spec.chuck.mouth)) throw new Error(`workstation: no mouth ${spec.chuck.mouth} in the scene`);
  if (!Number.isInteger(spec.stops) || spec.stops < 1) throw new Error('workstation: stops must be a whole number, at least 1');
  ctx.defineSetting(spec.id, CARRIAGE, 0, (v) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < spec.stops);

  // ── the bed and the rail (the fixtures' geometry) ──
  const { bed, toBed } = bedGeometry(spec.bed);
  const rail = (k: number, n: number): Pose => {
    const u = (k + 0.5) / Math.max(1, n);
    const a = spec.rail.from, b = spec.rail.to;
    return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], q: [0, 0, 0, 1] };
  };

  // ── transient: the crate in the machine's hands, the fixture out on the bed, the run ──
  /** The docked crate while it is in the machine's custody (taken). */
  let held: Id | null = null;
  /** The fixture out on the bed now. */
  let outNow: Fixture | null = null;
  let current: { fixture: Fixture; run: FixtureRun; job: Job; since: number; next: number; stop: number } | null = null;
  /** A run its job's abort ended (an undo or a reset): said in `restored`, which follows in the same step. */
  let aborted: { fixture: Fixture; stop: number } | null = null;
  let resetting = false;
  /** Parts that were free at the end of the last step (the funnel takes nothing in the step it is let go: `place`). */
  const freeBefore = new Set<Id>();
  /** (Fix round R5) Parts let go in the last step (free for the first time at its end). */
  const fresh = new Set<Id>();

  const fixtures: Fixture[] = [];
  for (const make of spec.fixtures) {
    let me: Fixture | null = null;
    const host: FixtureHost = { ctx, id: spec.id, station: spec.station, bed, toBed, rail, out: () => me !== null && outNow === me && held === me.crate };
    me = make(host);
    const f = me;
    if (!(ctx.scene.projects ?? []).some((c) => c.crate === f.crate)) throw new Error(`workstation: fixture ${f.id}'s crate ${f.crate} is not a project crate of this scene`);
    if (f.stops < 1 || f.stops > spec.stops) throw new Error(`workstation: fixture ${f.id} has ${f.stops} stops; the carriage has ${spec.stops}`);
    if (fixtures.some((o) => o.crate === f.crate)) throw new Error(`workstation: two fixtures in crate ${f.crate}`);
    fixtures.push(f);
  }
  const ownerOf = (part: Id): Fixture | undefined => fixtures.find((f) => f.parts.includes(part));

  for (const h of [spec.handwheel, spec.lever, spec.eject]) {
    ctx.register({
      id: h.id,
      station: spec.station,
      name: h.name,
      affordances: h === spec.handwheel ? ['turn', 'press'] : ['press'],
      tell: () => {
        lamp.tell();
        ctx.emit({ type: 'tell', id: h.id });
      },
      misfire: (level) => {
        beat.hit(level);
        ctx.emit({ type: 'misfire', id: h.id, level });
      },
    });
  }

  const loc = (id: Id): Location | undefined => ctx.part(id)?.location;
  const inChuck = (id: Id): boolean => {
    const l = loc(id);
    return !!l && l.at === 'in' && l.mouth === spec.chuck.mouth;
  };
  /** The fixture whose crate's durable location is the chuck (the dock's state is read from the crates: one source). */
  const dockedFixture = (): Fixture | null => fixtures.find((f) => inChuck(f.crate)) ?? null;
  const dockState = (): DockState => (dockedFixture() ? 'docked' : 'empty');
  const carriage = (): number => ctx.setting(spec.id, CARRIAGE) as number;
  const stopsNow = (): number => outNow?.stops ?? spec.stops;

  /** Where a docked crate sits (sunk in the well, square). */
  const seatOf = (crate: Id): Pose => {
    const h = ctx.halfExtents(crate) ?? [0.3, 0.3, 0.3];
    return { p: [spec.chuck.seat[0], spec.chuck.seat[1] + h[1], spec.chuck.seat[2]], q: [0, 0, 0, 1] };
  };
  /** The chuck's mouth: its drop point is the collar's top. */
  const mouth = (ctx.scene.mouths ?? []).find((m) => m.id === spec.chuck.mouth)!;
  /** Standing at `at` (bottom middle), square. */
  const standing = (part: Id, at: Vec3): Pose => {
    const h = ctx.halfExtents(part) ?? [0.3, 0.3, 0.3];
    return { p: [at[0], at[1] + h[1] + 0.005, at[2]], q: [0, 0, 0, 1] };
  };
  /** (Plan L4, M6) Where an ejected crate waits for the hand: standing on the collar's top. */
  const onCollar = (crate: Id): Pose => standing(crate, mouth.drop);
  const inMouth = (p: Vec3): boolean => Math.abs(p[0] - mouth.c[0]) <= mouth.half[0] && Math.abs(p[1] - mouth.c[1]) <= mouth.half[1] && Math.abs(p[2] - mouth.c[2]) <= mouth.half[2];
  /** (Plan L4) Another crate standing in the chuck's mouth, free (one waiting on the collar), or null. */
  const waiting = (part: Id): Id | null =>
    ctx.parts().find((id) => {
      if (id === part || ctx.part(id)?.kind !== 'crate' || ctx.mode(id) !== 'free') return false;
      const p = ctx.pose(id)?.p;
      return !!p && inMouth(p);
    }) ?? null;
  /** (Plan L4 fix round, R5) Is the chuck taken by another crate: one docked, or another free one in its mouth (waiting)? */
  const occupied = (part: Id): boolean => {
    const d = dockedFixture();
    return d ? d.crate !== part : waiting(part) !== null;
  };
  /**
   * (Plan L4, the Lifecycle's new guard) Was `cause` a visitor's placing of `part`: the transaction of a let-go or a
   * set-down of that very part, still on the stack? An eject's press, an undo's or a reset's restore, the crew and the
   * system are not, nor another action the part's release window was handed to (§ E5 D2: then it waits on the collar).
   */
  const placing = (cause: Cause, part: Id): boolean => isTxn(cause) && ctx.history.stack().some((t) => t.id === cause && (t.kind === 'release' || t.kind === 'place') && t.subject === part);

  /** What a control wanted instead (W3: a refused press), as the slip the world prints: never a bare refusal. */
  function slip(wanted: string): true {
    ctx.emit({ type: 'card', by: spec.id, content: wanted });
    return true;
  }

  /**
   * THE writer of the dock (plan Lifecycle "Dock"): `docked` writes the crate's location `in` the chuck; `empty` writes
   * it standing on the collar (plan L4, M6), with the changes that gather the fixture's loose parts back, in one batch,
   * whole or not at all.
   * Refused by name: a dock when docked (`dock.docked`), an eject when empty (`dock.empty`), and a batch the history
   * would not take whole (`dock.changed-since`: § E5 rule 7).
   */
  function writeDock(to: DockState, f: Fixture, cause: Cause): { readonly ok: true } | { readonly ok: false; readonly refused: string } {
    const from = dockState();
    if (!DOCK_NEXT[from].includes(to)) return { ok: false, refused: `dock.${from}` };
    const after: Location = to === 'docked' ? { at: 'in', station: spec.station, mouth: spec.chuck.mouth } : { at: 'rest', pose: onCollar(f.crate) };
    const changes: Change[] = [{ target: f.crate, field: 'location', after }, ...(to === 'empty' ? f.gather() : [])];
    if (!admits(ctx, changes, cause)) return { ok: false, refused: 'dock.changed-since' };
    ctx.commit(changes, cause);
    return { ok: true };
  }

  /**
   * THE writer of the run (plan Lifecycle "Run"): `running` begins `run` as work under `cause`; `idle` ends it
   * (`finished`, or `cancelled` with why), its job done. A step `RUN_NEXT` does not allow answers false and changes
   * nothing (the lever asks first and refuses a press while running by name: `slip.workstation.running`).
   */
  function setRun(to: 'running', f: Fixture, run: FixtureRun, cause: Cause, stop: number): boolean;
  function setRun(to: 'idle', why: 'finished' | 'undo' | 'eject' | 'reset'): boolean;
  function setRun(to: RunState, a?: Fixture | 'finished' | 'undo' | 'eject' | 'reset', run?: FixtureRun, cause?: Cause, stop?: number): boolean {
    const from: RunState = current ? 'running' : 'idle';
    if (!RUN_NEXT[from].includes(to)) return false;
    if (to === 'running') {
      const f = a as Fixture;
      const job: Job = ctx.history.work(cause!, spec.id, () => {
        // rule 10: an undo (or a reset) of its transaction drops it; said in `restored`, in this same step
        if (current?.job === job) {
          aborted = { fixture: current.fixture, stop: current.stop };
          current.run.cancel();
          current = null;
        }
      });
      if (!job.active) {
        run!.cancel();
        return false;
      }
      current = { fixture: f, run: run!, job, since: ctx.clock.step, next: ctx.clock.step + steps(T.firstBeat), stop: stop! };
      ctx.emit({ type: 'workstation.run', id: spec.id, fixture: f.id, stop: stop!, phase: 'started' });
      return true;
    }
    const c = current!;
    current = null;
    c.job.done();
    const why = a as 'finished' | 'undo' | 'eject' | 'reset';
    if (why !== 'finished') c.run.cancel();
    ctx.emit({ type: 'workstation.run', id: spec.id, fixture: c.fixture.id, stop: c.stop, phase: why === 'finished' ? 'finished' : 'cancelled', ...(why === 'finished' ? {} : { why }) });
    return true;
  }

  /** Take the docked crate into the machine's hands and sit it in the well; its fixture comes out. */
  function seat(f: Fixture, how: 'dock' | 'restore', cause: Cause): boolean {
    if (held !== f.crate) {
      const m = ctx.mode(f.crate);
      if (m === 'gone' || m === 'chute') ctx.launch(f.crate, seatOf(f.crate), [0, 0, 0], [0, 0, 0], null);
      if (!ctx.take(f.crate, spec.id)) return false;
      held = f.crate;
    }
    ctx.drive(f.crate, seatOf(f.crate), true);
    outNow = f;
    ctx.emit({ type: 'workstation.docked', id: spec.id, crate: f.crate, fixture: f.id, how });
    // (L3, H4) a docking by a hand asks the page to look at the fixture, as an opening crate asks for its card
    if (how === 'dock' && spec.look !== undefined) ctx.emit({ type: 'look', target: spec.look });
    const run = f.arrive(how, cause);
    if (run) {
      if (how === 'dock' && !current) setRun('running', f, run, cause, 0);
      else run.cancel();
    }
    return true;
  }

  /** The fixture back into its crate (its crate has left the chuck, or is leaving it). */
  function unseat(how: 'eject' | 'restore'): void {
    const f = outNow;
    if (!f) return;
    outNow = null;
    f.depart();
    ctx.emit({ type: 'workstation.undocked', id: spec.id, crate: f.crate, how });
  }

  /**
   * Not taken (by the funnel; or, plan L4 fix round R5, a second crate by an occupied chuck): lifted out and set down at
   * `at` (taken, put there, let go: its fall and rest are `cause`'s).
   */
  function setAside(id: Id, cause: Cause, where: 'chuck' | 'funnel', wanted: string | null, at: Vec3): void {
    const op = ctx.pose(id);
    if (!op || !ctx.take(id, spec.id)) return;
    const to: Pose = { p: standing(id, at).p, q: qyaw(yawOf(op.q)) };
    // where it is set down is written now, under the placing (taken, it left the placing's window: without an entry the
    // placing's transaction would leave the stack before the part lands, and the lever could not take the placing back)
    const l: Location = { at: 'rest', pose: to };
    if (admits(ctx, [{ target: id, field: 'location', after: l }], cause)) ctx.commit([{ target: id, field: 'location', after: l }], cause);
    ctx.drive(id, to, true);
    ctx.release(id, [0, -0.3, 0], [0, 0, 0], cause);
    ctx.emit({ type: 'workstation.aside', id: spec.id, part: id, where, wanted });
  }

  /** W1: a part came to rest in the chuck. */
  function chuck(part: Part, cause: Cause): Outcome {
    if (part.kind !== 'crate') return { ok: true }; // anything else rests where it is
    // the docked crate itself, its place already the chuck (an undo docked it while a hand held it): back in the well
    if (inChuck(part.id)) {
      const f = fixtures.find((x) => x.crate === part.id);
      if (f) seat(f, 'restore', ctx.history.chargeMachine(part.id));
      return { ok: true };
    }
    const f = fixtures.find((x) => x.crate === part.id);
    // (plan L4, M6) docked only by a visitor's placing of this crate: a rest that was not one (the eject's own, an undo's
    // or a reset's restore, the crew's, a knock, the system's) leaves it standing where it is, as any part rests, and it
    // waits there for the hand. (Fix round 1's note on older placings: a crate's rest is offered charged to the release
    // window (the newest transaction's, history.ts D2), to the system, or to a cause a unit gave as it let the crate go;
    // the chute's return and a crate Fetch drops after a shove are older placings, and neither lands here. With the
    // placing required to be of this very crate and still on the stack, an older placing can dock it only if a newer
    // action has not written its place since; with ONE crate that has a fixture no harm can come of it. WHEN A SECOND
    // CRATE GETS A FIXTURE, bring back the newest-placing guard, with a test that uses the stand-in second fixture.)
    if (!placing(cause, part.id)) return { ok: true };
    // one at a time: a second crate while one is docked, or while one already waits on the collar, is lifted out and set
    // down at the reject place, under its placing, and the slip says why (plan L4 fix round, R5; `pre` catches one let
    // go there at once, before the engine parts the two; this is the one that came to rest there some other way)
    if (occupied(part.id)) {
      setAside(part.id, cause, 'chuck', S.oneAtATime, spec.funnel.out);
      return { ok: false, wanted: S.oneAtATime };
    }
    if (!f) return { ok: false, wanted: S.noFixture };
    // (refused by § E5 rule 7, a newer action having written its place: it rests where it lies, as the world records)
    if (!writeDock('docked', f, cause).ok) return { ok: true };
    lamp.used(part.id);
    seat(f, 'dock', cause);
    return { ok: true };
  }

  /** W5: a part in the funnel, by `cause`'s placing: offered to the docked fixture, or set down in front of it. */
  function funnel(id: Id, cause: Cause): void {
    const f = outNow;
    if (f && f.feed(id, cause)) {
      lamp.used(id);
      ctx.emit({ type: 'workstation.fed', id: spec.id, part: id, fixture: f.id });
      return;
    }
    setAside(id, cause, 'funnel', S.notWanted, spec.funnel.out);
    if (isTxn(cause)) slip(S.notWanted);
  }
  const inFunnel = (p: Vec3): boolean => {
    const c = spec.funnel.c;
    return Math.hypot(p[0] - c[0], p[2] - c[2]) <= spec.funnel.r && Math.abs(p[1] - c[1]) <= spec.funnel.h / 2;
  };
  const isRobot = (id: Id): boolean => ctx.part(id)?.kind === 'robot' || ctx.scene.parts.some((p) => p.id === id && p.crewBody === true);

  /** W3: the lever. */
  function lever(): boolean {
    ctx.emit({ type: 'handle.worked', id: spec.lever.id });
    const f = outNow;
    if (!f) return slip(S.empty);
    if (current) return slip(S.running);
    const k = carriage();
    if (k >= f.stops) return slip(S.noTray);
    const run = f.run(k);
    if ('wanted' in run) return slip(run.wanted);
    const t = handleTxn(ctx, gesture(), 'press', spec.lever.id);
    lamp.used();
    setRun('running', f, run, t, k);
    return true;
  }

  /** W4: eject. */
  function eject(): boolean {
    ctx.emit({ type: 'handle.worked', id: spec.eject.id });
    const f = dockedFixture();
    if (!f || outNow !== f || held !== f.crate) return slip(S.empty);
    const t = handleTxn(ctx, gesture(), 'press', spec.eject.id);
    const w = writeDock('empty', f, t);
    if (!w.ok) {
      // (a race nobody can see: the history would not take the eject whole. The handle twitches; no slip, which would say
      // something untrue; the run, if any, goes on)
      beat.hit(1);
      ctx.emit({ type: 'misfire', id: spec.eject.id, level: 1 });
      return true;
    }
    if (current) setRun('idle', 'eject');
    lamp.used();
    unseat('eject');
    // (L3, H4) and the page looks back to where it was, if the look still holds the camera
    if (spec.look !== undefined) ctx.emit({ type: 'look.back', target: spec.look });
    // the crate out of the machine's hands, standing on the collar's top (its place is already written there, under the
    // press); its rest there is the press's, not a placing, so it does not dock again (`chuck`) until a hand sets it there
    held = null;
    ctx.drive(f.crate, onCollar(f.crate), true);
    ctx.release(f.crate, [0, 0, 0], [0, 0, 0], t);
    return true;
  }

  /** W2: the handwheel. */
  function turn(intent: Intent): boolean {
    const n = Math.max(1, stopsNow());
    const k = intent.type === 'turn' ? Math.round(Math.min(1, Math.max(0, intent.value)) * (n - 1)) : (Math.min(carriage(), n - 1) + 1) % n;
    ctx.emit({ type: 'handle.worked', id: spec.handwheel.id, value: n > 1 ? k / (n - 1) : 0 });
    lamp.used();
    if (k === carriage()) return true;
    const t = handleTxn(ctx, intent.type === 'turn' ? wheel : gesture(), 'turn', spec.handwheel.id);
    ctx.commit([{ target: spec.id, field: CARRIAGE, after: k }], t);
    return true;
  }

  const unit: WorkstationUnit = {
    id: spec.id,
    station: spec.station,
    name: spec.name,
    affordances: [],
    tell() {
      lamp.tell();
      ctx.emit({ type: 'tell', id: spec.lever.id });
    },
    misfire(level) {
      beat.hit(level);
      ctx.emit({ type: 'misfire', id: spec.id, level });
    },

    intent(intent: Intent): boolean {
      if (ctx.bracketed) return false;
      if ((intent.type === 'turn' || intent.type === 'press') && intent.id === spec.handwheel.id) return turn(intent);
      if (intent.type === 'press' && intent.id === spec.lever.id) return lever();
      if (intent.type === 'press' && intent.id === spec.eject.id) return eject();
      return false;
    },

    accept(part: Part, cause: Cause, mouth: Id): Outcome {
      if (ctx.bracketed) return { ok: true };
      if (mouth === spec.chuck.mouth) return chuck(part, cause);
      if (mouth === spec.funnel.mouth && !isRobot(part.id)) funnel(part.id, isTxn(cause) ? cause : 'system');
      return { ok: true };
    },
    abort() {
      // (rule 10 drops a run through its job's own abort)
    },

    keeps(part: Id): boolean {
      // the docked crate is out of the hand's reach (and the crew's): eject is the way out
      return part === held;
    },

    lost(part: Id, why: LostReason) {
      if (part === held) {
        held = null;
        return;
      }
      ownerOf(part)?.lost(part, why);
    },

    pre() {
      if (ctx.bracketed) return;
      // the dock as its durable state says (a safety net: undo, reset and eject already keep the two together). A crate
      // whose place an undo made the chuck while a hand held it is not snatched back when let go: it docks if it comes
      // to rest in the chuck (`chuck`), and otherwise its new place is written where it lands, as any part's.
      const d = dockedFixture();
      if (outNow && outNow !== d) {
        if (current?.fixture === outNow) setRun('idle', 'undo');
        unseat('restore');
      }
      for (const f of fixtures) f.pre();
      // (plan L4 fix round, R5) a second crate let go in the chuck's mouth while one is docked or waits there: set down at
      // the reject place at once, in the step after it was let go and before the engine has moved it (a crate set there
      // by tap-then-tap or the keys is put at the collar's drop point, inside the first: left there, the engine would
      // part the two and throw the first about)
      // (the crate is one let go a step ago: the world reads where a part is after the engine's step, so this is the first
      // step it is seen there. The engine has had one step to part the two: the waiting crate, pushed, is stood back
      // where its place says, still: it is not moved, and its place is not written)
      const lastFresh = [...fresh];
      fresh.clear();
      for (const id of lastFresh) {
        if (ctx.mode(id) !== 'free' || ctx.part(id)?.kind !== 'crate') continue;
        const p = ctx.pose(id);
        const v = ctx.velocity(id);
        if (!p || !v || !inMouth(p.p) || Math.hypot(...v.linvel) > T.funnelSpeed || !occupied(id)) continue;
        let cause: Cause = ctx.history.chargeMachine(id);
        if (cause === 'crew') cause = 'system';
        const w = dockedFixture() ? null : waiting(id);
        setAside(id, cause, 'chuck', S.oneAtATime, spec.funnel.out);
        if (isTxn(cause)) slip(S.oneAtATime);
        const l = w ? loc(w) : undefined;
        if (w && l?.at === 'rest' && ctx.take(w, spec.id)) {
          ctx.drive(w, l.pose, true);
          ctx.release(w, [0, 0, 0], [0, 0, 0], null);
        }
      }
      // W5: the funnel (a part free for a step at least, slow, its middle in the funnel)
      for (const id of ctx.parts()) {
        if (ctx.mode(id) !== 'free') {
          freeBefore.delete(id);
          continue;
        }
        if (!freeBefore.has(id)) {
          freeBefore.add(id);
          fresh.add(id);
          continue;
        }
        const p = ctx.pose(id);
        const v = ctx.velocity(id);
        if (!p || !v || !inFunnel(p.p) || Math.hypot(...v.linvel) > T.funnelSpeed || isRobot(id)) continue;
        let cause: Cause = ctx.history.chargeMachine(id);
        if (cause === 'crew') cause = 'system';
        freeBefore.delete(id);
        funnel(id, cause);
      }
      // W3: the run, a beat at a time
      const c = current;
      if (c && ctx.clock.step >= c.next) {
        if (outNow !== c.fixture) setRun('idle', 'undo');
        else {
          const cause = jobCause(ctx, c.job);
          if (cause === null) setRun('idle', 'undo');
          else {
            const out = c.run.beat((changes) => c.job.commit(changes), cause);
            if (current === c) {
              if (out === 'done') setRun('idle', 'finished');
              else c.next = ctx.clock.step + steps(T.beat);
            }
          }
        }
      }
    },

    restored(restores: readonly Restore[]) {
      const all = resetting;
      resetting = false;
      if (aborted) {
        ctx.emit({ type: 'workstation.run', id: spec.id, fixture: aborted.fixture.id, stop: aborted.stop, phase: 'cancelled', why: all ? 'reset' : 'undo' });
        aborted = null;
      }
      // the dock as the restored locations say: out of the chuck, its fixture goes back in; back in, it comes out again
      const d = dockedFixture();
      if (outNow && outNow !== d) unseat('restore');
      if (d && (held !== d.crate || outNow !== d)) {
        if (ctx.mode(d.crate) !== 'held') seat(d, 'restore', 'system');
      }
      for (const f of fixtures) f.restored(restores, all);
    },

    reset() {
      resetting = true;
      if (current) {
        aborted = { fixture: current.fixture, stop: current.stop };
        current.job.done();
        current.run.cancel();
        current = null;
      }
      freeBefore.clear();
      fresh.clear();
      for (const f of fixtures) f.reset();
      beat.reset();
      lamp.reset();
    },

    bracket(on: boolean) {
      for (const f of fixtures) f.bracket(on);
    },

    heard(events: readonly SimEvent[]) {
      for (const f of fixtures) f.heard(events);
    },

    view(): WorkstationView {
      const c = current;
      return {
        kind: 'workstation',
        id: spec.id,
        station: spec.station,
        lamp: lamp.state(c !== null),
        misfire: beat.view(),
        crate: dockedFixture()?.crate ?? null,
        carriage: carriage(),
        stops: stopsNow(),
        handwheel: spec.handwheel.id,
        lever: spec.lever.id,
        eject: spec.eject.id,
        run: c ? { fixture: c.fixture.id, stop: c.stop, phase: c.run.state.phase, since: (ctx.clock.step - c.since) / HZ } : null,
        fixture: outNow?.view() ?? null,
      };
    },
  };
  return unit;
}
