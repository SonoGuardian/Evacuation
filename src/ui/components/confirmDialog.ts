import { uiButton } from './button';
import { openSheet } from './sheet';

export interface ConfirmOptions {
  title: string;
  /** The consequence, spelled out. */
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}

/** Confirmation for destructive actions. Cancel is focused first. */
export function confirmDialog(o: ConfirmOptions): void {
  const body = document.createElement('div');
  body.className = 'ui-confirm';
  const p = document.createElement('p');
  p.textContent = o.message;
  const actions = document.createElement('div');
  actions.className = 'ui-actions';
  const cancel = uiButton({ label: o.cancelLabel, onPress: () => sheet.close() });
  cancel.el.dataset.autofocus = '';
  const ok = uiButton({
    label: o.confirmLabel,
    variant: o.danger ? 'danger' : 'primary',
    onPress: () => {
      sheet.close();
      o.onConfirm();
    },
  });
  actions.append(cancel.el, ok.el);
  body.append(p, actions);
  const sheet = openSheet(o.title, body, undefined, 'alertdialog');
}
