import { workshop } from './bench.ts';
import { Visit, tick, ready, installed, allowed, busy, running, type Action, type Shop } from './shop.ts';
const el = (id: string) => document.getElementById(id)!;
const visit = new Visit();
const { render, canvas, pick, gesture, crankAngle } = workshop();
const undo = el('undo') as HTMLButtonElement;
const more = el('extra');
const opt = document.createElement('button');
opt.setAttribute('aria-expanded', 'false');
opt.setAttribute('aria-controls', 'extra');
opt.textContent = 'More…';
el('controls').append(opt);
opt.onclick = () => {
  more.hidden = !more.hidden;
  opt.setAttribute('aria-expanded', String(!more.hidden));
};
const labels = (s: Shop) => ({
  hold: s.held ? 'Let go' : 'Hold the spring',
  dish: s.ledger
    ? s.payment === 'visitor'
      ? 'Offer payment'
      : 'Take it back'
    : s.clip === 'near'
      ? 'Offer the clip'
      : 'Take it back',
  bell: 'Ring bell',
  clip: s.mute ? 'Lift felt' : 'Fit felt',
  driver: 'Move screwdriver',
  patch: 'Ask Patch',
  fetch: s.asleep ? 'Send Fetch out' : 'Call Fetch back',
  button: 'Do not press',
  ledger: s.ledger ? 'Back to bell' : 'Open ledger',
  feed: 'Feed payment',
  guard: s.open ? 'Lower guard' : 'Lift guard',
  pull: 'Turn crank',
  teach: 'Show me',
  assist: 'Hold it, Patch',
  delegate: 'Take over',
  stop: 'Stop',
  clamp: s.clamp ? 'Unclip motor' : 'Clip on motor',
  wind: 'Wind motor',
  inspect: 'Inspect',
  again: 'Deal again',
});
function caption(s: Shop) {
  if (s.reaction) return '“' + s.line + '”';
  if (s.flag)
    return s.quiet
      ? s.asleep
        ? 'The flag went up. Fetch heard nothing.'
        : 'The flag went up. Silence.'
      : s.asleep
        ? 'Ding! Fetch jolts awake.'
        : 'Ding!';
  if (s.ledger) {
    if (s.phase === 'inspect') return 'The crank stops. Patch counts the cups…';
    if (running(s))
      return (
        ['January', 'February', 'March', 'April'][s.month] +
        '  ·  ' +
        (s.phase === 'wiping' ? 'lifting the payments' : 'dealing them back')
      );
    if (busy(s))
      return s.phase === 'load'
        ? 'Feeding the payment…'
        : s.phase === 'lift'
          ? 'Lifting the guard…'
          : 'Taking the crank…';
    if (s.phase === 'balanced') return 'Four months checked. All payments in place.';
    if (s.mode === 'lesson')
      return s.payment !== 'rail'
        ? '“Put No. 2 in the brass inlet.”'
        : !s.open
          ? '“The little red lid. Lift that first.”'
          : '“Now turn it. Watch January.”';
    if (s.phase === 'failed')
      return (
        'January is short. ' +
        (s.payment !== 'rail' ? 'No. 2 is off the rail.' : s.open ? 'Try another turn.' : 'The guard is down.')
      );
    return s.payment === 'visitor'
      ? 'Patch slides payment No. 2 your way.'
      : s.payment === 'tray'
        ? 'The payment is on Patch’s side.'
        : 'No. 2 is in the inlet. Its cup is under the red guard.';
  }
  if (s.act === 'fit') return s.wire ? 'He bends a spare wire around the spring.' : 'Patch pins the felt in place.';
  if (s.held) return 'You’ve got the spring. Patch has a free paw.';
  if (s.act === 'stare') return '…';
  if (s.act === 'test') return 'He draws the hammer back…';
  if (s.act === 'return') return s.helped ? 'He turns the saucer back toward you.' : 'Patch has another job in mind.';
  if (s.act === 'pride') return '“Practically silent.”';
  if (ready(s))
    return s.act === 'seek'
      ? 'He reaches for his screwdriver.'
      : s.act === 'tune'
        ? 'A quarter turn. Then half of that back.'
        : s.asleep
          ? s.payment === 'visitor'
            ? 'He’s left you a payment on the saucer.'
            : 'Fetch is asleep. The ledger needs a hand.'
          : 'Patch has the bell to himself.';
  return s.act === 'ask'
    ? '“Hold this?”'
    : s.act === 'miss'
      ? 'His paw finds the empty end of the saucer.'
      : s.asleep
        ? 'Patch is trying to quiet the bell. Fetch is asleep.'
        : 'Patch is trying to quiet the bell.';
}
const buttons = new Map<Action, HTMLButtonElement>();
for (const a of Object.keys(labels(visit.state)) as Action[]) {
  const b = document.createElement('button');
  buttons.set(a, b);
  b.dataset.action = a;
  b.onclick = () => dispatch(a);
}
for (const [href, title] of [
  ['/dev/hold/', 'Start over'],
  ['/dev/beds/', 'Machine studies'],
  ['/dev/bench/?work=1', 'Full bench'],
  ['/dev/world/', 'Cabin'],
] as const) {
  const link = document.createElement('a');
  link.href = href;
  link.textContent = title;
  more.append(link);
}
function sync() {
  const s = visit.state;
  const main: Action[] = s.ledger
    ? busy(s)
      ? ['stop', 'guard', 'clamp']
      : s.phase === 'balanced'
        ? ['again', 'ledger', 'bell']
        : ['feed', 'guard', 'pull', s.mode === 'manual' && s.payment === 'rail' && !s.open ? 'assist' : 'stop']
    : ready(s)
      ? ['ledger', 'bell', 'clip']
      : ['hold', 'dish', 'bell'];
  const text = labels(s);
  const focused = document.activeElement;
  for (const [a, b] of buttons) {
    const primary = main.includes(a);

    if (primary && b.parentElement !== opt.parentElement) opt.before(b);
    if (!primary && b.parentElement !== more) more.insertBefore(b, more.querySelector('a'));
    if (b.textContent !== text[a]) b.textContent = text[a];
    b.hidden = !allowed(s, a);
    b.classList.toggle('primary', a === main.find((x) => allowed(s, x)));
  }
  // Keep visual order, keyboard traversal and accessible names in agreement.
  let before = opt;
  for (const a of [...main].reverse()) {
    const button = buttons.get(a)!;
    if (button.nextElementSibling !== before) before.before(button);
    before = button;
  }
  if (
    focused instanceof HTMLButtonElement &&
    focused.dataset.action &&
    !focused.hidden &&
    focused.parentElement === opt.parentElement &&
    document.activeElement !== focused
  )
    focused.focus();
  if (focused instanceof HTMLButtonElement && focused.hidden && focused.dataset.action)
    el('controls').querySelector<HTMLButtonElement>('button:not([hidden])')?.focus();
  undo.disabled = !visit.history.length;
  const msg = caption(s);
  if (el('status').textContent !== msg) el('status').textContent = msg;
}
let audio: AudioContext | undefined,
  sound = false;
function note(f: number, length = 0.1) {
  if (!sound || !audio) return;
  const a = audio.createOscillator(),
    g = audio.createGain();
  a.frequency.value = f;
  g.gain.setValueAtTime(0.088, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + length);
  a.connect(g).connect(audio.destination);
  a.start();
  a.stop(audio.currentTime + length);
}
el('audio').onclick = () => {
  audio ??= new AudioContext();
  void audio.resume();
  sound = !sound;
  el('audio').textContent = sound ? 'Sound on' : 'Sound off';
  note(630);
};
function dispatch(a: Action | 'undo') {
  if (visit.do(a)) {
    if (a !== 'undo' && a !== 'bell') note(a === 'dish' ? 640 : 260);
    if (!more.hidden) {
      opt.click();
      opt.focus();
    } else if (more.hidden && a === 'patch' && visit.state.ledger) opt.click();
    el('tip').style.display = 'none';
    sync();
  }
}
undo.onclick = () => dispatch('undo');
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    reset();
    if (!more.hidden) opt.click();
    else if (allowed(visit.state, 'stop')) dispatch('stop');
  }
  if (e.key === 'z' && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    dispatch('undo');
  }
});
function action(e: PointerEvent) {
  let a = pick(e.clientX, e.clientY) as Action;
  if (a === 'hold' && installed(visit.state)) a = 'clip';
  if (a === 'feed' && !visit.state.ledger) a = 'ledger';
  else if (a === 'feed' && visit.state.payment === 'rail') a = 'pull';
  if (a === 'dish' && ready(visit.state) && !visit.state.ledger) a = 'ledger';
  return buttons.has(a) && allowed(visit.state, a) ? a : null;
}
let down: Action | null = null,
  startX = 0,
  startY = 0,
  lastAngle = 0;
function reset() {
  down = null;
  gesture.turn = 0;
  gesture.slide = 0;
}
canvas.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  down = action(e);
  startX = e.clientX;
  startY = e.clientY;
  lastAngle = crankAngle(startX, startY);
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointerup = (e) => {
  if (!e.isPrimary) return;
  const moved = Math.hypot(e.clientX - startX, e.clientY - startY) > 9;
  const a = down;
  const commit =
    a === 'pull' && moved
      ? Math.abs(gesture.turn) > 1.4
      : a === 'dish' && moved
        ? Math.abs(gesture.slide) > 0.7
        : a === action(e) || a === 'driver';
  reset();
  if (a && commit) dispatch(a);
};
canvas.onpointercancel = reset;
canvas.onlostpointercapture = reset;
canvas.onpointermove = (e) => {
  if (!e.isPrimary) return;
  if (down === 'pull') {
    const angle = crankAngle(e.clientX, e.clientY);
    const old = gesture.turn;
    gesture.turn += Math.atan2(Math.sin(angle - lastAngle), Math.cos(angle - lastAngle));
    lastAngle = angle;
    if (Math.trunc(old * 3) !== Math.trunc(gesture.turn * 3)) note(410, 0.043);
    return;
  }
  if (down === 'dish') {
    const toward = visit.state.ledger ? visit.state.payment === 'visitor' : visit.state.clip === 'near';
    const fraction = Math.min(1, Math.hypot(e.clientX - startX, e.clientY - startY) / 86);
    gesture.slide = (toward ? 1 : -1) * Math.PI * fraction;
    return;
  }
  const a = action(e),
    tip = el('tip');
  canvas.style.cursor = a ? 'pointer' : 'default';
  tip.style.display = a && e.pointerType === 'mouse' ? 'block' : 'none';
  if (a) {
    tip.textContent = labels(visit.state)[a];
    tip.style.left = Math.min(innerWidth - 155, e.clientX + 13) + 'px';
    tip.style.top = e.clientY + 16 + 'px';
  }
};
canvas.onpointerleave = () => {
  el('tip').style.display = 'none';
};
let last = 0,
  carry = 0,
  heard = 0;
function frame(now: number) {
  const dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  carry += dt;
  const s = visit.state;
  const moved = s.moved;
  while (carry >= 1 / 30) {
    tick(s);
    carry -= 1 / 30;
  }
  if (s.strikes > heard && !s.quiet) {
    note(1036, 1.4);
    note(1570, 1);
  }
  if (moved !== s.moved && s.moved >= 0) note(190 + s.moved * 30, 0.075);
  heard = s.strikes;
  render(s, dt);
  sync();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
