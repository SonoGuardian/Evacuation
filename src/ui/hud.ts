import { t } from '../i18n/en';
import { effectiveFireMode, effectiveGait } from '../sim/pending';
import {
  orderCycleFireMode,
  healPair,
  orderHeal,
  orderHold,
  orderToggleGait,
  selectAll,
} from '../input/orders';
import type { DevState } from '../input/devState';
import type { Selection } from '../input/selection';
import type { SimController } from '../sim/controller';
import { objectiveText } from './objectiveText';
import { button, el, setText } from './dom';
import { DevMenu } from './devMenu';
import { type EndScreenActions, createEndScreen } from './endScreen';
import { openHelpMenu } from './sheets/helpMenu';
import { Hints } from './hints';
import { nextHint } from './viewmodels/hintRules';
import { vibrateCasualty } from './settings';
import { SIM_CONFIG } from '../data/sim';
import type { ViewRequests } from '../input/viewRequests';
import { EventLog } from './eventLog';
import { FormationMenu } from './formationMenu';
import { eventFocus, eventText } from './eventText';
import { ModeButton } from './modeButton';
import { SquadList } from './squadList';

/**
 * DOM overlay HUD: pause/resume, speed, help, paused banner, squad list, Hold and All, end screen.
 * Buttons call the same order helpers as the keyboard and pointer input.
 */
export class Hud {
  private readonly pauseBtn: HTMLButtonElement;
  private readonly speedBtn: HTMLButtonElement;
  private readonly holdBtn: HTMLButtonElement;
  private readonly fireBtn: ModeButton;
  private readonly gaitBtn: ModeButton;
  private readonly formationMenu: FormationMenu;
  private readonly healBtn: ModeButton;
  private readonly banner: HTMLElement;
  private readonly bannerQueued: HTMLElement;
  private readonly bannerReason: HTMLElement;
  private readonly showBtn: HTMLButtonElement;
  private readonly log = new EventLog();
  private readonly objectiveLine: HTMLElement;
  private readonly squad: SquadList;

  private readonly devMenu: DevMenu;
  private endShown = false;
  private readonly hints = new Hints();
  private lastEventSeq = -1;
  private frame = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly controller: SimController,
    private readonly selection: Selection,
    dev: DevState,
    private readonly view: ViewRequests,
    private readonly actions: EndScreenActions,
  ) {
    const top = el('div', 'hud-top');
    this.pauseBtn = button('pause', t.hud.pause, () => controller.togglePause());
    this.speedBtn = button('speed', t.hud.speed(controller.speed), () => controller.cycleSpeed());
    const helpBtn = button('help', t.hud.help, () => openHelpMenu(controller, actions.menu));
    const spacer = el('div', 'spacer');
    this.devMenu = new DevMenu(controller, dev);
    top.append(this.pauseBtn, this.speedBtn, spacer, this.devMenu.toggle, helpBtn);

    this.banner = el('div', 'hud-banner hidden');
    this.bannerQueued = el('span', 'banner-queued');
    this.bannerReason = el('span', 'banner-reason');
    this.showBtn = button('banner-show', t.autoPause.show, () => this.showReason());
    this.banner.append(el('strong', '', t.hud.pausedBanner), this.bannerReason, this.bannerQueued, this.showBtn);

    const bottom = el('div', 'hud-bottom');
    this.squad = new SquadList(controller, selection);
    const actionBar = el('div', 'hud-actions');
    this.holdBtn = button('hold', t.hud.hold, () => orderHold(controller, selection));
    this.fireBtn = new ModeButton('fire', t.fireMode.caption, t.fireMode.hint, () =>
      orderCycleFireMode(controller, selection),
    );
    this.gaitBtn = new ModeButton('gait', t.gait.caption, t.gait.hint, () => orderToggleGait(controller, selection));
    this.formationMenu = new FormationMenu(controller);
    this.healBtn = new ModeButton('heal', t.run.mission.heal, t.run.mission.healHint, () => orderHeal(controller, selection));
    actionBar.append(
      button('all', t.hud.selectAll, () => selectAll(controller, selection)),
      this.holdBtn,
      this.fireBtn.root,
      this.gaitBtn.root,
      this.formationMenu.button.root,
      this.healBtn.root,
    );
    bottom.append(this.squad.root, actionBar);

    this.objectiveLine = el('div', 'hud-objective');
    root.append(top, this.objectiveLine, this.hints.root, this.log.root, this.banner, bottom, this.devMenu.panel, this.formationMenu.panel);
    const loop = () => {
      this.update();
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.formationMenu.destroy();
    this.hints.destroy();
    this.root.replaceChildren();
  }

  private update(): void {
    const c = this.controller;
    setText(this.pauseBtn, c.paused ? t.hud.resume : t.hud.pause);
    this.pauseBtn.classList.toggle('active', c.paused);
    setText(this.speedBtn, t.hud.speed(c.speed));
    const none = this.selection.selected.size === 0;
    this.holdBtn.disabled = none;
    const mode = shared(this.scope().map((u) => effectiveFireMode(c, u)));
    this.fireBtn.set(mode ? t.fireMode[mode] : t.fireMode.mixed, mode ?? 'mixed', none);
    const gait = shared(this.scope().map((u) => effectiveGait(c, u)));
    this.gaitBtn.set(gait ? t.gait[gait] : t.gait.mixed, gait ?? 'mixed', none);
    this.formationMenu.update();
    const kits = c.world.medkits;
    this.healBtn.set(kits === null ? t.run.mission.unlimited : String(kits), 'heal', !healPair(c, this.selection));
    this.banner.classList.toggle('hidden', !c.paused);
    const reason = c.autoPauseReason;
    setText(this.bannerReason, reason ? t.autoPause.banner(eventText(c.world, reason)) : '');
    this.bannerReason.classList.toggle('hidden', !reason);
    this.showBtn.classList.toggle('hidden', !reason || !eventFocus(c.world, reason));
    this.log.update(c.world);
    const n = c.pendingCommands.length;
    setText(this.bannerQueued, n > 0 ? `${t.hud.queuedOrders(n)} · ${t.hud.ordersOnResume}` : t.hud.ordersOnResume);
    setText(this.objectiveLine, objectiveText(c.world));
    this.squad.update();
    this.devMenu.update();
    this.watchEvents();
    if (c.world.outcome && !this.endShown) {
      this.endShown = true;
      this.root.append(createEndScreen(c.world, this.actions));
    }
  }

  /** First-time hints and the casualty vibration, from this frame's state and new events. */
  private watchEvents(): void {
    const w = this.controller.world;
    const fresh = w.events.filter((e) => e.seq > this.lastEventSeq);
    if (fresh.length) this.lastEventSeq = fresh[fresh.length - 1].seq;
    if (fresh.some((e) => e.type === 'SoldierDown')) vibrateCasualty();
    if (w.outcome) return;
    const id = nextHint(
      {
        missionSeconds: w.tick / SIM_CONFIG.ticksPerSecond,
        hasSelection: this.selection.selected.size > 0,
        paused: this.controller.paused,
        contact: fresh.some((e) => e.type === 'Contact'),
        squadAmmoShare: w.report.history.at(-1)?.squadAmmo ?? 1,
        hitWhileFree: fresh.some((e) => e.type === 'SoldierHit' && w.units.find((u) => u.id === e.unitId)?.fireMode === 'free'),
      },
      this.hints.seen,
    );
    if (id) this.hints.show(id);
  }

  /** Center the camera on whatever caused the auto-pause. */
  private showReason(): void {
    const reason = this.controller.autoPauseReason;
    const pos = reason ? eventFocus(this.controller.world, reason) : null;
    if (pos) this.view.centerOn = { ...pos };
  }

  /** Selected living soldiers; with nothing selected, the whole squad (buttons show squad state). */
  private scope() {
    const units = this.controller.world.units;
    const sel = this.selection.selected;
    return sel.size > 0 ? units.filter((u) => sel.has(u.id)) : units;
  }
}

/** The single value all entries share, or null if mixed / empty. */
function shared<T>(values: readonly T[]): T | null {
  const set = new Set(values);
  return set.size === 1 ? values[0] : null;
}
