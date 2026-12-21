import { button, el, setText } from './dom';
import { type IconName, iconSvg } from './theme/icons';

/** A top-bar button with an icon and a label that can both change (Pause / Resume). */
export class IconButton {
  readonly root: HTMLButtonElement;
  private readonly label = el('span', 'icon-btn-label');
  private readonly iconSlot = el('span', 'icon-btn-icon');
  private iconName: IconName | null = null;

  constructor(className: string, iconName: IconName, label: string, onPress: () => void) {
    this.root = button(`icon-btn ${className}`, '', onPress);
    this.root.append(this.iconSlot, this.label);
    this.set(iconName, label);
  }

  set(iconName: IconName, label: string): void {
    if (iconName !== this.iconName) {
      this.iconName = iconName;
      this.iconSlot.innerHTML = iconSvg(iconName);
    }
    setText(this.label, label);
  }
}

/** Objective tracker in the top bar: icon, objective line and a thin progress bar. */
export class TrackerView {
  readonly root = el('div', 'hud-tracker');
  private readonly iconSlot = el('span', 'hud-tracker-icon');
  private readonly text = el('span', 'hud-tracker-text');
  private readonly bar = el('span', 'hud-tracker-bar');
  private readonly fill = el('span', 'hud-tracker-fill');
  private iconName: IconName | null = null;

  constructor(label: string) {
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-label', label);
    this.bar.append(this.fill);
    this.root.append(this.iconSlot, this.text, this.bar);
  }

  set(iconName: IconName, text: string, progress: number | null): void {
    if (iconName !== this.iconName) {
      this.iconName = iconName;
      this.iconSlot.innerHTML = iconSvg(iconName);
    }
    setText(this.text, text);
    this.bar.classList.toggle('hidden', progress === null);
    const w = `${Math.round(100 * (progress ?? 0))}%`;
    if (this.fill.style.width !== w) this.fill.style.width = w;
  }
}

/** Command bar group: a caption (hidden on narrow screens) and its buttons. */
export function commandGroup(label: string, buttons: HTMLElement[]): HTMLElement {
  const g = el('div', 'hud-group');
  g.setAttribute('role', 'group');
  g.setAttribute('aria-label', label);
  g.style.setProperty('--n', String(buttons.length));
  const row = el('div', 'hud-group-row');
  row.append(...buttons);
  g.append(el('span', 'hud-group-label', label), row);
  return g;
}
