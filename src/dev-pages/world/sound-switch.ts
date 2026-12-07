// The world's sound switch (plan WD4): one small button, the same on the sound's page and on the house's. The sound is
// silent until it is pressed (a click, a tap, or Enter or Space on it; with `key`, that key anywhere on the page too):
// a browser allows sound to start only from such a gesture, so the switch is the only thing that turns it on.
// Development furniture; never shipped (src/dev-pages is never in a normal build). The switch's state is the page's:
// nothing is saved.
//
//   import { mountSoundSwitch } from './world/sound-switch.ts';
//   const sw = mountSoundSwitch(document.body, sound, { key: 'n' });
//   sw.destroy();

import type { WorldSound } from '../../workshop/view/world/contract.ts';

export interface SoundSwitch {
  readonly button: HTMLButtonElement;
  /** take the button and the key off */
  destroy(): void;
}

const CSS = `
.wsnd { position: fixed; right: 10px; top: 10px; z-index: 30; font: 13px/1 ui-sans-serif, system-ui, sans-serif;
  color: #e9e4d8; background: rgba(18, 22, 30, 0.78); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 8px;
  padding: 0 12px; min-height: 34px; cursor: pointer; touch-action: manipulation; backdrop-filter: blur(4px); }
.wsnd[aria-pressed=true] { background: #f0b46a; color: #1b1b1f; border-color: #f0b46a; }
.wsnd .wsnd-st { opacity: 0.7; margin-left: 6px; }
`;

export function mountSoundSwitch(host: HTMLElement, sound: Pick<WorldSound, 'on' | 'setOn'> & { readonly status?: string }, opts: { key?: string; fixed?: boolean } = {}): SoundSwitch {
  const doc = host.ownerDocument;
  const style = doc.createElement('style');
  style.textContent = CSS;
  doc.head.append(style);
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'wsnd';
  if (opts.fixed === false) button.style.position = 'static';
  const label = doc.createElement('span');
  const st = doc.createElement('span');
  st.className = 'wsnd-st';
  button.append(label, st);
  const show = (): void => {
    button.setAttribute('aria-pressed', String(sound.on));
    label.textContent = sound.on ? 'sound on' : 'sound off';
    const s = sound.status;
    st.textContent = s && s !== 'on' && s !== 'off' ? `(${s})` : '';
  };
  const toggle = (): void => {
    sound.setOn(!sound.on);
    show();
  };
  button.addEventListener('click', toggle);
  const onKey = (e: KeyboardEvent): void => {
    if (!opts.key || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.defaultPrevented) return;
    // never while typing (as the bench's own keys: shell/boot.ts `editable`)
    const t = e.target;
    if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.key.toLowerCase() === opts.key.toLowerCase()) toggle();
  };
  doc.addEventListener('keydown', onKey);
  // the status (starting, muted, hidden) changes without a press
  const timer = setInterval(show, 300);
  show();
  host.append(button);
  return {
    button,
    destroy() {
      clearInterval(timer);
      doc.removeEventListener('keydown', onKey);
      button.remove();
      style.remove();
    },
  };
}
