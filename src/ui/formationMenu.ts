import { FORMATION_LIST, type FormationId } from '../data/formations';
import { t } from '../i18n/en';
import { orderFormation } from '../input/orders';
import type { SimController } from '../sim/controller';
import { effectiveFormation } from '../sim/pending';
import { button, el } from './dom';
import { ModeButton } from './modeButton';
import { attachTooltip } from './components/tooltip';
import { FORMATION_ICONS } from './theme/formationIcons';
import { iconSvg } from './theme/icons';

/**
 * Formation picker: the button shows the current formation and opens a list of all of them
 * (scales to more formations than cycling would). Hotkey G toggles the list.
 */
export class FormationMenu {
  readonly button: ModeButton;
  readonly panel = el('div', 'formation-menu hidden');
  private readonly items = new Map<FormationId, HTMLButtonElement>();
  private readonly onKey = (e: KeyboardEvent) => {
    if (e.code === 'KeyG' && !e.repeat && !this.button.root.classList.contains('hidden')) this.toggle();
    if (e.code === 'Escape') this.close();
  };

  constructor(private readonly controller: SimController) {
    this.button = new ModeButton('formation', t.formation.caption, t.formation.hint, () => this.toggle(), 'formationFree');
    this.panel.append(el('h3', '', t.formation.caption));
    const grid = el('div', 'formation-grid');
    this.panel.append(grid);
    for (const id of FORMATION_LIST) {
      const item = button('formation-item', '', () => {
        orderFormation(controller, id);
        this.close();
      });
      item.innerHTML = iconSvg(FORMATION_ICONS[id]);
      item.setAttribute('aria-label', t.formation[id]);
      attachTooltip(item, `${t.formation[id]}: ${t.formation.descriptions[id]}`);
      this.items.set(id, item);
      grid.append(item);
    }
    window.addEventListener('keydown', this.onKey);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
  }

  get current(): FormationId {
    return effectiveFormation(this.controller);
  }

  update(): void {
    const current = this.current;
    this.button.set('', current);
    this.button.setIcon(FORMATION_ICONS[current]);
    this.button.root.setAttribute('aria-label', `${t.formation.caption}: ${t.formation[current]}`);
    this.button.root.classList.toggle('open', !this.panel.classList.contains('hidden'));
    for (const [id, item] of this.items) {
      item.classList.toggle('active', id === current);
      item.setAttribute('aria-pressed', String(id === current));
    }
  }

  private toggle(): void {
    this.panel.classList.toggle('hidden');
  }

  close(): void {
    this.panel.classList.add('hidden');
  }
}
