import { type IconName, icon } from '../theme/icons';
import { attachTooltip } from './tooltip';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'icon';

export interface ButtonOptions {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  /** Small second line, e.g. the current state ("Free"). */
  state?: string;
  /** Long-press / hover description. */
  description?: string;
  pressed?: boolean;
  disabled?: boolean;
  /** In-mission buttons drop focus after a press so Space keeps meaning "pause". */
  dropFocus?: boolean;
  className?: string;
}

export interface UiButton {
  el: HTMLButtonElement;
  setLabel(label: string, state?: string): void;
  setPressed(on: boolean): void;
  setDisabled(on: boolean): void;
}

/** The one button factory for new UI: primary / secondary / danger / icon-only. */
export function uiButton(o: ButtonOptions): UiButton {
  const variant = o.variant ?? 'secondary';
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `ui-btn ui-btn--${variant}${o.className ? ' ' + o.className : ''}`;
  if (o.icon) b.append(icon(o.icon));
  const text = document.createElement('span');
  text.className = 'ui-btn__label';
  const state = document.createElement('span');
  state.className = 'ui-btn__state';
  b.append(text, state);
  if (o.dropFocus) b.addEventListener('pointerdown', (e) => e.preventDefault());
  b.addEventListener('click', () => {
    if (b.disabled) return;
    o.onPress();
    if (o.dropFocus) b.blur();
  });
  if (o.description) attachTooltip(b, o.description);

  const api: UiButton = {
    el: b,
    setLabel(label, st) {
      if (variant === 'icon') {
        b.setAttribute('aria-label', label);
        b.title = label;
        text.textContent = '';
      } else text.textContent = label;
      state.textContent = st ?? '';
      state.hidden = !st;
    },
    setPressed(on) {
      b.setAttribute('aria-pressed', String(on));
    },
    setDisabled(on) {
      b.disabled = on;
    },
  };
  api.setLabel(o.label, o.state);
  if (o.pressed !== undefined) api.setPressed(o.pressed);
  if (o.disabled) api.setDisabled(true);
  return api;
}
