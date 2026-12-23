/**
 * Replace a screen and keep its scroll position. The shelter screens re-render whole on every change,
 * and the scrolling element (`.main-menu`) is new each time, so without this a tap on "+1 medkit"
 * low on the page jumps back to the top.
 */
export function replaceKeepingScroll(host: HTMLElement, next: HTMLElement, keep: boolean): void {
  const old = host.querySelector<HTMLElement>(':scope > .main-menu');
  const top = keep && old ? old.scrollTop : 0;
  host.replaceChildren(next);
  next.scrollTop = top;
  host.scrollTop = keep ? host.scrollTop : 0;
}
