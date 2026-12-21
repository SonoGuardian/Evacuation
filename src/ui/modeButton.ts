import { attachTooltip } from './components/tooltip';
import { button, el, setText } from './dom';
import { type IconName, iconSvg } from './theme/icons';

/**
 * A HUD command button: icon, short label and its current state (e.g. [icon] Fire / Return).
 * Long-press (touch) or hover/focus (desktop) shows the description.
 */
export class ModeButton {
  readonly root: HTMLButtonElement;
  private readonly value: HTMLElement;
  private readonly iconSlot: HTMLElement;
  private iconName: IconName | null = null;

  constructor(className: string, caption: string, hint: string, onPress: () => void, iconName?: IconName) {
    this.root = button(`mode ${className}`, '', onPress);
    attachTooltip(this.root, hint);
    this.iconSlot = el('span', 'mode-icon');
    this.value = el('span', 'mode-value');
    const text = el('span', 'mode-text');
    text.append(el('span', 'mode-caption', caption), this.value);
    this.root.append(this.iconSlot, text);
    if (iconName) this.setIcon(iconName);
  }

  setIcon(name: IconName): void {
    if (name === this.iconName) return;
    this.iconName = name;
    this.iconSlot.innerHTML = iconSvg(name);
  }

  /** Show `text`; `state` drives color via CSS ([data-mode]). */
  set(text: string, state: string, disabled = false): void {
    setText(this.value, text);
    if (this.root.dataset.mode !== state) this.root.dataset.mode = state;
    if (this.root.disabled !== disabled) this.root.disabled = disabled;
  }
}
