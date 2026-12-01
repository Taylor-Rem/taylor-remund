/**
 * Plan L2 (the development page's `?work=1` only): the workstation, drawn as the wheel, and the ledger's fixture on it,
 * alive. Two views over one record of what is being shown (`WorkstationShow`, show.ts: the only transient
 * state there is), drawn from the simulation's `WorkstationView` and `LedgerFixtureView` and the step's events:
 *
 * THE MACHINE (kit/pieces/workstation/machine.ts; its static body merged into the set):
 *  - the chuck's iris opens as a hand brings a crate over it, clamps on a docked crate and shuts on an empty well; the
 *    lift goes down under the crate as it sinks into the well;
 *  - the crate's trip: set down in the chuck, it is drawn going down the well; ejected (or undone out), it waits in the
 *    well while the tokens fly home and the trays fold in, then rises out and is set down where the simulation has it;
 *  - the carriage stands over the stop the simulation says (easing there; while a hand drags the handwheel it follows
 *    the hand between stops), its handwheel turning with it, its pointer at the tray;
 *  - the lever goes down when pulled and stays down while the run it started works, then springs back; refused, it
 *    dips and comes back; eject is pulled out and springs back;
 *  - the great wheel, the ring gear, the change gears and the screw turn while the machine works (a run, a dock, an
 *    eject) and run down after; the run lamp is the station's lamp (§ B1: dark idle, steady while running, a tell).
 *
 * THE FIXTURE (kit/pieces/workstation/fixture.ts) and its tokens (drawn by the parts view, their piece registered here):
 *  - the train comes out of the port onto the bed when the crate docks and goes back in when it leaves;
 *  - each month's flag is up while the simulation says the month is flagged, on a spring that settles (it may be up a
 *    long while: a token lifted from one of its cups is in the hand); its lamp, when the flag is down, reads the month:
 *    amber right, red wrong;
 *  - a token in the machine's hands is drawn where the simulation has it, and each new place is a trip from where it
 *    was drawn (`WorkstationShow.token`): out of the crate onto the rail as it docks, a beat at a time as the run deals
 *    and wipes, into a cup as a hand's let-go is caught, back to the rail from the funnel; an undo's restores are the
 *    same trips run backwards, all at once; a token put away into its crate (ejected, gathered off the bench, undone)
 *    is drawn flying home into it;
 *  - a bounced payment's token wears a black rubber ring;
 *  - (plan L7, the mix) an earmarked payment's token wears an enamel ring in its row's colour, and that row's cups the
 *    same colour on their rims; general money and the general row are plain. Which payment is which, and whether there
 *    is general money at all, is the simulation's (each payment's `tier` and `general`, read every frame): the lanes,
 *    with none, are drawn as before;
 *  - a token held over an empty cup (or the bounced cup) shows where it will sit: a screen-door ghost in that cup, by the
 *    simulation's own catch rule (`LEDGER_FIXTURE_TUNING`).
 *
 * Cut (the plan's Lifecycle): an undo, a reset, an eject and a cancelled run cut every show in progress
 * (`WorkstationShow.cut`); a reset (and reduced motion, § B10) then draws the state at once, with no show.
 *
 * View only: nothing the simulation owns is written. Time is the simulation's (`Frame.time`).
 */
import { Box3, Group, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import type { Id, LedgerFixtureView, Pose, SimEvent, Vec3, WorkstationView, WorldView } from '../../sim/types.ts';
import type { Frame, StationView, StationViewFactory, ViewContext } from '../types.ts';
import type { BenchKit } from '../bench/station.ts';
import { LEDGER_FIXTURE, LEDGER_FIXTURE_SPEC, LEDGER_MIX, LEDGER_MONTHS, LEDGER_RAIL, WORKSTATION, bedGeometry, boardOfView, destination, ledgerLayout, type Destination } from '../../sim/index.ts';
import { CHUCK, LIFT, PORT, TRAY, WELL, bedFrame, workstation as machinePiece } from '../kit/pieces/workstation/machine.ts';
const TRAY_T = TRAY.t;
import { EARMARK, LEDGER_DIMS, TOKEN, ledgerFixture, ledgerToken, ledgerTrays } from '../kit/pieces/workstation/fixture.ts';
import { setTo, slide, turn } from '../kit/pieces/workstation/common.ts';
import { splitStatic } from '../stations/set.ts';
import { partsHooks, unhook, type PartsOverlay } from '../stations/parts.ts';
import { lampOn } from '../stations/station-lamp.ts';
import { DEV_PART_PIECES } from '../bench/part-pieces.ts';
import { WS_FEEL, WorkstationShow, tripAt } from './show.ts';

const W = WORKSTATION;
const F = LEDGER_FIXTURE;
/** Each payment's tier, in rail order (the default arrangement's rail): until the fixture's view says (it is out). */
const TIERS: readonly number[] = LEDGER_RAIL.flat();
/**
 * (Plan L7) How a token is drawn: its tier's coin, and its row's ring if it is earmarked money against general money
 * (null: no ring). Read from the simulation's payment, the arrangement's: `rings` is whether there is general money at
 * all (the lanes have none, and show no rings).
 */
export interface TokenLook {
  readonly tier: number;
  readonly mark: number | null;
}
export function tokenLooks(payments: readonly { readonly tier: number; readonly general: boolean }[]): TokenLook[] {
  const rings = payments.some((p) => p.general);
  return payments.map((p) => ({ tier: p.tier, mark: rings && !p.general && p.tier < EARMARK.length ? p.tier : null }));
}
/** (Plan L7) Which rows' cups wear their colour: a row earmarked money pays, while there is general money too. */
export function ringedRows(payments: readonly { readonly tier: number; readonly general: boolean }[]): boolean[] {
  const rings = payments.some((p) => p.general);
  return EARMARK.map((_, r) => rings && payments.some((p) => !p.general && p.tier === r));
}
/**
 * Until the fixture's view says (the default arrangement's; again after a reset, so a reset page draws what a fresh one does).
 * (Review 6 item 3, left on purpose: on `&ledger=lanes` these are still the mix's until the first docking and after a
 * reset, when the tokens are in their crate and unseen. The lanes are for comparison and are deleted when the owner
 * chooses; if they stay, derive these from the arrangement the page booted.)
 */
const DEFAULT_PAYMENTS = TIERS.map((tier) => ({ tier, general: LEDGER_MIX.general.includes(tier) }));
const DEFAULT_LOOKS = tokenLooks(DEFAULT_PAYMENTS);
const DEFAULT_ROWS = ringedRows(DEFAULT_PAYMENTS);
/** Show a token piece's nodes for `look` (its coin, its ring), on a realised token (`find` its node by name). */
function lookTo(find: (name: string) => Object3D | null, look: TokenLook): void {
  for (let t = 0; t < 3; t++) showNode(find(`coin-${t}`), t === look.tier);
  for (let r = 0; r < EARMARK.length; r++) showNode(find(`mark-${r}`), r === look.mark);
}
/** Where the carriage stands at each stop (x): the four month trays, then the fifth place (the bounced tray's). */
export const STOPS: readonly number[] = [...F.trays, F.bounced.x];
/** The machine's moving nodes (the rest is merged into the set). */
const MOVING = /^(blade-\d|lift|ring-gear|gear-1|gear-2|flywheel|screw|carriage|eject|run-lit|run-unlit)$/;
/** The lever's turn about its hub: at rest, pulled. Eject's travel out. */
const LEVER = { rest: 0.45, pulled: -0.55 } as const;
const EJECT_OUT = 0.06;
/** How far the train is drawn back into the headstock when it is in (from the bounced tray's place to inside the port). */
const TRAIN = F.bounced.x + LEDGER_DIMS.bounceW / 2 - PORT.x + 0.02;
/**
 * (Plan L4) Where the machine's own frame stands on the bench (`WORKSTATION.at`): the kit's numbers (`WELL`, `CHUCK`,
 * `LIFT`, `bedFrame`) are in that frame, the simulation's (`W`'s, every pose) on the bench. Both roots stand at it.
 */
const O: Vec3 = W.at;
const toBench = (p: readonly number[]): Vec3 => [p[0]! + O[0], p[1]! + O[1], p[2]! + O[2]];
const toMachine = (p: readonly number[]): Vec3 => [p[0]! - O[0], p[1]! - O[1], p[2]! - O[2]];
/** A point inside the docked crate (L3: it stands proud of the collar; out of sight in its body), on the bench: where a token comes from and goes home to while the crate is in. */
const IN_WELL: Vec3 = toBench([WELL.x, 1.25, WELL.z]);
/** (Plan L3, H4) A token's pick box reaches this far past its coin (units): 44 px across on a phone in the fixture's look. */
const TOKEN_PAD = 0.065;
/** The bed's face, both ways: the simulation's own (`bedGeometry`). */
const BED = bedGeometry(W.bed);
const onBed = (x: number, s: number, out = 0): Pose => BED.bed(x, s, out);
/** Where the ledger's places lie: the simulation's own layout of its fixture (`ledgerLayout`). */
const LAYOUT = ledgerLayout(LEDGER_FIXTURE_SPEC);
/** Token `i`'s own place on the rail (the simulation's `FixtureHost.rail`, lying flat on it). */
function railPose(i: number): Pose {
  const u = (i + 0.5) / F.tokens.length;
  const a = W.rail.from, b = W.rail.to;
  return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + F.tokenHalf[1], a[2] + (b[2] - a[2]) * u], q: [0, 0, 0, 1] };
}

/**
 * Where a token held at `p` would go if let go now: the simulation's one rule (`destination`, sim/machines/shared/
 * ledger-rail.ts), the same call the catch makes at the moment of release, on the same claims (`boardOfView`). No rule
 * of its own (review 3 item 1; tests/unit/view/workstation-ghost.test.ts fails if it has one).
 */
export function ghostDestination(fx: LedgerFixtureView, token: Id, p: readonly number[]): Destination {
  const i = fx.payments.findIndex((q) => q.part === token);
  return destination(LAYOUT, boardOfView(fx.payments), i, BED.toBed([p[0]!, p[1]!, p[2]!]));
}

/** The views' shared record, and what they read off each frame (made once per bench). */
interface Shared {
  show: WorkstationShow;
  /** This frame's drawn pose of each token and of the crate the overlay puts them in (null: as the parts view has it). */
  readonly draw: Map<Id, Pose>;
  /** Is the motion reduced, or a reset this frame: everything drawn where the state says, at once. */
  snap: boolean;
  /** When the crate last docked (its tokens rise out of it), or -Infinity. */
  dockedAt: number;
  /** The crate's pose as last drawn (where a trip starts from). */
  crateWas: Pose | null;
}

/** The two views (the machine, the fixture) for a bench whose scene has the workstation; the tokens' pieces registered. */
export function workstationViews(k: BenchKit): StationViewFactory[] {
  F.tokens.forEach((id, i) => DEV_PART_PIECES.set(id, () => ledgerToken({ seed: 300 + i })));
  const shared: Shared = { show: new WorkstationShow(LEDGER_MONTHS), draw: new Map(), snap: true, dockedAt: -Infinity, crateWas: null };
  return [machineView(k, shared), fixtureView(k, shared)];
}

const mA = new Matrix4();
const mB = new Matrix4();
const vA = new Vector3();
/**
 * Show or hide a node. A piece of more than one node is realised as one skinned mesh per material whose nodes are
 * bones (kit/realize.ts): a bone cannot be hidden, so a hidden node is scaled to nothing (as W3's sketch did).
 */
function showNode(o: Object3D | null | undefined, on: boolean): void {
  if (!o) return;
  const s = on ? 1 : 1e-4;
  if (o.scale.x !== s) o.scale.setScalar(s);
}
const shown = (o: Object3D | null | undefined): boolean => !!o && o.scale.x > 0.5;
/** A realised piece whose nodes travel far from where they were built: never culled by its rest bounds. */
function unculled(o: Object3D): Object3D {
  o.traverse((c) => {
    c.frustumCulled = false;
  });
  return o;
}
const qA = new Quaternion();
const sOne = new Vector3(1, 1, 1);

function machineView(k: BenchKit, sh: Shared): StationViewFactory {
  return (ctx: ViewContext): StationView => {
    const root = new Group();
    root.name = 'workstation';
    root.position.set(O[0], O[1], O[2]);
    ctx.scene.add(root);
    const whole = machinePiece({ seed: 21 });
    const live = splitStatic(whole, new Matrix4().makeTranslation(O[0], O[1], O[2]), (n) => MOVING.test(n), k.pool);
    const obj = unculled(ctx.realize(live));
    root.add(obj);
    const node = (n: string): Object3D | null => obj.getObjectByName(n) ?? null;
    const blades = Array.from({ length: 8 }, (_, i) => node(`blade-${i}`));
    const lift = node('lift'), ring = node('ring-gear'), g1 = node('gear-1'), g2 = node('gear-2'), wheel = node('flywheel'), screw = node('screw');
    const carriage = node('carriage'), handwheel = node('handwheel'), lever = node('lever'), eject = node('eject');
    const runLit = node('run-lit'), runUnlit = node('run-unlit');
    // the controls' pick targets: on the handles themselves (two ride the carriage). Each node is a bone (no meshes of
    // its own), so each target is a box in its node's frame: the handwheel's rim (its face along the node's +Y), the
    // lever from its hub to its ball (along +Y), eject's T-pull (its rod along +Y, the bar across X)
    // (the two sit side by side on the apron: the handwheel's box is the rim's and no more, so the lever's stands clear of it)
    if (handwheel) ctx.pickable(W.handwheel, handwheel, { box: new Box3(new Vector3(-0.136, -0.04, -0.136), new Vector3(0.136, 0.06, 0.136)), pad: 0.012 });
    if (lever) ctx.pickable(W.lever, lever, { box: new Box3(new Vector3(-0.05, 0.03, -0.03), new Vector3(0.05, 0.3, 0.08)), pad: 0.025 });
    if (eject) ctx.pickable(W.eject, eject, { box: new Box3(new Vector3(-0.11, -0.01, -0.035), new Vector3(0.11, 0.11, 0.035)), pad: 0.04 });
    // the two mouths, for a hand that taps a thing and then taps where it goes (the boot makes a mouth a target only
    // while something is held): the chuck's collar and well, the funnel's cup
    const mouthAt = (id: Id, at: readonly number[], box: Box3): void => {
      const g = new Group();
      g.name = `ws-mouth:${id}`;
      g.position.set(at[0]!, at[1]!, at[2]!);
      root.add(g);
      ctx.pickable(id, g, { box, pad: 0.02 });
    };
    mouthAt(W.chuck, [WELL.x, CHUCK.top, WELL.z], new Box3(new Vector3(-CHUCK.out, -0.12, -CHUCK.out), new Vector3(CHUCK.out, 0.08, CHUCK.out)));
    mouthAt(W.funnelMouth, toMachine(W.funnel.c), new Box3(new Vector3(-W.funnel.r, -0.12, -W.funnel.r), new Vector3(W.funnel.r, 0.22, W.funnel.r)));
    // (L3, H4) what the page looks at when the crate docks: the fixture's trays and the rail behind them (never pressed)
    {
      const g = new Group();
      g.name = 'ws-look';
      root.add(g);
      ctx.pickable(W.look, g, { box: new Box3(new Vector3(F.trays[0]! - 0.17, 0.85, -0.97), new Vector3(F.bounced.x + 0.14, 1.42, -0.2)), pad: 0, active: () => false });
    }

    const show = sh.show;
    let overlay: PartsOverlay | null = null;
    const crateId = F.crate;

    /** The cut and the shows the step's events begin (an undo, a reset, a dock, an eject, a lever). */
    const events = (evs: readonly SimEvent[], w: WorldView, now: number): void => {
      let cut = false;
      for (const e of evs) {
        if (e.type === 'reset') {
          cut = true;
          sh.snap = true;
        } else if (e.type === 'undone' || (e.type === 'workstation.run' && e.phase === 'cancelled') || (e.type === 'workstation.undocked' && e.how === 'eject')) cut = true;
      }
      if (cut) show.cut();
      if (sh.snap) return;
      for (const e of evs) {
        if (e.type === 'handle.worked' && e.id === W.lever) show.lever = now;
        else if (e.type === 'handle.worked' && e.id === W.eject) show.eject = now;
        else if (e.type === 'workstation.docked' && e.crate === crateId) {
          sh.dockedAt = now;
          const from = sh.crateWas ?? w.motion(crateId)?.pose ?? null;
          // set down in the chuck: straight down the well; put back (an undo of an eject): up over the collar and down
          if (from) show.crate = { id: crateId, trip: e.how === 'dock' ? { from, t0: now, dur: WS_FEEL.sink, h: 0, straight: true } : { from, t0: now, dur: WS_FEEL.crateOut, h: 2.2 } };
          show.traysTo(1, now, e.how === 'dock' ? WS_FEEL.traysAfter : WS_FEEL.sink * 0.6, WS_FEEL.trays);
        } else if (e.type === 'workstation.undocked' && e.crate === crateId) {
          // the train folds back in; the crate waits in the well for its tokens, then rises out to where it now is: ejected,
          // straight up the well onto the lift at the collar's top, where it waits for the hand (plan L4, M6); undone, over
          // the collar to where it was before
          show.traysTo(0, now, 0, WS_FEEL.traysIn);
          const from: Pose = { p: [W.well[0], W.well[1] + (w.halfExtents(crateId)?.[1] ?? 0.4), W.well[2]], q: [0, 0, 0, 1] };
          show.crate = { id: crateId, trip: e.how === 'eject' ? { from, t0: now + WS_FEEL.crateOutAfter, dur: WS_FEEL.crateOut, h: 0, straight: true } : { from, t0: now + WS_FEEL.crateOutAfter, dur: WS_FEEL.crateOut, h: 2.2 } };
        }
      }
    };

    const view: StationView = {
      root,
      update(frame: Frame) {
        const w = frame.world;
        const now = frame.time;
        const dt = Math.min(frame.dt, 0.1);
        const v = w.machine(W.unit) as WorkstationView | undefined;
        if (!v || v.kind !== 'workstation') return;
        // the overlay goes last (over the undo's hops: the crate's and the tokens' trips are this machine's to draw)
        if (!overlay) {
          overlay = {
            pose(id, _f, m) {
              const p = sh.draw.get(id);
              if (!p) return false;
              m.compose(vA.set(p.p[0], p.p[1], p.p[2]), qA.set(p.q[0], p.q[1], p.q[2], p.q[3]), sOne);
              return true;
            },
          };
          partsHooks(ctx.scene).overlays.push(overlay);
        }
        sh.snap = sh.snap || ctx.reducedMotion || w.reducedMotion;
        events(frame.events, w, now);
        if (sh.snap) show.cut();
        sh.draw.delete(crateId);

        // ── the crate's trip ──
        const cm = w.motion(crateId);
        if (cm && w.mode(crateId) !== 'held' && w.mode(crateId) !== 'gone') {
          const at = show.crateAt(crateId, cm.pose, now);
          if (at) sh.draw.set(crateId, at);
          sh.crateWas = at ?? cm.pose;
        } else {
          if (show.crate?.id === crateId) show.crate = null;
          sh.crateWas = cm?.pose ?? null;
        }
        const crateP = sh.draw.get(crateId)?.p ?? cm?.pose.p ?? null;
        const crateHalf = w.halfExtents(crateId)?.[1] ?? 0.4;

        // ── the iris and the lift ──
        const docked = v.crate !== null;
        const held = w.holding()?.id ?? null;
        // (plan L4: the kit's numbers are the machine's own frame; a pose is on the bench)
        const near = (p: readonly number[] | null | undefined): boolean => !!p && Math.hypot(p[0]! - O[0] - WELL.x, p[2]! - O[2] - WELL.z) < 0.9 && p[1]! < CHUCK.top + 1.6;
        const heldCrate = held !== null && w.part(held)?.kind === 'crate' && near(w.motion(held)?.pose.p);
        const inWell = crateP !== null && Math.hypot(crateP[0] - O[0] - WELL.x, crateP[2] - O[2] - WELL.z) < 0.3 && crateP[1] - crateHalf < LIFT.up + 0.05;
        // (plan L4, M6) an ejected crate standing on the lift at the collar's top, waiting for the hand (not docked)
        const waiting = inWell && !docked && show.crate === null && crateP !== null && crateP[1] - crateHalf > LIFT.up - 0.05;
        // open for a crate brought over it or on its way in or out, or waiting on the lift for the hand; clamped on it as it
        // goes down; nearly shut over it in the well (a crate is in there: the trays on the bed say whose); shut on an empty well
        const sinking = show.crate !== null && inWell;
        // (L3: a docked crate stands proud of the collar: the iris stays clamped round it)
        const irisGoal = heldCrate || waiting || (show.crate !== null && !inWell) ? CHUCK.open : sinking || docked || inWell ? CHUCK.clampL : CHUCK.shut;
        show.iris = show.iris === null || sh.snap ? irisGoal : show.iris + (irisGoal - show.iris) * (1 - Math.exp(-WS_FEEL.irisRate * dt));
        for (const b of blades) if (b) turn(b, 'y', show.iris);
        if (lift) {
          // the lift's plate under the crate's foot while the crate is in the well; up at the collar otherwise
          const bottom = inWell && crateP ? crateP[1] - crateHalf : LIFT.up;
          show.lift = Math.max(LIFT.down - LIFT.up, Math.min(0, bottom - LIFT.up));
          slide(lift, [0, 1, 0], show.lift);
        }

        // ── the carriage and its handwheel ──
        const n = Math.max(1, v.stops);
        const working = frame.working?.id === W.handwheel ? frame.working.value : null;
        const goalX = working !== null ? stopX(working * (n - 1)) : STOPS[Math.min(v.carriage, STOPS.length - 1)]!;
        show.carriage = show.carriage === null || sh.snap ? goalX : show.carriage + (goalX - show.carriage) * (1 - Math.exp(-WS_FEEL.carriageRate * dt));
        if (carriage) slide(carriage, [1, 0, 0], show.carriage);
        if (handwheel) turn(handwheel, 'y', ((show.carriage - STOPS[0]!) / (STOPS[1]! - STOPS[0]!)) * WS_FEEL.wheelPerStop);

        // ── the lever and eject ──
        const running = v.run !== null;
        const lu = (now - show.lever) / WS_FEEL.lever;
        const dip = lu >= 0 && lu < 1 ? Math.sin(Math.PI * Math.min(1, lu * 1.6)) : 0;
        const leverGoal = running ? LEVER.pulled : LEVER.rest + (LEVER.pulled - LEVER.rest) * dip;
        const l0 = show.leverTurn;
        show.leverTurn = l0 === null || sh.snap ? leverGoal : l0 + (leverGoal - l0) * (1 - Math.exp(-(running || dip > 0 ? 30 : 12) * dt));
        if (lever) turn(lever, 'z', show.leverTurn);
        const eu = (now - show.eject) / WS_FEEL.eject;
        if (eject) slide(eject, [0, 1, 0], eu >= 0 && eu < 1 ? EJECT_OUT * Math.sin(Math.PI * eu) : 0);

        // ── the drive: the great wheel, the gears, the screw; the run lamp ──
        const working2 = running || show.busy(now);
        const goalV = working2 && !sh.snap ? WS_FEEL.wheelSpeed : 0;
        show.wheel.v += (goalV - show.wheel.v) * (1 - Math.exp(-(goalV > show.wheel.v ? WS_FEEL.wheelSpinUp : WS_FEEL.wheelSpinDown) * dt));
        show.wheel.a += show.wheel.v * dt;
        const a = show.wheel.a;
        if (wheel) turn(wheel, 'z', -a);
        if (ring) turn(ring, 'y', a * 0.2);
        if (g1) turn(g1, 'y', -a * 1.0);
        if (g2) turn(g2, 'y', a * 1.5);
        if (screw) turn(screw, 'x', a * 2);
        const lit = lampOn(v.lamp, now);
        showNode(runLit, lit);
        showNode(runUnlit, !lit);
      },
      dispose() {
        if (overlay) unhook(partsHooks(ctx.scene).overlays, overlay);
        root.removeFromParent();
      },
    };
    return view;
  };
}

/** The carriage's x at a fractional stop (between two stops, a hand dragging the handwheel). */
function stopX(k: number): number {
  const i = Math.max(0, Math.min(STOPS.length - 1, Math.floor(k)));
  const j = Math.min(STOPS.length - 1, i + 1);
  const t = Math.max(0, Math.min(1, k - i));
  return STOPS[i]! + (STOPS[j]! - STOPS[i]!) * t;
}

function fixtureView(_k: BenchKit, sh: Shared): StationViewFactory {
  return (ctx: ViewContext): StationView => {
    const root = new Group();
    root.name = 'workstation-fixture';
    root.position.set(O[0], O[1], O[2]);
    ctx.scene.add(root);
    const L = { trays: F.trays, ranks: F.ranks, bounced: F.bounced };
    const fobj = unculled(ctx.realize(ledgerFixture(L, { seed: 51 })));
    root.add(fobj);
    const specs = ledgerTrays(L);
    const trays = specs.map((s) => ({ spec: s, o: fobj.getObjectByName(s.id) ?? null }));
    // (L3, H3) each cup, and the bounced cup, a tap target for a held token (the scene's mouths: the boot makes a mouth a
    // target only while something is held): riding its tray (a bone; a tray in its crate is scaled to nothing)
    for (const t of trays) {
      if (!t.o) continue;
      const at = (id: string, s: number, r: number): void => {
        const g = new Group();
        g.name = `ws-mouth:${id}`;
        g.position.set(0, TRAY_T, s);
        t.o!.add(g);
        ctx.pickable(id, g, { box: new Box3(new Vector3(-r, 0, -r), new Vector3(r, 0.09, r)), pad: 0.01 });
      };
      if (t.spec.month === null) at(W.bouncedMouth, F.bounced.s, LEDGER_DIMS.bounceR + 0.01);
      else F.ranks.forEach((s, r) => at(`${W.cupMouth}-${t.spec.month}-${r}`, s, LEDGER_DIMS.cupR + 0.005));
    }
    const flags = Array.from({ length: LEDGER_MONTHS }, (_, m) => fobj.getObjectByName(`ledger-m${m}-flag`) ?? null);
    const lamps = Array.from({ length: LEDGER_MONTHS }, (_, m) => ({ lit: fobj.getObjectByName(`ledger-m${m}-lamp-lit`) ?? null, red: fobj.getObjectByName(`ledger-m${m}-lamp-red`) ?? null, off: fobj.getObjectByName(`ledger-m${m}-lamp-unlit`) ?? null }));
    // tokens flying home into their crate (out of the world: the parts view no longer draws them): one per token
    const homes = new Map<Id, Object3D>();
    F.tokens.forEach((id, i) => {
      const g = new Group();
      g.name = `ws-home:${id}`;
      const o = ctx.realize(ledgerToken({ seed: 300 + i }));
      o.position.y = -TOKEN.t / 2;
      g.add(o);
      g.visible = false;
      root.add(g);
      homes.set(id, g);
    });
    // the ghost: where a held token will sit if let go now (a screen door, half there)
    const ghost = new Group();
    ghost.name = 'ws-ghost';
    const go = ctx.realize(ledgerToken({ seed: 299 }));
    go.position.y = -TOKEN.t / 2;
    ghost.add(go);
    ghost.visible = false;
    root.add(ghost);
    const ghostFade = { value: 0.55 };
    /** Where the ghost shows (`cup<m><r>`, `bounced`), or null. */
    let ghostAt: string | null = null;
    ctx.materials.fade?.(go, ghostFade);
    const nodeOf = new Map<string, Object3D | null>();
    const padded = new WeakSet<Object3D>();
    /** A node of a token as the parts view drew it (its `band`, `coin-<t>`, `mark-<r>`). */
    const tokenNode = (id: Id, name: string): Object3D | null => {
      const k = `${id}/${name}`;
      let b = nodeOf.get(k);
      if (b === undefined || (b && !b.parent)) {
        b = ctx.scene.getObjectByName(`part:${id}`)?.getObjectByName(name) ?? null;
        if (b) nodeOf.set(k, b);
      }
      return b ?? null;
    };
    const band = (id: Id): Object3D | null => tokenNode(id, 'band');
    // (plan L7) the earmarked rows' coloured rims, a node per cup
    const rims = Array.from({ length: LEDGER_MONTHS }, (_, m) => EARMARK.map((_, r) => fobj.getObjectByName(`ledger-m${m}-rim-${r}`) ?? null));
    /** How each token is drawn: as the fixture's view last said (it says while it is out). */
    let looks: TokenLook[] = DEFAULT_LOOKS;
    let rows: boolean[] = DEFAULT_ROWS;
    const show = sh.show;
    /** What is drawn (for the tests: a fresh page's and a reset page's must be the same). */
    root.userData['drawn'] = () => ({
      trays: show.traysAt(Infinity),
      trayVisible: trays.map((t) => shown(t.o)),
      flags: show.flags.map((f) => Math.round(f.a * 1000) / 1000),
      lamps: lamps.map((l) => (shown(l.lit) ? 'amber' : shown(l.red) ? 'red' : 'off')),
      tokens: Object.fromEntries(F.tokens.map((id) => [id, sh.draw.get(id)?.p.map((x) => Math.round(x * 1000) / 1000) ?? null])),
      homes: [...homes.values()].filter((h) => h.visible).length,
      ghost: ghostAt,
      flights: show.flights.size,
      crate: show.crate !== null,
      // (review 3 item 5) the machine's half: the iris, the lift, the carriage, the lever, the wheel's speed, the crate's trip
      iris: show.iris === null ? null : Math.round(show.iris * 1000) / 1000,
      lift: show.lift === null ? null : Math.round(show.lift * 1000) / 1000,
      carriage: show.carriage === null ? null : Math.round(show.carriage * 1000) / 1000,
      lever: show.leverTurn === null ? null : Math.round(show.leverTurn * 1000) / 1000,
      wheel: Math.round(show.wheel.v * 1000) / 1000,
      cratePose: sh.draw.get(F.crate)?.p.map((x) => Math.round(x * 1000) / 1000) ?? null,
      // (plan L7) each token's coin and ring as drawn (from its realised nodes), and which rows' cups wear their colour
      coins: F.tokens.map((id) => [0, 1, 2].findIndex((t) => shown(tokenNode(id, `coin-${t}`)))),
      marks: F.tokens.map((id) => { const r = EARMARK.findIndex((_, k) => shown(tokenNode(id, `mark-${k}`))); return r < 0 ? null : r; }),
      rims: rims.map((ms) => ms.map((o) => shown(o))),
    });

    const view: StationView = {
      root,
      update(frame: Frame) {
        const w = frame.world;
        const now = frame.time;
        const dt = Math.min(frame.dt, 0.1);
        const v = w.machine(W.unit) as WorkstationView | undefined;
        if (!v || v.kind !== 'workstation') return;
        const fx = v.fixture?.kind === 'ledger-fixture' ? v.fixture : null;
        const snap = sh.snap;
        // (plan L7) earmarked and general money, as the simulation says
        if (frame.events.some((e) => e.type === 'reset')) {
          looks = DEFAULT_LOOKS;
          rows = DEFAULT_ROWS;
        }
        if (fx) {
          looks = tokenLooks(fx.payments);
          rows = ringedRows(fx.payments);
        }
        for (const ms of rims) ms.forEach((o, r) => showNode(o, !!rows[r]));

        // ── the train ──
        const out = fx !== null ? 1 : 0;
        if (snap) show.trays = { at: out, from: out, to: out, t0: 0, dur: 0 };
        else if (show.trays.to !== out) show.traysTo(out, now, 0, out ? WS_FEEL.trays : WS_FEEL.traysIn);
        const u = show.traysAt(now);
        const bf = bedFrame();
        let any = false;
        for (const t of trays) {
          if (!t.o) continue;
          const x = t.spec.x - (1 - u) * TRAIN;
          const on = u > 0 && x + t.spec.w / 2 > PORT.x + 0.01;
          if (on) setTo(t.o, mA.copy(bf).multiply(mB.makeTranslation(x, 0, 0)));
          showNode(t.o, on);
          any ||= on;
        }
        // (no tray out: the fixture is in its crate, and draws nothing at all: its draw calls are saved)
        fobj.visible = any;

        // ── the months: flags and lamps ──
        for (let m = 0; m < LEDGER_MONTHS; m++) {
          const mv = fx?.months[m];
          const a = show.flag(m, !!mv?.flagged, dt, snap);
          if (flags[m]) turn(flags[m]!, 'z', a);
          const l = lamps[m]!;
          const state = !mv || mv.flagged ? 'off' : mv.right ? 'amber' : 'red';
          showNode(l.lit, state === 'amber');
          showNode(l.red, state === 'red');
          showNode(l.off, state === 'off');
        }

        // ── the tokens ──
        const crateInWell = v.crate !== null || show.crate !== null;
        const crateP = sh.draw.get(F.crate)?.p ?? w.motion(F.crate)?.pose.p ?? null;
        const crateTop: Vec3 = crateInWell || !crateP ? IN_WELL : [crateP[0], crateP[1], crateP[2]];
        const tiers = fx?.payments.map((p) => p.tier) ?? TIERS;
        for (let i = 0; i < F.tokens.length; i++) {
          const id = F.tokens[i]!;
          const mode = w.mode(id);
          const m = w.motion(id);
          sh.draw.delete(id);
          const pay = fx?.payments[i];
          const b = band(id);
          showNode(b, !!(pay?.bounced ?? (w.setting(id, 'bounced') === true)));
          lookTo((n) => tokenNode(id, n), looks[i] ?? DEFAULT_LOOKS[i]!);
          // (plan L3, H4) a token is a target a finger can find: its pick box grown past the coin (the parts view made it)
          const pg = ctx.scene.getObjectByName(`part:${id}`);
          if (pg && !padded.has(pg)) {
            padded.add(pg);
            ctx.pickable(id, pg, { pad: TOKEN_PAD });
          }
          if (mode === 'machine' && m) {
            // in the machine's hands: where the simulation has it, every new place a trip from where it was drawn
            let start: Parameters<WorkstationShow['token']>[4];
            if (!show.drawn.has(id) && !snap) {
              // appearing (it was in the crate): up out of the well, one after another, onto its place
              const after = Math.max(0, sh.dockedAt + WS_FEEL.riseAfter + i * WS_FEEL.riseGap - now);
              start = { from: { p: IN_WELL, q: m.pose.q }, after, dur: WS_FEEL.rise, h: 0.25 };
            }
            const at = show.token(id, m.pose, now, snap, start);
            // (drawn over the parts view only while on a trip: at rest it is the parts view's, its hover lift included)
            if (show.flights.has(id)) sh.draw.set(id, at);
          } else if (mode === 'gone' || mode === undefined) {
            // put away into its crate: if it was drawn a moment ago, it flies home
            const was = show.drawn.get(id);
            if (was && !snap) show.homes.push({ id, tier: tiers[i] ?? 0, from: was, to: crateTop, t0: now + show.homes.length * WS_FEEL.homeGap });
            show.release(id, null);
          } else show.release(id, m?.pose ?? null);
        }
        // the homeward ones
        const keep: typeof show.homes = [];
        for (const h of show.homes) {
          const g = homes.get(h.id);
          if (g) lookTo((n) => g.getObjectByName(n) ?? null, looks[F.tokens.indexOf(h.id)] ?? DEFAULT_LOOKS[0]!);
          const at = tripAt({ from: h.from, t0: h.t0, dur: WS_FEEL.home, h: WS_FEEL.homeH }, { p: h.to, q: h.from.q }, now);
          if (g) {
            g.visible = at !== null;
            if (at) {
              const m = toMachine(at.p);
              g.position.set(m[0], m[1], m[2]);
              g.quaternion.set(at.q[0], at.q[1], at.q[2], at.q[3]);
            }
          }
          if (at) keep.push(h);
        }
        for (const [id, g] of homes) if (!keep.some((h) => h.id === id)) g.visible = false;
        show.homes = keep;

        // ── the ghost: where a held token will sit ──
        const held = w.holding()?.id ?? null;
        const hp = held !== null && fx ? w.motion(held)?.pose.p : undefined;
        // (plan L3, H2: the simulation's one rule, as the catch calls it at the moment of release: a cup, the bounced cup,
        // or home, the token's own place on the rail, where it goes once it comes to rest)
        const ti = held !== null ? F.tokens.indexOf(held) : -1;
        const c = ti >= 0 && fx && hp ? ghostDestination(fx, held!, hp) : null;
        ghostAt = c === null ? null : c.at === 'cup' ? `cup${c.month}${c.rank}` : c.at;
        ghost.visible = c !== null;
        if (c) lookTo((n) => go.getObjectByName(n) ?? null, looks[ti] ?? DEFAULT_LOOKS[0]!);
        if (c) {
          const stack = c.at === 'bounced' ? fx!.payments.filter((p) => p.place === 'bounced' && p.part !== held).length : 0;
          const pose = c.at === 'cup' ? onBed(F.trays[c.month]!, F.ranks[c.rank]!, F.out) : c.at === 'bounced' ? onBed(F.bounced.x, F.bounced.s, F.out + stack * 2 * F.tokenHalf[1]) : railPose(ti);
          const gm = toMachine(pose.p);
          ghost.position.set(gm[0], gm[1], gm[2]);
          ghost.quaternion.set(pose.q[0], pose.q[1], pose.q[2], pose.q[3]);
        }

        show.frameDone();
        sh.snap = false;
      },
      dispose() {
        root.removeFromParent();
      },
    };
    return view;
  };
}

