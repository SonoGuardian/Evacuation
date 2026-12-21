import type { FireMode } from '../data/fireModes';
import { t } from '../i18n/en';
import { orderCycleFireMode, orderHold, selectAll } from '../input/orders';
import type { DevState } from '../input/devState';
import type { Selection } from '../input/selection';
import type { SimController } from '../sim/controller';
import { objectiveText } from './objectiveText';
import { button, el, setText } from './dom';
import { DevMenu } from './devMenu';
import { type EndScreenActions, createEndScreen } from './endScreen';
import { createHelpPanel } from './helpPanel';
import { SquadList } from './squadList';

/**
 * DOM overlay HUD: pause/resume, speed, help, paused banner, squad list, Hold and All, end screen.
 * Buttons call the same order helpers as the keyboard and pointer input.
 */
export class Hud {
  private readonly pauseBtn: HTMLButtonElement;
  private readonly speedBtn: HTMLButtonElement;
  private readonly holdBtn: HTMLButtonElement;
  private readonly fireBtn: HTMLButtonElement;
  private readonly banner: HTMLElement;
  private readonly bannerQueued: HTMLElement;
  private readonly objectiveLine: HTMLElement;
  private readonly squad: SquadList;

  private readonly devMenu: DevMenu;
  private endShown = false;
  private frame = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly controller: SimController,
    private readonly selection: Selection,
    dev: DevState,
    private readonly actions: EndScreenActions,
  ) {
    const top = el('div', 'hud-top');
    this.pauseBtn = button('pause', t.hud.pause, () => controller.togglePause());
    this.speedBtn = button('speed', t.hud.speed(controller.speed), () => controller.cycleSpeed());
    const help = createHelpPanel(actions.menu);
    const helpBtn = button('help', t.hud.help, () => help.classList.toggle('hidden'));
    const spacer = el('div', 'spacer');
    this.devMenu = new DevMenu(controller, dev);
    top.append(this.pauseBtn, this.speedBtn, spacer, this.devMenu.toggle, helpBtn);

    this.banner = el('div', 'hud-banner hidden');
    this.bannerQueued = el('span', 'banner-queued');
    this.banner.append(el('strong', '', t.hud.pausedBanner), this.bannerQueued);

    const bottom = el('div', 'hud-bottom');
    this.squad = new SquadList(controller, selection);
    const actionBar = el('div', 'hud-actions');
    this.holdBtn = button('hold', t.hud.hold, () => orderHold(controller, selection));
    this.fireBtn = button('fire', t.fireMode.label(t.fireMode.free), () => orderCycleFireMode(controller, selection));
    this.fireBtn.title = t.fireMode.hint;
    actionBar.append(
      button('all', t.hud.selectAll, () => selectAll(controller, selection)),
      this.holdBtn,
      this.fireBtn,
    );
    bottom.append(this.squad.root, actionBar);

    this.objectiveLine = el('div', 'hud-objective');
    root.append(top, this.objectiveLine, this.banner, bottom, help, this.devMenu.panel);
    const loop = () => {
      this.update();
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.root.replaceChildren();
  }

  private update(): void {
    const c = this.controller;
    setText(this.pauseBtn, c.paused ? t.hud.resume : t.hud.pause);
    this.pauseBtn.classList.toggle('active', c.paused);
    setText(this.speedBtn, t.hud.speed(c.speed));
    this.holdBtn.disabled = this.selection.selected.size === 0;
    this.fireBtn.disabled = this.selection.selected.size === 0;
    const mode = selectionFireMode(c, this.selection);
    setText(this.fireBtn, t.fireMode.label(mode ? t.fireMode[mode] : t.fireMode.mixed));
    this.fireBtn.dataset.mode = mode ?? 'mixed';
    this.banner.classList.toggle('hidden', !c.paused);
    const n = c.pendingCommands.length;
    setText(this.bannerQueued, n > 0 ? `${t.hud.queuedOrders(n)} · ${t.hud.ordersOnResume}` : t.hud.ordersOnResume);
    setText(this.objectiveLine, objectiveText(c.world));
    this.squad.update();
    this.devMenu.update();
    if (c.world.outcome && !this.endShown) {
      this.endShown = true;
      this.root.append(createEndScreen(c.world, this.actions));
    }
  }
}

/** The selection's shared fire mode; null if mixed. With nothing selected, the squad's shared mode. */
function selectionFireMode(c: SimController, selection: Selection): FireMode | null {
  const ids = selection.selected.size > 0 ? selection.selected : new Set(c.world.units.map((u) => u.id));
  const modes = new Set(c.world.units.filter((u) => ids.has(u.id)).map((u) => u.fireMode));
  return modes.size === 1 ? [...modes][0] : null;
}
