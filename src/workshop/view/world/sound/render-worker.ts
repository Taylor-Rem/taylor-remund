/**
 * The world's sound rendered off the page's thread (plan WD4): the beds and grains take most of a second to render,
 * which on the page's own thread would stall the picture when the sound is switched on. Asked with `{ sr }`, it answers
 * with everything `renderAll` makes, the samples handed over rather than copied.
 */
import { renderAll } from './render.ts';

const scope = globalThis as unknown as {
  onmessage: ((e: MessageEvent<{ sr: number }>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
};

scope.onmessage = (e) => {
  const r = renderAll(e.data.sr);
  const transfer: Transferable[] = [];
  for (const b of Object.values(r.beds)) transfer.push(b.buffer as ArrayBuffer);
  for (const list of Object.values(r.grains)) for (const b of list) transfer.push(b.buffer as ArrayBuffer);
  scope.postMessage(r, transfer);
};
