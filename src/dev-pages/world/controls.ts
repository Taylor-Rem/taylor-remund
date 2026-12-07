/**
 * Can every control on the page be pressed? Two builders' controls share /dev/world/ (the view buttons and the sound's
 * switch here, the sky's panel from sky-control.ts), and one has already covered the other. This asks the browser
 * what is under each visible control's centre; if it is not the control (or inside it), the control is covered, and
 * the page says so on the console (an error, so the stills' and checks' scripts see it). Checked when the page is
 * up, after a resize, and after any press (a panel folding changes the layout).
 */

/** Each visible control whose centre is covered by another element, or off the screen, described. */
export function coveredControls(): string[] {
  const out: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('button, input, select, [role="button"]')) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width < 1 || r.height < 1 || cs.visibility === 'hidden' || cs.display === 'none') continue;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const name = describe(el);
    if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) {
      out.push(`${name} is off the screen`);
      continue;
    }
    const hit = document.elementFromPoint(cx, cy);
    if (!hit || !(hit === el || el.contains(hit))) out.push(`${name} is under ${hit ? describe(hit as HTMLElement) : 'nothing'}`);
  }
  return out;
}

const describe = (el: HTMLElement): string => {
  const id = el.id ? `#${el.id}` : '';
  const cls = typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : '';
  const view = el.dataset['view'] ? `[data-view=${el.dataset['view']}]` : '';
  return `${el.tagName.toLowerCase()}${id}${cls}${view}`;
};

/** Check now and whenever the layout may have changed; say each new problem once. */
export function watchControls(): void {
  let said = '';
  let timer = 0;
  const check = (): void => {
    const c = coveredControls();
    const now = c.join('; ');
    if (c.length && now !== said) console.error(`/dev/world/: a control is covered: ${now}`);
    said = now;
  };
  const soon = (): void => {
    clearTimeout(timer);
    timer = window.setTimeout(check, 400);
  };
  addEventListener('resize', soon);
  addEventListener('click', soon, true);
  soon();
}
