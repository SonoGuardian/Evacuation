import type { FireMode } from '../data/fireModes';
import { t } from '../i18n/en';
import type { Selection } from '../input/selection';
import type { SimController } from '../sim/controller';
import { effectiveFireMode, effectiveGait } from '../sim/pending';
import { isAlive } from '../sim/unit';
import { el } from './dom';
import { FormationMenu } from './formationMenu';
import { commandGroup } from './hudParts';
import { ModeButton } from './modeButton';
import type { IconName } from './theme/icons';
import { type CommandGroupId, type CommandId, commandBarVM } from './viewmodels/hudVM';

export interface CommandHandlers {
  all: () => void;
  hold: () => void;
  fire: () => void;
  gait: () => void;
  heal: () => void;
  canHeal: () => boolean;
  search: () => void;
  canSearch: () => boolean;
}

const FIRE_ICONS: Record<FireMode, IconName> = { free: 'fireFree', return: 'fireReturn', hold: 'fireHold' };

/**
 * Contextual command bar: "All" is always there; Stance / Movement / Actions groups show only the
 * actions valid for the current selection (see commandBarVM). With nothing selected, a hint.
 * No "More" group yet: there are no rare actions (decisions.md).
 */
export class CommandBar {
  readonly root = el('div', 'hud-actions');
  private readonly all: ModeButton;
  private readonly buttons: Record<CommandId, ModeButton>;
  private readonly groups: Record<CommandGroupId, HTMLElement>;
  private readonly formation: FormationMenu;
  private readonly hint = el('span', 'hud-actions-hint', t.hud.selectHint);
  /** Starts as a value no layout produces, so the first update always applies visibility. */
  private lastKey = '-';

  constructor(
    private readonly controller: SimController,
    private readonly selection: Selection,
    private readonly on: CommandHandlers,
  ) {
    this.all = new ModeButton('all', t.hud.selectAll, t.hud.selectAllHint, on.all, 'soldier');
    this.formation = new FormationMenu(controller);
    this.buttons = {
      hold: new ModeButton('hold', t.hud.hold, t.hud.holdHint, on.hold, 'hold'),
      fire: new ModeButton('fire', t.fireMode.caption, t.fireMode.hint, on.fire, 'fireFree'),
      gait: new ModeButton('gait', t.gait.caption, t.gait.hint, on.gait, 'walk'),
      formation: this.formation.button,
      heal: new ModeButton('heal', t.run.mission.heal, t.run.mission.healHint, on.heal, 'medkit'),
      search: new ModeButton('search', t.hud.search, t.hud.searchHint, on.search, 'search'),
    };
    const g = t.hud.groups;
    const b = this.buttons;
    this.groups = {
      stance: commandGroup(g.stance, [b.hold.root, b.fire.root]),
      movement: commandGroup(g.movement, [b.gait.root, b.formation.root]),
      actions: commandGroup(g.actions, [b.search.root, b.heal.root]),
    };
    this.root.append(this.all.root, this.hint, this.groups.stance, this.groups.movement, this.groups.actions);
  }

  get formationPanel(): HTMLElement {
    return this.formation.panel;
  }

  destroy(): void {
    this.formation.destroy();
  }

  update(): void {
    const c = this.controller;
    const units = c.world.units.filter(isAlive);
    const selected = units.filter((u) => this.selection.has(u.id));
    const kits = c.world.medkits;
    const vm = commandBarVM({ selected, medkits: kits, canHeal: this.on.canHeal(), canSearch: this.on.canSearch() });
    const visible = new Map<CommandId, boolean>();
    for (const grp of vm) for (const btn of grp.buttons) visible.set(btn.id, btn.enabled);
    const key = vm.map((grp) => `${grp.id}:${grp.buttons.map((x) => `${x.id}${x.enabled ? 1 : 0}`).join('')}`).join('|');
    if (key !== this.lastKey) {
      this.lastKey = key;
      for (const id of Object.keys(this.groups) as CommandGroupId[]) this.groups[id].classList.toggle('hidden', !vm.some((x) => x.id === id));
      for (const id of Object.keys(this.buttons) as CommandId[]) this.buttons[id].root.classList.toggle('hidden', !visible.has(id));
      this.hint.classList.toggle('hidden', vm.length > 0);
      this.root.classList.toggle('empty', vm.length === 0);
    }
    this.all.set(String(units.length), selected.length === units.length && units.length > 0 ? 'on' : 'off');
    if (vm.length === 0) {
      this.formation.close();
      return;
    }
    const holding = selected.every((u) => u.stance === 'hold');
    this.buttons.hold.set(holding ? t.hud.holdOn : t.hud.holdOff, holding ? 'on' : 'off');
    const mode = shared(selected.map((u) => effectiveFireMode(c, u)));
    this.buttons.fire.set(mode ? t.fireMode[mode] : t.fireMode.mixed, mode ?? 'mixed');
    this.buttons.fire.setIcon(FIRE_ICONS[mode ?? 'free']);
    const gait = shared(selected.map((u) => effectiveGait(c, u)));
    this.buttons.gait.set(gait ? t.gait[gait] : t.gait.mixed, gait ?? 'mixed');
    this.buttons.gait.setIcon(gait === 'sneak' ? 'sneak' : 'walk');
    this.formation.update();
    this.buttons.search.set('', 'off');
    this.buttons.heal.set(kits === null ? t.run.mission.unlimited : String(kits), 'heal', !(visible.get('heal') ?? false));
  }
}

/** The single value all entries share, or null if mixed / empty. */
function shared<T>(values: readonly T[]): T | null {
  const set = new Set(values);
  return set.size === 1 ? values[0] : null;
}
