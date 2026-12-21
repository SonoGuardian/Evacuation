import { FORMATION_LIST, type FormationId } from '../data/formations';
import { t } from '../i18n/en';
import { orderFormation } from '../input/orders';
import type { SimController } from '../sim/controller';
import { effectiveFormation } from '../sim/pending';
import { button, el } from './dom';
import { ModeButton } from './modeButton';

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
    for (const id of FORMATION_LIST) {
      const item = button('formation-item', t.formation[id], () => {
        orderFormation(controller, id);
        this.close();
      });
      item.title = t.formation.descriptions[id];
      this.items.set(id, item);
      this.panel.append(item);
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
    this.button.set(t.formation[current], current);
    this.button.root.classList.toggle('open', !this.panel.classList.contains('hidden'));
    for (const [id, item] of this.items) item.classList.toggle('active', id === current);
  }

  private toggle(): void {
    this.panel.classList.toggle('hidden');
  }

  close(): void {
    this.panel.classList.add('hidden');
  }
}
