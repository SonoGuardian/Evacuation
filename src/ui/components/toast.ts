/** Short non-blocking message at the bottom; announced politely to screen readers. */
let region: HTMLElement | null = null;

export function toast(text: string, ms = 2400): void {
  if (!region || !region.isConnected) {
    region = document.createElement('div');
    region.className = 'ui-toasts';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    document.body.append(region);
  }
  const t = document.createElement('div');
  t.className = 'ui-toast';
  t.textContent = text;
  region.append(t);
  requestAnimationFrame(() => t.classList.add('is-open'));
  window.setTimeout(() => {
    t.classList.remove('is-open');
    window.setTimeout(() => t.remove(), 250);
  }, ms);
}
