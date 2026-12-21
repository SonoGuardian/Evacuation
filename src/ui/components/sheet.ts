import { icon } from '../theme/icons';

export interface SheetHandle {
  el: HTMLElement;
  body: HTMLElement;
  close(): void;
}

const openSheets: SheetHandle[] = [];

/**
 * Bottom sheet on narrow screens, centred modal on wide ones (CSS decides). Esc or the backdrop
 * closes it. Focus moves into the sheet and returns to the opener on close.
 */
export function openSheet(title: string, content: HTMLElement, onClose?: () => void, role: 'dialog' | 'alertdialog' = 'dialog'): SheetHandle {
  const opener = document.activeElement as HTMLElement | null;
  const backdrop = document.createElement('div');
  backdrop.className = 'ui-sheet-backdrop';
  const sheet = document.createElement('section');
  sheet.className = 'ui-sheet';
  sheet.setAttribute('role', role);
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', title);
  const head = document.createElement('header');
  head.className = 'ui-sheet__head';
  const h = document.createElement('h2');
  h.textContent = title;
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'ui-btn ui-btn--icon';
  x.setAttribute('aria-label', 'Close');
  x.append(icon('close'));
  head.append(h, x);
  const body = document.createElement('div');
  body.className = 'ui-sheet__body';
  body.append(content);
  sheet.append(head, body);
  backdrop.append(sheet);
  document.body.append(backdrop);

  const handle: SheetHandle = { el: sheet, body, close };
  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape' && openSheets[openSheets.length - 1] === handle) {
      e.stopPropagation();
      close();
    }
  }
  function close(): void {
    const i = openSheets.indexOf(handle);
    if (i < 0) return;
    openSheets.splice(i, 1);
    window.removeEventListener('keydown', onKey, true);
    backdrop.remove();
    opener?.focus?.();
    onClose?.();
  }
  x.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  window.addEventListener('keydown', onKey, true);
  openSheets.push(handle);
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    (sheet.querySelector('[data-autofocus]') as HTMLElement | null ?? x).focus({ preventScroll: true });
  });
  return handle;
}

/** True while any sheet or dialog is open (keyboard shortcuts should step aside). */
export function sheetOpen(): boolean {
  return openSheets.length > 0;
}
