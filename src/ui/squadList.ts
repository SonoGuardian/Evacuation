import { findSoldier } from '../data/soldiers';
import { t } from '../i18n/en';
import type { Selection } from '../input/selection';
import { roleColor } from '../render/palette';
import type { SimController } from '../sim/controller';
import { type Unit, isAlive } from '../sim/unit';
import { cssColor, el, setText } from './dom';

interface Card {
  root: HTMLButtonElement;
  status: HTMLElement;
  hp: HTMLElement;
}

/** One large card per soldier. Tap = select that soldier (Shift+click adds on desktop). */
export class SquadList {
  readonly root = el('div', 'squad-list');
  private readonly cards = new Map<number, Card>();

  constructor(
    private readonly controller: SimController,
    private readonly selection: Selection,
  ) {
    for (const u of controller.world.units) this.addCard(u);
  }

  private addCard(u: Unit): void {
    const soldier = findSoldier(u.soldierId);
    const root = el('button', 'squad-card');
    root.type = 'button';
    root.style.setProperty('--role', cssColor(roleColor(u.roleId)));
    const badge = el('span', 'squad-badge', t.roles[u.roleId].letter);
    const text = el('span', 'squad-text');
    text.append(
      el('span', 'squad-callsign', soldier?.callsign ?? ''),
      el('span', 'squad-name', soldier ? `${soldier.firstName} ${soldier.lastName}` : ''),
      el('span', 'squad-role', t.roles[u.roleId].name),
    );
    const status = el('span', 'squad-status');
    const hpBar = el('span', 'squad-hp');
    const hp = el('span', 'squad-hp-fill');
    hpBar.append(hp);
    text.append(status, hpBar);
    root.append(badge, text);
    root.addEventListener('pointerdown', (e) => e.preventDefault());
    root.addEventListener('click', (e) => {
      if (e.shiftKey) this.selection.toggle(u.id);
      else this.selection.set([u.id]);
      root.blur();
    });
    this.root.append(root);
    this.cards.set(u.id, { root, status, hp });
  }

  update(): void {
    const queued = new Set<number>();
    for (const cmd of this.controller.pendingCommands) for (const id of cmd.unitIds) queued.add(id);
    for (const u of this.controller.world.units) {
      const card = this.cards.get(u.id);
      if (!card) continue;
      card.root.classList.toggle('selected', this.selection.has(u.id));
      card.root.classList.toggle('dead', !isAlive(u));
      card.root.disabled = !isAlive(u);
      setText(card.status, statusText(u, queued.has(u.id)));
      const width = `${Math.round((100 * u.hp) / u.maxHp)}%`;
      if (card.hp.style.width !== width) card.hp.style.width = width;
    }
  }
}

function statusText(u: Unit, queued: boolean): string {
  if (!isAlive(u)) return t.status.dead;
  if (queued) return t.status.queued;
  if (u.reloadLeft > 0) return t.status.reloading;
  if (u.targetId !== null) return t.status.engaging;
  if (u.moveTarget) return t.status.moving;
  if (u.stance === 'hold') return t.stance.hold;
  return t.status.idle;
}
