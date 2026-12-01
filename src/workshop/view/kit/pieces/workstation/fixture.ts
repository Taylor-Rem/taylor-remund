/**
 * Plan L2 (the development page's `?work=1` only; nothing of it ships): THE LEDGER'S FIXTURE, the crate's own tooling
 * that comes out of it onto the workstation's bare bed (machine.ts), at the simulation's numbers
 * (sim/scenes/bench.ts `LEDGER_FIXTURE`): four month trays and the bounced payments' tray, a short train in the crate's
 * own materials (light wood, brass, a black rubber ring; the machine is teal enamel and steel), so what came out of the
 * crate reads as the crate's at a glance. W3's and W4's trays carried two cups a rank (24 payments); the simulation has
 * one cup a month and a rank (nine payments, twelve cups), so each month tray here has one column of three.
 *
 * Each tray is a node `<id>` built in its own frame: x across the bed (its middle at 0), z down the slope from the
 * upper way's top line (the simulation's `s`), y out of the bed's face (its underside on the ways at 0). The view poses
 * each node out on the ways (the bed's frame moved along X) or on its way out of the port. Per month tray:
 *  - three cups down the slope, one a rank (one rank a tier), each holding one payment;
 *  - the month's FLAG (node `ledger-m<m>-flag`, turns about Z, 0 up): a red star on a sprung brass arm at the top edge,
 *    up while the month is being checked;
 *  - the month's LAMP (nodes `ledger-m<m>-lamp-lit` amber: it reads right; `-red`: it reads wrong; `-unlit`), in a
 *    brass bezel at the top left;
 *  - the month's PIPS: one to four brass dots at the top (a pictogram: the month's name is the owner's to write).
 * The bounced tray: one deep brass cup ringed in rubber.
 *
 * And THE TOKEN, a payment (a loose part of the scene, drawn by the parts view): a milled coin in its tier's metal
 * (0 brass, 1 copper, 2 nickel: plan L7, review 6, a pale bright coin), lying flat with its origin at its bottom middle; its node `band`, a black rubber strap
 * round its rim, is shown while its payment has bounced.
 *
 * Plan L7 (the mix: earmarked money and general money; read by eye, no word): an EARMARKED payment's coin wears an
 * enamel ring round its face in its row's colour (`EARMARK`: the rent pool's blue, the designated credits' green), and
 * the cups of that row wear the same colour on their rims; GENERAL money (steel) and the general row's cups are plain
 * (brass lips). So a plain coin in a coloured cup reads as general money paying an earmarked charge, and a blue coin in
 * a green cup as wrong. Which tier is which, and whether there is general money at all, is the simulation's (each
 * payment's tier and `general`, read every frame): so one token piece serves every arrangement (its coin a node per
 * tier: `coin-<t>`; its ring a node per row: `mark-<r>`), and each cup carries its coloured rim as a node
 * (`ledger-m<m>-rim-<r>`), shown only while its row is earmarked against general money. The lanes (every tier
 * earmarked, none general) show none of it: drawn as before.
 */
import { Matrix4, type BufferGeometry } from 'three';
import type { KitPart, Piece, Token } from '../../types.ts';
import { part, piece, place, T, type NodeBuilder } from '../../compose.ts';
import { lathe } from '../../solids.ts';
import { profile } from '../../profile.ts';
import { bevelBox, stud } from '../../cheap.ts';
import { pilotLamp } from '../../details.ts';
import { transform } from '../../deform.ts';
import { setFinish } from '../../space.ts';
import { cupG } from './common.ts';
import { mixTint, starFlag } from './bits.ts';
import { TRAY } from './machine.ts';

/** The trays, in the order they leave the crate (the first goes furthest, to the tailstock end): id, middle x on the bed, width. */
export interface TraySpec {
  readonly id: string;
  /** Which month (null: the bounced tray). */
  readonly month: number | null;
  readonly x: number;
  readonly w: number;
}

/** Where the simulation puts each place (its `LEDGER_FIXTURE`): each month's tray (x), each rank (s), the bounced cup. */
export interface LedgerLayout {
  readonly trays: readonly number[];
  readonly ranks: readonly number[];
  readonly bounced: { readonly x: number; readonly s: number };
}

/** The cups (outer radius, height), the bounced cup's, the flag, the lamp, the pips (all in a tray's own frame). */
/** (Plan L3, H4: cups 0.14 across for tokens 0.116 across; L2: 0.116 and 0.09) */
export const LEDGER_DIMS = { cupR: 0.07, cupH: 0.03, cupWall: 0.007, bounceR: 0.09, bounceH: 0.07, flag: { x: 0.11, s: 0.0, arm: 0.11, star: 0.04 }, lamp: { x: -0.088, s: 0.072, r: 0.03 }, pips: { x: 0.0, s: 0.075, dx: 0.022 }, bounceW: 0.24 } as const;

export function ledgerTrays(L: LedgerLayout): TraySpec[] {
  return [{ id: 'ledger-bounce', month: null, x: L.bounced.x, w: LEDGER_DIMS.bounceW }, ...[3, 2, 1, 0].map((m) => ({ id: `ledger-m${m}`, month: m, x: L.trays[m]!, w: TRAY.w }))];
}

/** A tray's board and fittings, in its own frame (its node). */
function board(n: NodeBuilder, w: number, seed: number): void {
  const t = TRAY.t;
  n.add(part('wood', bevelBox({ min: [-w / 2, 0, TRAY.s0], max: [w / 2, t, TRAY.s1], c: 0.004, wear: 0.6 }), 'wood-light', { seed, jitter: 0.06, shade: 1.08 }));
  // a brass edge along each long side, and a brass nosing at its foot
  for (const sx of [-1, 1]) n.add(setFinish(part('brass', bevelBox({ min: [sx * w / 2 - (sx > 0 ? 0.008 : 0), 0, TRAY.s0], max: [sx * w / 2 + (sx < 0 ? 0.008 : 0), t + 0.008, TRAY.s1], c: 0.002 }), 'brass', { seed: seed + 1, shade: 0.85 }), 0.4));
  n.add(setFinish(part('brass', bevelBox({ min: [-w / 2, 0, TRAY.s1 - 0.008], max: [w / 2, t + 0.006, TRAY.s1], c: 0.002 }), 'brass', { seed: seed + 2, shade: 0.8 }), 0.4));
  // the eyes at both ends (the train's links), and its feet on the ways: two brass shoes under the board each side
  for (const sx of [-1, 1]) {
    n.add(setFinish(part('brass', transform(lathe(profile(0.012, -0.006).to(0.022, -0.006, { fillet: 0.003, segs: 1 }).to(0.022, 0.006, { fillet: 0.003, segs: 1 }).to(0.012, 0.006).close(), { segs: 12, support: false }), T(sx * (w / 2 + 0.018), t * 0.5, 0.15)), 'brass', { seed: seed + 3 }), 0.5));
    for (const s of [0, 0.6]) n.add(part('brass', bevelBox({ min: [sx * (w / 2 - 0.04) - 0.02, -0.012, s - 0.03], max: [sx * (w / 2 - 0.04) + 0.02, 0.001, s + 0.03], c: 0.003 }), 'brass', { seed: seed + 4, shade: 0.7 }));
  }
}

/** (Plan L7) The earmarked rows' colour, by rank (the rent pool, designated credits); the general row has none. */
export const EARMARK: readonly Token[] = ['paint-blue', 'ledger-green'];
/** (Review 6) Each row's enamel, lifted a little so it reads on the light wood at a phone's size. */
const EARMARK_SHADE = 1.3;
/** An earmark's enamel on `g`, in its row's colour. */
function enamel(g: BufferGeometry, row: number, seed: number): KitPart {
  return part('steel', g, EARMARK[row]!, { seed, shade: EARMARK_SHADE });
}

/** A cup standing on the board at s: a black turned cup with a brass lip. */
function cup(n: NodeBuilder, s: number, seed: number): void {
  const D = LEDGER_DIMS;
  n.add(part('steel', transform(cupG(D.cupR, D.cupH, D.cupWall), T(0, TRAY.t, s)), 'ink', { seed, shade: 1.5 }));
  n.add(setFinish(part('brass', transform(lathe(profile(D.cupR - 0.009, D.cupH - 0.004).to(D.cupR + 0.004, D.cupH - 0.004, { sharp: true }).to(D.cupR + 0.004, D.cupH + 0.004, { fillet: 0.003 }).to(D.cupR - 0.009, D.cupH + 0.004).close(), { segs: 20, support: false }), T(0, TRAY.t, s)), 'brass', { seed: seed + 1, warm: 0.02 }), 0.4));
}

/** (Plan L7) An earmarked row's cup rim: a broad enamel collar in its row's colour over the brass lip (its node shown only while the row is earmarked against general money). */
function rim(n: NodeBuilder, rank: number, seed: number): void {
  const D = LEDGER_DIMS;
  // (outside the lip, clear of the coin: the cup's dark wall shows between a coin's edge and its cup's colour)
  const r0 = D.cupR - 0.003, r1 = D.cupR + 0.012, y0 = D.cupH - 0.008, y1 = D.cupH + 0.007;
  n.add(setFinish(enamel(lathe(profile(r0, y0).to(r1, y0, { fillet: 0.003, segs: 1 }).to(r1, y1, { fillet: 0.004, segs: 2 }).to(r0, y1, { fillet: 0.003, segs: 1 }).close(), { segs: 24, support: false }), rank, seed), 0.55));
}

/** The ledger's fixture: its five trays, each a node at the origin (the view poses them). */
export function ledgerFixture(L: LedgerLayout, o: { seed?: number } = {}): Piece {
  let seed = o.seed ?? 51;
  const D = LEDGER_DIMS;
  const b = piece('workstation-ledger-fixture', { detail: 'high', seed });
  for (const spec of ledgerTrays(L)) {
    const top = b.node(spec.id, new Matrix4());
    seed += 40;
    board(top, spec.w, seed);
    if (spec.month === null) {
      // the bounced payments' place: one deep brass cup with a rubber ring round its lip, a brass fence across the top
      const s = L.bounced.s;
      top.add(setFinish(part('brass', transform(cupG(D.bounceR, D.bounceH, 0.009), T(0, TRAY.t, s)), 'brass', { seed: seed + 1, warm: 0.04 }), 0.4));
      top.add(part('rubber', transform(lathe(profile(D.bounceR + 0.002, D.bounceH - 0.016).to(D.bounceR + 0.015, D.bounceH - 0.016, { fillet: 0.004, segs: 1 }).to(D.bounceR + 0.015, D.bounceH, { fillet: 0.004, segs: 1 }).to(D.bounceR + 0.002, D.bounceH).close(), { segs: 24, support: false }), T(0, TRAY.t, s)), 'ink', { seed: seed + 2 }));
      top.add(setFinish(part('brass', bevelBox({ min: [-spec.w / 2 + 0.02, TRAY.t, 0.1], max: [spec.w / 2 - 0.02, TRAY.t + 0.02, 0.114], c: 0.003 }), 'brass', { seed: seed + 3 }), 0.4));
      continue;
    }
    const m = spec.month;
    // three cups down the slope, one a rank; the earmarked rows' coloured rims (plan L7), each a node
    L.ranks.forEach((s, r) => {
      cup(top, s, seed + 20 + r * 2);
      if (r < EARMARK.length) rim(top.node(`${spec.id}-rim-${r}`, T(0, TRAY.t, s)), r, seed + 60 + r);
    });
    // the flag on its sprung arm at the top edge (turns about Z: 0 up, -1.45 folded along the edge)
    const f = top.node(`${spec.id}-flag`, T(D.flag.x, TRAY.t + 0.012, D.flag.s));
    f.add(...starFlag(seed + 5, D.flag.arm, D.flag.star));
    top.add(part('brass', bevelBox({ min: [D.flag.x - 0.025, TRAY.t, D.flag.s - 0.028], max: [D.flag.x + 0.025, TRAY.t + 0.014, D.flag.s + 0.026], c: 0.004 }), 'brass', { seed: seed + 6, shade: 0.8 }));
    // the lamp in its bezel
    const L0 = pilotLamp({ r: D.lamp.r, seed: seed + 30 + m });
    const mm = T(D.lamp.x, TRAY.t, D.lamp.s);
    top.add(...place(L0.fixed, mm));
    top.node(`${spec.id}-lamp-lit`, mm).add(L0.lit);
    top.node(`${spec.id}-lamp-unlit`, mm).add(L0.unlit);
    top.node(`${spec.id}-lamp-red`, mm).add({ ...L0.lit, geometry: part('bulb', L0.lit.geometry.clone(), 'cable-red', { seed: 3, shade: 1.6 }).geometry, material: 'bulb' });
    // the pips: one to four brass dots
    for (let i = 0; i <= m; i++) top.add(part('brass', transform(stud(0.009, 0.004, 6), T(D.pips.x + (i - m / 2) * D.pips.dx, TRAY.t, D.pips.s)), 'brass', { seed: seed + 35 }));
  }
  return b.build();
}

/** The token's coin: radius, thickness (the simulation's half extents, plan L3: 0.058 across, 0.009 up). */
export const TOKEN = { r: 0.056, t: 0.018 } as const;

/**
 * A payment's token: a milled coin, its origin at its bottom middle. Plan L7: one piece for every tier and arrangement,
 * the view showing the nodes the simulation's payment calls for: `coin-<t>` the coin in tier t's metal with its tier's
 * dots; `mark-<r>` the enamel ring of an earmarked payment of row r; `band`, the bounced payment's rubber ring. With
 * `tier` given, only that tier's coin is built (and no ring): the piece as it was (the catalogue, a still life).
 */
export function ledgerToken(o: { seed?: number; tier?: number } = {}): Piece {
  const seed = o.seed ?? 1;
  const r = TOKEN.r, t = TOKEN.t;
  const b = piece(o.tier === undefined ? 'workstation-token' : `workstation-token-${o.tier}`, { detail: 'high', seed, ao: false });
  const g = (): BufferGeometry => lathe(profile(0, 0).to(r, 0, { fillet: 0.003, segs: 1 }).to(r, t * 0.8, { fillet: 0.003, segs: 1 }).to(r * 0.82, t).to(r * 0.78, t * 0.75).to(0, t * 0.75), { segs: 20, support: false });
  for (const tier of o.tier === undefined ? [0, 1, 2] : [o.tier]) {
    const n = o.tier === undefined ? b.node(`coin-${tier}`) : b;
    const coin: KitPart = tier === 0 ? setFinish(part('brass', g(), 'brass', { seed, warm: 0.04 }), 0.6) : tier === 1 ? setFinish(part('brass', mixTint(g(), 'brass', 'paint-orange', 0.8, 0.95)), 0.6) : setFinish(part('brass', mixTint(g(), 'paper', 'steel', 0.3, 1.0)), 0.6);
    n.add(coin);
    // the tier also as a mark (a colour-blind reader): one, two or three raised dots on its face
    for (let i = 0; i <= tier; i++) n.add(part(tier === 2 ? 'metal' : 'brass', transform(stud(0.006, 0.003, 6), T((i - tier / 2) * 0.016, t * 0.75, 0)), tier === 2 ? 'steel' : 'brass', { seed: seed + 2 + i, shade: tier === 2 ? 0.6 : 0.8 }));
  }
  // (plan L7) the earmark: an enamel ring inlaid in the coin's face, inside its metal edge (a coloured coin in a coloured
  // cup still reads as two things: the cup's rim, a dark gap, the coin's metal edge, the coin's colour); under the band
  if (o.tier === undefined) {
    EARMARK.forEach((_, row) => {
      b.node(`mark-${row}`).add(setFinish(enamel(lathe(profile(r * 0.44, t * 0.72).to(r * 0.8, t * 0.72, { fillet: 0.002, segs: 1 }).to(r * 0.8, t + 0.0015, { fillet: 0.002, segs: 1 }).to(r * 0.44, t + 0.0015, { fillet: 0.002, segs: 1 }).close(), { segs: 24, support: false }), row, seed + 11 + row), 0.55));
    });
  }
  // (a bounced cheque's rubber band: plan L7, review 6, a broad black strap straight across the coin's face and over its
  // edge, so a bounced coin reads black at a glance while its earmark's colour still shows either side: which money
  // bounced. A bounced general coin is a nickel coin with a black strap.)
  const k = r * 0.26;
  b.node('band').add(part('rubber', bevelBox({ min: [-r * 1.04, t * 0.55, -k], max: [r * 1.04, t + 0.007, k], c: 0.003, wear: 0.3 }), 'ink', { seed: seed + 9 }));
  return b.build();
}
