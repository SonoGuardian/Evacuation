import { button, el, setText } from './dom';

/** A HUD button with a small caption over its current value (e.g. "Fire" / "Return"). */
export class ModeButton {
  readonly root: HTMLButtonElement;
  private readonly value: HTMLElement;

  constructor(className: string, caption: string, hint: string, onPress: () => void) {
    this.root = button(`mode ${className}`, '', onPress);
    this.root.title = hint;
    this.value = el('span', 'mode-value');
    this.root.append(el('span', 'mode-caption', caption), this.value);
  }

  /** Show `text`; `state` drives color via CSS ([data-mode]). */
  set(text: string, state: string, disabled = false): void {
    setText(this.value, text);
    if (this.root.dataset.mode !== state) this.root.dataset.mode = state;
    this.root.disabled = disabled;
  }
}
