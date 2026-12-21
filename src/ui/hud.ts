import { t } from '../i18n/en';
import { orderHold, selectAll } from '../input/orders';
import type { DevState } from '../input/devState';
import type { Selection } from '../input/selection';
import type { SimController } from '../sim/controller';
import { button, el, setText } from './dom';
import { DevMenu } from './devMenu';
import { createHelpPanel } from './helpPanel';
import { SquadList } from './squadList';

/**
 * DOM overlay HUD: pause/resume, speed, help, paused banner, squad list, Hold and All.
 * Buttons call the same order helpers as the keyboard and pointer input.
 */
export class Hud {
  private readonly pauseBtn: HTMLButtonElement;
  private readonly speedBtn: HTMLButtonElement;
  private readonly holdBtn: HTMLButtonElement;
  private readonly banner: HTMLElement;
  private readonly bannerQueued: HTMLElement;
  private readonly squad: SquadList;

  private readonly devMenu: DevMenu;

  constructor(
    root: HTMLElement,
    private readonly controller: SimController,
    private readonly selection: Selection,
    dev: DevState,
  ) {
    const top = el('div', 'hud-top');
    this.pauseBtn = button('pause', t.hud.pause, () => controller.togglePause());
    this.speedBtn = button('speed', t.hud.speed(controller.speed), () => controller.cycleSpeed());
    const help = createHelpPanel();
    const helpBtn = button('help', t.hud.help, () => help.classList.toggle('hidden'));
    const spacer = el('div', 'spacer');
    this.devMenu = new DevMenu(controller, dev);
    top.append(this.pauseBtn, this.speedBtn, spacer, this.devMenu.toggle, helpBtn);

    this.banner = el('div', 'hud-banner hidden');
    this.bannerQueued = el('span', 'banner-queued');
    this.banner.append(el('strong', '', t.hud.pausedBanner), this.bannerQueued);

    const bottom = el('div', 'hud-bottom');
    this.squad = new SquadList(controller, selection);
    const actions = el('div', 'hud-actions');
    this.holdBtn = button('hold', t.hud.hold, () => orderHold(controller, selection));
    actions.append(
      button('all', t.hud.selectAll, () => selectAll(controller, selection)),
      this.holdBtn,
    );
    bottom.append(this.squad.root, actions);

    root.append(top, this.banner, bottom, help, this.devMenu.panel);
    const loop = () => {
      this.update();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private update(): void {
    const c = this.controller;
    setText(this.pauseBtn, c.paused ? t.hud.resume : t.hud.pause);
    this.pauseBtn.classList.toggle('active', c.paused);
    setText(this.speedBtn, t.hud.speed(c.speed));
    this.holdBtn.disabled = this.selection.selected.size === 0;
    this.banner.classList.toggle('hidden', !c.paused);
    const n = c.pendingCommands.length;
    setText(this.bannerQueued, n > 0 ? `${t.hud.queuedOrders(n)} · ${t.hud.ordersOnResume}` : t.hud.ordersOnResume);
    this.squad.update();
    this.devMenu.update();
  }
}
