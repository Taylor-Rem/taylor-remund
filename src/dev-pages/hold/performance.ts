import { T, posePatch, poseFetch, type PatchPose } from './stage.ts';
import {
  resolvePose,
  solveArm,
  nodeMatrix,
  mixPose,
  toPose,
  pawPoint,
} from '../../workshop/view/kit/pieces/patch-felt/perform.ts';
import { livePatch } from './live-patch.ts';
import { installed, busy, type Shop } from './shop.ts';

const lean: [number, number] = [0.22, 0];
const base = resolvePose({ lean, arms: 'reach' });
const spine = nodeMatrix({ lean }, ['body', 'spine']).invert();
const hand = (side: 'left' | 'right', x: number, y: number, z: number) => {
  const local = new T.Vector3(x, y + 0.64, z + 0.93).divideScalar(3).applyMatrix4(spine);
  return solveArm(side, local, base.arms[side]).joints;
};
const L = hand.bind(null, 'left'),
  R = hand.bind(null, 'right');
const press = L(0.55, 0.62, 0.55),
  lift = L(0.82, 0.8, 0.12),
  rest = L(0.47, 0.19, 0.13),
  dish = R(-0.67, 0.36, 0.3),
  wait = R(-0.4, 0.26, 0.08),
  fit = R(0.38, 0.59, 0.55),
  toolR = L(0.96, 0.15, 0.05),
  toolL = R(-1, 0.15, 0.06),
  Rguard = R(-0.45, 0.39, 0.15),
  hammer = L(0.81, 0.51, 0.26);
export function performer(model: T.Object3D, fetch: T.Object3D) {
  let last = base;
  let live: Awaited<ReturnType<typeof livePatch>> | undefined;
  if (!new URLSearchParams(location.search).has('felt')) {
    livePatch(model).then(animate => { live = animate; }).catch(error => {
      console.warn('Keeping the felt puppet', error);
    });
  }
  return (s: Shop, dt: number, reduced: boolean) => {
    const t = s.frame / 30,
      f = s.age,
      a = s.act;
    const ask = a === 'ask',
      proud = a === 'pride',
      missing = a === 'miss',
      stare = a === 'stare' || (missing && f > 13);
    const seek = a === 'seek' || a === 'tune',
      away = s.driver === 'right',
      remembered = s.belief.driver === 'right';
    const inspect = s.ledger && s.phase === 'inspect',
      help = s.ledger && s.mode === 'help';
    const look =
      (a === 'return' && f > 24) || s.reaction > 0 || stare || (ask && f % 140 < 74) || (proud && f > 21 && f < 68);
    const wantsDish =
      a === 'return' || a === 'reach' || missing || (ask && !s.held) || (a === 'fit' && f < 10) || s.phase === 'load';
    const tool = seek && (a === 'seek' ? remembered : away);
    const y = look
      ? 0
      : inspect
        ? -0.21
        : seek
          ? tool
            ? 0.77
            : -0.77
          : wantsDish && a !== 'reach'
            ? -0.49
            : a === 'listen' || a === 'test' || proud
              ? 0.78
              : s.ledger
                ? s.mode === 'lesson'
                  ? s.payment !== 'rail'
                    ? -0.56
                    : !s.open
                      ? -0.24
                      : 0.5
                  : 0.06
                : 0.36;
    const intently = inspect || seek || a === 'fit' || a === 'work';
    const blink = !reduced && (s.frame % 131 > 125 || (proud && f > 68 && f < 74));
    const lid = blink ? 1 : stare ? 0.57 : proud ? 0.19 : intently ? 0.12 : look ? 0.3 : 0.18;
    const pose: PatchPose = {
      lean,
      headYaw: y,
      headPitch: look ? 0.38 : proud ? 0.12 : intently ? -0.065 : 0.045,
      gaze: [look ? 0.03 : y * 0.38, look ? 0.12 : intently ? -0.54 : -0.31],
      headTilt: stare ? -0.23 : proud ? 0.15 : look ? 0.065 : -0.07,
      brows: stare ? [0.92, -0.65] : proud ? [0.77, 0.48] : look ? [0.46, 0.19] : [-0.46, -0.33],
      browTilt: stare ? [0.38, -0.42] : [-0.12, -0.14],
      lids: [lid, blink ? 1 : lid + 0.043],
      lidsLow: proud ? [0.49, 0.4] : [0.09, 0.08],
      mouth: stare ? [-0.15, -0.24] : proud ? [1, 0.89] : [0.48, 0.08],
      ears: proud ? [-0.34, -0.3] : stare ? [0.54, -0.12] : [0.08, 0.12],
      armScale: [!s.held && (!installed(s) || a === 'fit') ? 1.22 : 1, a === 'fit' && f >= 10 ? 1.59 : 1.04],
      arms: {
        left: tool
          ? toolR
          : a === 'test' || a === 'listen' || s.phase === 'pull'
            ? hammer
            : s.held
              ? lift
              : !installed(s) || a === 'fit'
                ? press
                : rest,
        right:
          help || s.phase === 'lift' ? Rguard : seek && !tool ? toolL : wantsDish ? dish : a === 'fit' ? fit : wait,
      },
    };
    const target = resolvePose(pose);
    const k = reduced ? 1 : 1 - Math.exp(-dt * 10);
    const next = mixPose(last, target, k);
    last = { ...next, arms: { left: { ...next.arms.left }, right: { ...next.arms.right } }, ears: [...next.ears] };
    next.gaze = target.gaze;
    next.lids = target.lids;
    if (!reduced) {
      next.headPitch += Math.sin(t * 2.2) * 0.014;
      next.ears[0] -= 0.27 * Math.max(0, Math.sin(t * 2.7)) ** 36;
      if (a === 'tune' || a === 'work' || s.phase === 'pull')
        next.arms[a === 'tune' && !tool ? 'right' : 'left'].wrist += 0.23 * Math.sin(10 * t);
      if (s.frame - s.buttonAt < 23) next.headTilt += 0.08 * Math.sin(t * 18);
    }

    if (live) live(next, t, reduced, look, s.ledger);
    else posePatch(model, toPose(next));
    const sleepy = s.asleep && !s.wake;
    poseFetch(fetch, {
      lids: sleepy ? [1, 1] : [0.12, 0.16],
      headPitch: sleepy ? -0.42 : 0.24,
      headYaw: -0.64,
      headRoll: sleepy ? -0.24 : 0.13,
      lean: [sleepy ? 0.17 : 0, 0],
      squash: sleepy ? 0.4 : s.wake ? -0.4 : 0.1,
      aerial: [sleepy ? 0.45 : -0.7, 0.27],
      flag: busy(s) ? 0.8 : 0,
    });
    return new T.Vector3(...pawPoint(next, 'right')).multiplyScalar(3).add(model.position);
  };
}
