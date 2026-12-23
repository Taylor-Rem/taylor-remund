// One private rehearsal table. All decisions and transfers happen here, never in a tween.
import {
  payments,
  rightAnswer,
  nextMove,
  monthRight,
  type TokenState,
} from '../../workshop/sim/machines/shared/ledger-rail.ts';

export const rail = payments();
const bounced = rail.map(() => false);
const token = 1;
export const months = [0, 1, 2, 3];
export type Action =
  | 'hold'
  | 'dish'
  | 'bell'
  | 'clip'
  | 'driver'
  | 'patch'
  | 'fetch'
  | 'button'
  | 'ledger'
  | 'feed'
  | 'guard'
  | 'pull'
  | 'teach'
  | 'assist'
  | 'delegate'
  | 'stop'
  | 'clamp'
  | 'wind'
  | 'inspect'
  | 'again';
type Clip = 'near' | 'offered' | 'paw' | 'fitted';
type Part = 'visitor' | 'patch' | 'tray' | 'rail';
type Act =
  | 'work'
  | 'reach'
  | 'miss'
  | 'ask'
  | 'fit'
  | 'test'
  | 'pride'
  | 'idle'
  | 'seek'
  | 'stare'
  | 'tune'
  | 'listen'
  | 'return';
type Mode = 'manual' | 'lesson' | 'help' | 'delegate' | 'cam';
type Phase = 'waiting' | 'load' | 'lift' | 'pull' | 'wiping' | 'dealing' | 'inspect' | 'failed' | 'balanced';
const board = (): TokenState[] =>
  rightAnswer(rail, bounced).map((p, i) => ({
    here: i !== token,
    place: i === token ? null : p === 'bounced' ? { at: 'bounced' } : { at: 'cup', ...p },
  }));
export function initial() {
  return {
    frame: 0,
    age: 0,
    act: 'work' as Act,
    clip: 'near' as Clip,
    held: false,
    wire: false,
    mute: false,
    driver: 'left' as 'left' | 'right',
    asleep: true,
    wake: 0,
    strikes: 0,
    strikeAt: -100,
    quiet: false,
    flag: 0,
    buttonAt: -100,
    reaction: 0,
    line: '',
    helped: 0,
    revision: 1,
    inspections: 0,
    offers: 0,
    belief: { driver: 'left' as 'left' | 'right', clip: 'offered' as Clip, checked: null as null | boolean },
    ledger: false,
    payment: 'patch' as Part,
    cups: board(),
    open: false,
    clamp: false,
    mode: 'manual' as Mode,
    phase: 'waiting' as Phase,
    month: 0,
    delay: 0,
    pulls: 0,
    leverAt: -100,
    wrong: [] as number[],
    moved: -1,
  };
}
export type Shop = ReturnType<typeof initial>;
export const installed = (s: Shop) => s.clip === 'fitted' || (s.wire && s.act !== 'fit');
export const running = (s: Shop) => s.phase === 'wiping' || s.phase === 'dealing';
export const busy = (s: Shop) => running(s) || ['load', 'lift', 'pull', 'inspect'].includes(s.phase);
export const ready = (s: Shop) => installed(s) && !['fit', 'test', 'pride', 'return'].includes(s.act);
function act(s: Shop, a: Act) {
  s.act = a;
  s.age = 0;
}
function say(s: Shop, line: string, time = 72) {
  s.reaction = time;
  s.line = line;
}
function strike(s: Shop) {
  s.strikes++;
  s.strikeAt = s.frame;
  s.quiet = installed(s) && s.mute;
  s.flag = 85;
  if (!s.quiet && s.asleep) s.wake = 115;
}
function start(s: Shop, phase: Phase, delay = 25) {
  s.phase = phase;
  s.delay = delay;
}
function feed(s: Shop) {
  s.payment = 'rail';
  s.cups[token] = { here: true, place: { at: 'stock' } };
  s.belief.checked = null;
}
function pull(s: Shop) {
  s.month = 0;
  s.leverAt = s.frame;
  s.pulls++;
  s.belief.checked = null;
  s.wrong = [];
  start(s, 'wiping', 14);
}
function cancel(s: Shop) {
  s.mode = 'manual';
  start(s, 'waiting');
  s.belief.checked = null;
  s.wrong = [];
}
function loadNext(s: Shop) {
  if (s.payment !== 'rail') start(s, 'load');
  else if (!s.open) start(s, 'lift');
  else start(s, 'pull');
}
// The guard blocks access to one cup for as long as it is physically down.
// Changing it after that month's deal cannot retroactively change the outcome.
function stepRail(s: Shop) {
  if (!busy(s) || --s.delay > 0) return;
  if (s.phase === 'load') {
    if (s.payment === 'visitor') {
      cancel(s);
      return;
    }
    feed(s);
    loadNext(s);
  } else if (s.phase === 'lift') {
    s.open = true;
    loadNext(s);
  } else if (s.phase === 'pull') pull(s);
  else if (s.phase === 'wiping' || s.phase === 'dealing') {
    const move = nextMove(rail, bounced, s.cups, s.month, s.phase, s.open ? undefined : new Set(['0-1']));
    if (move) {
      s.cups[move.token] = { here: true, place: move.to };
      s.moved = move.token;
      s.delay = 7;
    } else if (s.phase === 'wiping') start(s, 'dealing', 3);
    else if (++s.month === 4) {
      start(s, 'inspect', 45);
      s.moved = -1;
    } else start(s, 'wiping', 3);
  } else if (s.phase === 'inspect') {
    s.wrong = months.filter((m) => !monthRight(rail, bounced, s.cups, m));
    s.belief.checked = !s.wrong.length;
    if (s.belief.checked) {
      start(s, 'balanced');
      strike(s);
      act(s, 'pride');
      say(s, 'All four. Even the empty cups are right.', 100);
    } else {
      start(s, 'failed');
      act(s, 'stare');
      say(
        s,
        s.payment !== 'rail'
          ? 'I seem to be one payment short.'
          : s.open
            ? 'It’s open now. The payment’s still here.'
            : 'The crank went round beautifully. Look under the guard.',
        95,
      );
    }
    s.mode = 'manual';
  }
}
export function tick(s: Shop) {
  s.frame++;
  if (s.wake) s.wake--;
  if (s.flag) s.flag--;
  if (s.reaction) s.reaction--;
  stepRail(s);
  if (s.ledger && (busy(s) || s.mode === 'help' || s.mode === 'lesson')) return;
  const t = ++s.age;
  switch (s.act) {
    case 'work':
      if (t >= 76) act(s, 'reach');
      break;
    case 'reach':
      if (t >= 25) {
        s.belief.clip = s.clip;
        act(s, s.clip === 'offered' ? 'fit' : 'miss');
      }
      break;
    case 'miss':
      if (t >= 42) act(s, 'ask');
      break;
    case 'ask':
      if (s.clip === 'offered') act(s, 'reach');
      else if (t >= (s.held ? 190 : 500)) {
        // If left alone Patch bends a spare wire. He never takes a visitor's part.
        s.wire = true;
        act(s, 'fit');
      }
      break;
    case 'fit':
      if (t === 8 && !s.wire) {
        if (s.clip !== 'offered') {
          act(s, 'miss');
          break;
        }
        s.clip = 'paw';
      }
      if (t === 41) {
        if (!s.wire) s.clip = 'fitted';
        else s.clip = 'near';
        if (!s.wire || s.held) s.helped++;
        s.held = false;
        s.mute = true;
        s.revision++;
        act(s, 'test');
      }
      break;
    case 'test':
      if (t === 21) strike(s);
      if (t >= 55) act(s, s.quiet ? 'pride' : 'stare');
      break;
    case 'pride':
      if (t >= 70) act(s, s.payment === 'patch' ? 'return' : 'idle');
      break;
    case 'return':
      if (t === 22) {
        s.payment = 'visitor';
        s.offers++;
      }
      if (t >= 52) act(s, 'idle');
      break;
    case 'idle':
      if (t >= 235) act(s, 'seek');
      break;
    case 'seek':
      if (t === 26) {
        const missed = s.driver !== s.belief.driver;
        if (missed) act(s, 'stare');
        else act(s, 'tune');
      }
      break;
    case 'stare':
      if (t >= 60) {
        s.belief.driver = s.driver;
        act(s, 'tune');
      }
      break;
    case 'tune':
      if (t >= 94) {
        s.inspections++;
        if (!s.asleep && s.inspections % 2 === 1) {
          s.mute = false;
          act(s, 'listen');
        } else {
          if (s.asleep && !s.mute) {
            s.mute = true;
            s.revision++;
          }
          act(s, 'idle');
        }
      }
      break;
    case 'listen':
      if (t === 22) strike(s);
      if (t >= 82) act(s, 'idle');
      break;
  }
}
export function allowed(s: Shop, a: Action): boolean {
  switch (a) {
    case 'hold':
      return !installed(s) && s.act !== 'fit';
    case 'dish':
      return s.ledger ? s.payment !== 'rail' : !installed(s) && !s.wire && s.clip !== 'paw';
    case 'clip':
      return ready(s) && !s.ledger;
    case 'ledger':
      return (ready(s) || s.ledger) && !busy(s);
    case 'feed':
      return s.ledger && s.payment !== 'rail';
    case 'guard':
      return s.ledger;
    case 'stop':
      return s.ledger && (busy(s) || s.mode !== 'manual');
    case 'pull':
    case 'assist':
    case 'teach':
      return s.ledger && !busy(s);
    case 'delegate':
      return s.ledger && !busy(s) && s.payment !== 'visitor';
    case 'again':
      return s.phase === 'balanced' && s.ledger;
    case 'clamp':
      return s.ledger;
    case 'wind':
      return s.ledger && s.clamp && !busy(s) && s.payment !== 'visitor';
    case 'inspect':
      return s.ledger ? s.clamp : ready(s);
    default:
      return true;
  }
}
export function perform(s: Shop, a: Action) {
  if (!allowed(s, a)) return false;
  s.reaction = 0;
  switch (a) {
    case 'hold':
      s.held = !s.held;
      if (s.held) {
        act(s, 'ask');
        say(s, 'There. Don’t let go.', 45);
      } else {
        act(s, 'work');
        say(s, 'Spring still works.', 45);
      }
      break;
    case 'dish':
      if (s.ledger) {
        s.payment = s.payment === 'visitor' ? 'tray' : 'visitor';
        if (s.payment === 'visitor' && s.phase === 'load') {
          cancel(s);
          say(s, 'I’ll wait.');
        }
      } else {
        s.clip = s.clip === 'near' ? 'offered' : 'near';
        if (s.clip === 'offered' && s.act !== 'fit') act(s, 'reach');
        if (s.clip === 'near' && s.act === 'fit') act(s, 'miss');
      }
      break;
    case 'clip':
      s.mute = !s.mute;
      if (s.mute && s.act === 'listen') act(s, 'idle');
      break;
    case 'driver':
      s.driver = s.driver === 'left' ? 'right' : 'left';
      if (s.act === 'tune' || s.act === 'seek') {
        s.belief.driver = s.driver;
        act(s, 'seek');
      }
      break;
    case 'bell':
      strike(s);
      if (!s.quiet && s.asleep) say(s, installed(s) ? 'I’d just got him settled.' : 'That’s what I’m fixing.', 52);
      break;
    case 'fetch':
      s.asleep = !s.asleep;
      s.wake = 0;
      if (ready(s)) act(s, 'seek');
      break;
    case 'patch':
      say(
        s,
        !installed(s)
          ? 'Hold this?'
          : s.ledger
            ? s.payment === 'visitor'
              ? 'Slide No. 2 over if you’d like me to do it.'
              : 'My turn?'
            : s.helped
              ? 'I turned the handle round for you.'
              : 'I bent a bit of wire.',
        65,
      );
      break;
    case 'button':
      s.buttonAt = s.frame;
      say(s, 'We discussed this.', 80);
      break;
    case 'ledger':
      s.ledger = !s.ledger;
      act(s, 'idle');
      if (!s.ledger) s.mode = 'manual';
      break;
    case 'feed':
      feed(s);
      if (s.phase === 'failed') cancel(s);
      if (s.helped && !s.open && s.mode === 'manual' && !busy(s) && s.pulls === 0)
        say(s, 'My turn to hold something?', 85);
      break;
    case 'guard':
      s.open = !s.open;
      if (s.mode === 'help' && !s.open) {
        s.mode = 'manual';
        say(s, 'Right. You’ve got it.', 47);
      }
      break;
    case 'pull':
      pull(s);
      break;
    case 'teach':
      s.mode = 'lesson';
      act(s, 'idle');
      break;
    case 'assist':
      s.mode = 'help';
      s.open = true;
      say(s, 'I’ve got the guard. You take the crank.');
      break;
    case 'delegate':
    case 'wind':
      s.mode = a === 'wind' ? 'cam' : 'delegate';
      loadNext(s);
      break;
    case 'stop':
      cancel(s);
      say(s, 'Paws off.');
      break;
    case 'clamp':
      if (s.mode === 'cam' && busy(s)) {
        cancel(s);
        say(s, 'Coasts a bit.');
      }
      s.clamp = !s.clamp;
      break;
    case 'inspect':
      say(
        s,
        s.ledger
          ? 'One cam lifts the guard. The other pulls the crank.'
          : 'Felt on the hammer. The flag still goes up.',
        120,
      );
      break;
    case 'again':
      cancel(s);
      s.cups = board();
      s.payment = 'visitor';
      s.open = false;
      break;
  }
  return true;
}
export class Visit {
  state = initial();
  history: Shop[] = [];
  do(action: Action | 'undo') {
    if (action === 'undo') {
      const before = this.history.pop();
      if (!before) return false;
      this.state = before;
      return true;
    }
    const before = structuredClone(this.state);
    if (!perform(this.state, action)) return false;
    this.history.push(before);
    if (this.history.length > 48) this.history.shift();
    return true;
  }
}
