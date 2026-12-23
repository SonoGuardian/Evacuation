/**
 * Description popover: hover/focus on desktop, long-press (450 ms) on touch. Never the only way to
 * reach an action: it only explains it. A long-press suppresses the click that follows it.
 */
const LONG_PRESS_MS = 450;
let open: HTMLElement | null = null;

function hide(): void {
  open?.remove();
  open = null;
}

function show(target: HTMLElement, text: string): void {
  hide();
  const tip = document.createElement('div');
  tip.className = 'ui-tooltip';
  tip.setAttribute('role', 'tooltip');
  tip.textContent = text;
  document.body.append(tip);
  const r = target.getBoundingClientRect();
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  const left = Math.min(window.innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2));
  const above = r.top - h - 8;
  tip.style.left = `${left}px`;
  tip.style.top = `${above >= 8 ? above : r.bottom + 8}px`;
  open = tip;
}

export function attachTooltip(target: HTMLElement, text: string): void {
  target.setAttribute('aria-description', text);
  let timer = 0;
  let longPressed = false;
  target.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') show(target, text);
  });
  target.addEventListener('pointerleave', hide);
  target.addEventListener('focus', () => {
    if (target.matches(':focus-visible')) show(target, text);
  });
  target.addEventListener('blur', hide);
  target.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    longPressed = false;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      longPressed = true;
      show(target, text);
    }, LONG_PRESS_MS);
  });
  const cancel = () => window.clearTimeout(timer);
  target.addEventListener('pointerup', cancel);
  target.addEventListener('pointercancel', cancel);
  target.addEventListener('contextmenu', (e) => e.preventDefault());
  target.addEventListener(
    'click',
    (e) => {
      if (!longPressed) return;
      longPressed = false;
      e.stopImmediatePropagation();
      e.preventDefault();
      window.setTimeout(hide, 1500);
    },
    true,
  );
}

/** Elements whose meaning lives in a title or `data-help`: chips, stock items, badges (TASK 15f QoL 2). */
const HELP_SELECTOR = '.ui-chip[title], .shelter-stock__item[title], .squad-badge[title], [data-help]';

/**
 * Tap-and-hold help everywhere (TASK 15f): on touch, holding a chip, badge or stock item shows its
 * title text, so nothing is hover-only. Installed once for the document; explicit tooltips win.
 */
export function installHoldHelp(root: Document = document): void {
  let timer = 0;
  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const target = (e.target as Element | null)?.closest<HTMLElement>(HELP_SELECTOR);
    if (!target || target.hasAttribute('aria-description')) return;
    const text = target.dataset.help ?? target.title;
    if (!text) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      show(target, text);
      window.setTimeout(hide, 2500);
    }, LONG_PRESS_MS);
  });
  const cancel = () => window.clearTimeout(timer);
  root.addEventListener('pointerup', cancel);
  root.addEventListener('pointercancel', cancel);
}
