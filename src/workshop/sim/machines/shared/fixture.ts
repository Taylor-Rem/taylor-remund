/**
 * The fixture seam (plan L1, rule W6; REWRITE.md § G "The direction after P4's integration", parts 1, 2 and 5): the ONE
 * interface between the workstation (sim/machines/workstation.ts) and a crate's fixture. The machine is the same for
 * every crate; whatever makes a crate that crate (its fixture: trays, cups, its loose parts) comes out of the crate onto
 * the machine's bed when the crate docks, and goes back in when it is ejected. A second fixture is a new file that
 * exports a `FixtureFactory`, one line in the scene (`WorkstationSpec.fixtures`), and its view added to the
 * `FixtureView` union in sim/types.ts (as every machine adds its view to `MachineView`, and its events to `SimEvent`);
 * the workstation is not edited.
 *
 * What the workstation owns (a fixture never does these):
 * - the chuck: docking a crate that has a fixture, under the visitor's placing, and refusing anything else;
 * - eject: cancelling any run, gathering the fixture's loose parts (`gather`), setting the crate down in front, shut;
 * - the carriage (a durable setting: which stop, 0-based, the handwheel has it at) and the lever: a run of the fixture
 *   at the carriage's stop, as work under the lever's transaction (`run`), stepped a beat at a time; one run at a time;
 * - the funnel: a part set in it is offered to the docked fixture (`feed`); what it does not take comes back out;
 * - the bed's geometry (`FixtureHost.bed`, `toBed`) and the rail (`FixtureHost.rail`): where a fixture's places are.
 *
 * What a fixture owns: its parts (loose parts of the scene, `stowedIn` one of its own places), their places on the
 * bed and the rail, every durable field it defines (on its own ids), its rules, its runs, and putting its parts where
 * their durable locations say whenever it comes out, an undo or a reset moves them, or it goes away.
 *
 * The rules a fixture keeps (the simulation's, § E4, § E5): it commits only through `host.ctx.commit` or a job it was
 * given, never while a Button rung is bracketed (`ctx.bracketed`); its parts in the workstation's custody are taken
 * with `ctx.take(part, host.id)` (the workstation hears `lost` and passes it on); it speaks in ids, never sentences;
 * it calls no other machine.
 */
import type { Cause, FixtureView, Id, Pose, Restore, SimEvent, StationId, Vec3 } from '../../types.ts';
import type { CommitResult, LostReason, SimContext } from '../../context.ts';
import type { Change } from '../../history.ts';

/** A point on the bed's face: `x` along the bed (world x), `s` down the slope from the upper way's top line, `out` off the face. */
export interface BedPoint {
  readonly x: number;
  readonly s: number;
  readonly out: number;
}

/** What the workstation gives a fixture as it is made. */
export interface FixtureHost {
  readonly ctx: SimContext;
  /** The workstation's unit id: the custodian of every fixture part on the machine (`ctx.take(part, host.id)`). */
  readonly id: Id;
  readonly station: StationId;
  /** A pose on the bed's face (a thing lying on it: turned with the bed's slant). */
  bed(x: number, s: number, out?: number): Pose;
  /** A world point in the bed's frame. */
  toBed(p: Vec3): BedPoint;
  /** Where the `k`-th of `n` things lies on the rail (the machine's: things wait there in their order), lying flat. */
  rail(k: number, n: number): Pose;
  /** Is this fixture out on the bed now (its crate docked and in the machine's custody)? */
  out(): boolean;
}

/** A run of a fixture (the lever's, or one it starts on its own as it arrives). Transient: never resumed after a reload. */
export interface FixtureRun {
  /**
   * One beat: at most one thing moves (a beat a token), committed through `commit` (the run's job: charged to the
   * transaction that started it; refused once that is undone, and by § E5 rule 7). Answers `beat` while there is more,
   * `done` when it has finished. A refused commit is the run's to handle (skip and say so), never to throw.
   */
  beat(commit: (changes: readonly Change[]) => CommitResult, cause: Cause): 'beat' | 'done';
  /** The workstation ended it before it finished (an undo of its transaction, an eject, a reset): nothing more happens. */
  cancel(): void;
  /** For the view: what it is doing now. */
  readonly state: { readonly stop: number; readonly phase: string };
}

/** What a fixture wanted instead (a content id for the slip), never a bare refusal. */
export interface FixtureWanted {
  readonly wanted: string;
}

export interface Fixture {
  readonly id: Id;
  /** The project crate that carries it. */
  readonly crate: Id;
  /** How many carriage stops it has (its trays the carriage can stand over): stops 0 .. stops - 1. */
  readonly stops: number;
  /** Its loose parts (each a part of the scene, `stowedIn` one of its places). */
  readonly parts: readonly Id[];
  /**
   * It came out onto the bed. `dock`: a visitor's placing docked its crate, under `cause`; `restore`: an undo or a reset
   * put its crate back in the chuck. It sets its parts where their locations say. A run it starts on its own (the
   * ledger's first deal, plan L9) is returned for the workstation to step under `cause`; never on `restore`.
   */
  arrive(how: 'dock' | 'restore', cause: Cause): FixtureRun | null;
  /** Its crate is being ejected: the changes that put its parts that are loose (on the bench, in the air) back in. */
  gather(): readonly Change[];
  /** Its crate has left the machine (ejected, undone, reset): its parts go back in the crate (out of the world). */
  depart(): void;
  /** A part set in the funnel, by `cause`'s placing: taken (committed under `cause`) or not wanted (it comes back out). */
  feed(part: Id, cause: Cause): boolean;
  /** The lever at stop `k`: a run, or what it wanted instead. */
  run(k: number): FixtureRun | FixtureWanted;
  // (the workstation asks only for a stop over one of its trays, 0 .. stops - 1: a stop past them is the machine's to refuse)
  /** Each step before physics while no rung is bracketed, out or away (its own timers; what only happens out, it checks `host.out()` for). */
  pre(): void;
  /** The world took one of its parts out of the workstation's custody. */
  lost(part: Id, why: LostReason): void;
  /** An undo or a reset put these fields back (`resetting`: "Reset the workshop"), all in this step. */
  restored(restores: readonly Restore[], resetting: boolean): void;
  /** "Reset the workshop" is about to put everything back: drop every job and timer. */
  reset(): void;
  /** Every event of the step, at its end (listen; never commit from here). */
  heard(events: readonly SimEvent[]): void;
  /** The Button's bracket opened or closed. */
  bracket(on: boolean): void;
  view(): FixtureView;
}

export type { FixtureView } from '../../types.ts';

export type FixtureFactory = (host: FixtureHost) => Fixture;

/** Is this cause a visitor's transaction (not the crew's, not the system's)? */
export const isTxn = (c: unknown): c is `t${number}` => typeof c === 'string' && /^t\d+$/.test(c);

/**
 * Would every one of these changes commit under `cause` (§ E5 rules 5 and 7, as the funnel will judge them)? The
 * funnel admits change by change, so a batch whose fields belong together (a token's place and its bounce; a crate's
 * place and the parts gathered into it) is asked first and committed whole or not at all: never half a move.
 */
export function admits(ctx: SimContext, changes: readonly Change[], cause: Cause): boolean {
  if (ctx.bracketed) return false;
  return changes.every((c) => ctx.history.admit(c, cause, ctx.writer(c.target, c.field) ?? 'settled'));
}

/**
 * The cause a job's commit will really be charged to (`history.ts` `work`: a transaction forgotten while its work was
 * pending commits as `system`), or null when the job can commit nothing more (done, cancelled, undone).
 */
export function jobCause(ctx: SimContext, job: { readonly active: boolean; readonly cause: Cause }): Cause | null {
  if (!job.active) return null;
  if (!isTxn(job.cause)) return job.cause;
  return ctx.history.stack().some((t) => t.id === job.cause) ? job.cause : 'system';
}
