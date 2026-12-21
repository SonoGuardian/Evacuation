import { soldierOf } from '../sim/world';
import { t } from '../i18n/en';
import { effectiveFireMode } from '../sim/pending';
import type { Selection } from '../input/selection';
import { roleColor } from '../render/palette';
import type { SimController } from '../sim/controller';
import { isOutOfAmmo } from '../sim/soldierAi';
import { type Unit, isAlive } from '../sim/unit';
import { cssColor, el, setText } from './dom';

interface Card {
  root: HTMLButtonElement;
  status: HTMLElement;
  hp: HTMLElement;
  ammo: HTMLElement;
  ammoText: HTMLElement;
  magsLabel: HTMLElement;
  fire: HTMLElement;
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
    const soldier = soldierOf(this.controller.world, u);
    const root = el('button', 'squad-card');
    root.type = 'button';
    root.style.setProperty('--role', cssColor(roleColor(u.roleId)));
    const badge = el('span', 'squad-badge', t.roles[u.roleId].letter);
    const fire = el('span', 'squad-fire');
    const text = el('span', 'squad-text');
    text.append(
      el('span', 'squad-callsign', soldier?.callsign ?? ''),
      el('span', 'squad-name', soldier ? `${soldier.firstName} ${soldier.lastName}`.trim() : ''),
      el('span', 'squad-role', t.roles[u.roleId].name),
      el('span', 'squad-weapon', t.weapons[u.weaponId]),
    );
    const status = el('span', 'squad-status');
    const ammo = el('span', 'squad-ammo');
    const ammoText = el('span');
    const magsLabel = el('span', 'mags-label');
    ammo.append(ammoText, magsLabel);
    const hpBar = el('span', 'squad-hp');
    const hp = el('span', 'squad-hp-fill');
    hpBar.append(hp);
    text.append(status, ammo, hpBar);
    root.append(badge, text, fire);
    root.addEventListener('pointerdown', (e) => e.preventDefault());
    root.addEventListener('click', (e) => {
      if (e.shiftKey) this.selection.toggle(u.id);
      else this.selection.set([u.id]);
      root.blur();
    });
    this.root.append(root);
    this.cards.set(u.id, { root, status, hp, ammo, ammoText, magsLabel, fire });
  }

  update(): void {
    const queued = new Set<number>();
    for (const cmd of this.controller.pendingCommands) {
      if (cmd.type === 'MoveTo' || cmd.type === 'HoldPosition' || cmd.type === 'FocusFire') {
        for (const id of cmd.unitIds) queued.add(id);
      }
    }
    for (const u of this.controller.world.units) {
      const card = this.cards.get(u.id);
      if (!card) continue;
      card.root.classList.toggle('selected', this.selection.has(u.id));
      card.root.classList.toggle('dead', !isAlive(u));
      card.root.disabled = !isAlive(u);
      setText(card.status, statusText(u, queued.has(u.id)));
      const mode = effectiveFireMode(this.controller, u);
      setText(card.fire, isAlive(u) ? t.fireMode.glyph[mode] : '');
      card.fire.dataset.mode = mode;
      card.fire.title = t.fireMode.label(t.fireMode[mode]);
      setText(card.ammoText, isAlive(u) ? t.ammo(u.ammo, u.spareMags) : '');
      setText(card.magsLabel, isAlive(u) ? t.magsLabel(u.spareMags) : '');
      card.ammo.classList.toggle('low', u.ammo === 0 || (u.spareMags === 0 && u.ammo < 10));
      const width = `${Math.round((100 * u.hp) / u.maxHp)}%`;
      if (card.hp.style.width !== width) card.hp.style.width = width;
    }
  }
}

function statusText(u: Unit, queued: boolean): string {
  if (!isAlive(u)) return t.status.dead;
  if (queued) return t.status.queued;
  if (u.reloadLeft > 0) return t.status.reloading;
  if (isOutOfAmmo(u)) return t.status.noAmmo;
  if (u.targetId !== null) return t.status.engaging;
  if (u.moveTarget) return t.status.moving;
  if (u.stance === 'hold') return t.stance.hold;
  return t.status.idle;
}
