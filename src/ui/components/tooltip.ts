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
