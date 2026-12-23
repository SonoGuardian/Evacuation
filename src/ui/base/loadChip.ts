import { t } from '../../i18n/en';
import type { SimController } from '../../sim/controller';
import type { Selection } from '../../input/selection';
import { orderDropLoot } from '../../input/orders';
import { uiButton } from '../components/button';
import { sectionTitle } from '../components/card';
import { openSheet } from '../components/sheet';
import { el } from '../dom';
import { icon } from '../theme/icons';
import { loadChip, loadSheet } from '../viewmodels/loadVM';

/**
 * HUD Load chip (TASK 13g): squad kg / capacity and the level; opens the Load sheet with each
 * soldier's loadout, the haul and Drop buttons. Hidden when the mission doesn't track weight.
 */
export class LoadChipView {
  readonly root = el('button', 'load-chip hidden');
  private readonly text = el('span', 'num');
  private key = '';

  constructor(
    private readonly controller: SimController,
    private readonly selection: Selection,
  ) {
    this.root.type = 'button';
    this.root.append(icon('weight'), this.text);
    this.root.addEventListener('click', () => this.open());
  }

  update(): void {
    const chip = loadChip(this.controller.world);
    const key = chip ? `${chip.text}|${chip.level}` : '';
    if (key === this.key) return;
    this.key = key;
    this.root.classList.toggle('hidden', !chip);
    if (!chip) return;
    this.root.className = `load-chip load-chip--${chip.level}`;
    this.text.textContent = `${chip.text} · ${t.base.load.levels[chip.level]}`;
    this.root.setAttribute('aria-label', chip.label);
  }

  private open(): void {
    const body = el('div', 'shelter-sheet');
    const sheet = openSheet(t.base.load.title, body);
    const fill = () => {
      const vm = loadSheet(this.controller.world, (id) => t.soldier.items[id as keyof typeof t.soldier.items]?.[0] ?? id);
      if (!vm) return sheet.close();
      const L = t.base.load;
      body.replaceChildren(el('strong', 'num', `${vm.total} · ${vm.levelLabel}`), el('span', 'num', vm.free), el('p', 'muted', vm.effect), sectionTitle(L.soldiers));
      for (const s of vm.soldiers) body.append(el('div', 'load-haul num', `${s.name}: ${s.text}`));
      body.append(el('div', 'load-haul num', `${L.pack}: ${vm.pack}`), sectionTitle(L.haul));
      if (vm.haul.length === 0 && vm.gear.length === 0) body.append(el('p', 'muted', L.noHaul));
      for (const h of vm.haul) {
        const row = el('div', 'load-haul');
        const drop = (n: number) => () => {
          orderDropLoot(this.controller, this.selection, h.id, n);
          // Applied on the next tick (or on resume while paused): refresh shortly after.
          window.setTimeout(fill, 120);
        };
        row.append(el('span', 'num', `${h.count} ${h.name} · ${h.kg} kg`), uiButton({ label: L.drop, description: L.dropHint, onPress: drop(1) }).el, uiButton({ label: L.dropAll, description: L.dropHint, onPress: drop(h.count) }).el);
        body.append(row);
      }
      for (const g of vm.gear) body.append(el('div', 'load-haul num', `${g.name} · ${g.kg} kg`));
      body.append(el('p', 'muted', L.haulRule));
    };
    fill();
  }
}
