import { SIM_CONFIG } from '../data/sim';
import { t } from '../i18n/en';
import type { Selection } from '../input/selection';
import type { ViewRequests } from '../input/viewRequests';
import { roleColor } from '../render/palette';
import type { SimController } from '../sim/controller';
import { effectiveFireMode, effectiveGait } from '../sim/pending';
import type { Unit } from '../sim/unit';
import { soldierOf } from '../sim/world';
import { cssColor, el, setText } from './dom';
import { type IconName, iconSvg } from './theme/icons';
import { lastHitTicks } from '../sim/events';
import { type CardIcon, type CardState, cardState } from './viewmodels/hudVM';

interface Card {
  root: HTMLButtonElement;
  status: HTMLElement;
  icons: HTMLElement;
  hpFill: HTMLElement;
  hpText: HTMLElement;
  rounds: HTMLElement;
  pips: HTMLElement;
  key: string;
}

const ICONS: Record<CardIcon, IconName> = {
  reloading: 'reload',
  noAmmo: 'warning',
  sneak: 'sneak',
  carrying: 'case',
  'fire-free': 'fireFree',
  'fire-return': 'fireReturn',
  'fire-hold': 'fireHold',
};

/**
 * One card per soldier: HP bar with number, rounds + spare-magazine pips, status icons,
 * selected outline + check, KIA greyed with a cross. Tap = select (Shift adds); a second tap on
 * an already selected card centers the camera on that soldier.
 */
/** Hold a squad card this long to open the character sheet. */
const LONG_PRESS_MS = 500;

export class SquadList {
  readonly root = el('div', 'squad-list');
  private readonly cards = new Map<number, Card>();

  constructor(
    private readonly controller: SimController,
    private readonly selection: Selection,
    private readonly view: ViewRequests,
  ) {
    this.root.setAttribute('role', 'group');
    this.root.setAttribute('aria-label', t.hud.squad);
    for (const u of controller.world.units) this.addCard(u);
  }

  private addCard(u: Unit): void {
    const soldier = soldierOf(this.controller.world, u);
    const root = el('button', 'squad-card');
    root.type = 'button';
    root.style.setProperty('--role', cssColor(roleColor(u.roleId)));
    const head = el('span', 'squad-head');
    const check = el('span', 'squad-check');
    check.innerHTML = iconSvg('check');
    const kia = el('span', 'squad-kia');
    kia.innerHTML = iconSvg('kia');
    head.append(
      el('span', 'squad-badge', t.roles[u.roleId].letter),
      el('span', 'squad-callsign', soldier?.callsign ?? ''),
      check,
      kia,
    );
    const icons = el('span', 'squad-icons');
    const status = el('span', 'squad-status');
    const hp = el('span', 'squad-hp');
    const hpBar = el('span', 'squad-hp-bar');
    const hpFill = el('span', 'squad-hp-fill');
    hpBar.append(hpFill);
    const hpText = el('span', 'squad-hp-text num');
    hp.append(hpBar, hpText);
    const ammo = el('span', 'squad-ammo');
    const rounds = el('span', 'squad-rounds num');
    const pips = el('span', 'squad-pips');
    ammo.append(rounds, pips);
    root.append(
      head,
      el('span', 'squad-weapon', `${t.roles[u.roleId].name} · ${t.weapons[u.weaponId]}`),
      hp,
      ammo,
      icons,
      status,
    );
    root.addEventListener('pointerdown', (e) => e.preventDefault());
    // Long-press opens the character sheet (TASK 11e) and swallows the click that follows.
    let pressTimer = 0;
    let longPressed = false;
    root.addEventListener('pointerdown', () => {
      longPressed = false;
      window.clearTimeout(pressTimer);
      pressTimer = window.setTimeout(() => {
        longPressed = true;
        this.view.sheetFor = u.id;
      }, LONG_PRESS_MS);
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel'] as const) root.addEventListener(ev, () => window.clearTimeout(pressTimer));
    root.setAttribute('aria-description', t.soldier.sheet.hint);
    root.addEventListener('click', (e) => {
      if (longPressed) {
        longPressed = false;
        return;
      }
      if (e.shiftKey) this.selection.toggle(u.id);
      else if (this.selection.has(u.id) && this.selection.selected.size === 1) this.view.centerOn = { ...u.pos };
      else this.selection.set([u.id]);
      root.blur();
    });
    this.root.append(root);
    this.cards.set(u.id, { root, status, icons, hpFill, hpText, rounds, pips, key: '' });
  }

  update(): void {
    const c = this.controller;
    const world = c.world;
    const queued = new Set<number>();
    for (const cmd of c.pendingCommands) {
      if (cmd.type === 'MoveTo' || cmd.type === 'HoldPosition' || cmd.type === 'FocusFire') for (const id of cmd.unitIds) queued.add(id);
    }
    const hits = lastHitTicks(world.events);
    const carriers = new Set(world.objective.items.map((i) => i.carriedBy).filter((id) => id !== null));
    for (const u of world.units) {
      const card = this.cards.get(u.id);
      if (!card) continue;
      const hit = hits.get(u.id);
      const s = cardState({
        unit: u,
        selected: this.selection.has(u.id),
        queued: queued.has(u.id),
        fireMode: effectiveFireMode(c, u),
        gait: effectiveGait(c, u),
        carrying: carriers.has(u.id),
        ticksSinceHit: hit === undefined ? null : world.tick - hit,
        ticksPerSecond: SIM_CONFIG.ticksPerSecond,
      });
      this.render(card, s, u);
    }
  }

  private render(card: Card, s: CardState, u: Unit): void {
    const key = JSON.stringify(s);
    if (key === card.key) return;
    card.key = key;
    const r = card.root;
    r.classList.toggle('selected', s.selected);
    r.classList.toggle('dead', s.dead);
    r.classList.toggle('hp-low', s.hpLow);
    r.classList.toggle('ammo-low', s.ammoLow);
    r.classList.toggle('hit', s.hit);
    r.disabled = s.dead;
    r.setAttribute('aria-pressed', String(s.selected));
    setText(card.status, statusText(s));
    card.hpFill.style.width = `${Math.round(100 * s.hpShare)}%`;
    setText(card.hpText, s.dead ? '' : String(s.hp));
    setText(card.rounds, s.dead ? '' : String(s.rounds));
    card.pips.replaceChildren(
      ...Array.from({ length: s.dead ? 0 : s.magPips }, () => el('i', 'pip')),
      ...(s.magOverflow > 0 ? [el('span', 'pip-more', `+${s.magOverflow}`)] : []),
    );
    card.icons.innerHTML = s.icons.map((i) => iconSvg(ICONS[i], `icon icon--${i}`)).join('');
    const soldier = soldierOf(this.controller.world, u);
    const parts = [
      soldier?.callsign ?? '',
      s.selected ? t.hud.selectedMark : '',
      statusText(s),
      s.dead ? '' : t.hud.hpLabel(s.hp, s.maxHp),
      s.dead ? '' : t.hud.ammoLabel(s.rounds, s.magazine, s.spareMags),
      ...s.icons.filter((i) => !i.startsWith('fire-')).map((i) => t.hud.icons[i as keyof typeof t.hud.icons]),
      s.icons.find((i) => i.startsWith('fire-'))?.replace('fire-', '') ?? '',
    ];
    r.setAttribute('aria-label', parts.filter(Boolean).join(', '));
    r.title = s.selected && !s.dead ? t.hud.centerHint : '';
  }
}

function statusText(s: CardState): string {
  if (s.status === 'holding') return t.stance.hold;
  return t.status[s.status];
}
