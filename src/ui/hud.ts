import { openMissionSheet } from './sheets/missionSheet';
import { resourceList } from './resourceText';
import { nextReinforcementIn } from '../sim/pressure';
import { formatTime } from './format/time';
import { DEV_TOOLS } from '../data/dev';
import { SIM_CONFIG } from '../data/sim';
import { t } from '../i18n/en';
import type { DevState } from '../input/devState';
import { healPair, orderCycleFireMode, orderHeal, orderHold, orderToggleGait, nearbyContainer, orderSearchNearby, selectAll } from '../input/orders';
import type { Selection } from '../input/selection';
import type { ViewRequests } from '../input/viewRequests';
import type { SimController } from '../sim/controller';
import { CommandBar } from './commandBar';
import { toast } from './components/toast';
import { DevMenu } from './devMenu';
import { button, el, setText } from './dom';
import { type EndScreenActions, createEndScreen } from './endScreen';
import { EventLog } from './eventLog';
import { eventFocus, eventText } from './eventText';
import { Hints } from './hints';
import { IconButton, TrackerView } from './hudParts';
import { objectiveTracker } from './objectiveText';
import { LoadChipView } from './base/loadChip';
import { loadUiSettings, vibrateCasualty } from './settings';
import { openHelpMenu } from './sheets/helpMenu';
import { openShortcuts } from './sheets/howToSheet';
import { sheetOpen } from './components/sheet';
import { SquadList } from './squadList';
import { Minimap } from './minimap';
import { InspectCard } from './inspectCard';
import { nextHint } from './viewmodels/hintRules';
import { queuedOrderCount } from './viewmodels/hudVM';

/**
 * DOM overlay HUD. Top: pause, speed, objective tracker, help (and Dev when enabled); under it a
 * small PAUSED strip with queued orders, Clear orders and the auto-pause reason. Bottom: squad
 * cards and the contextual command bar. The map in between stays free.
 */
export class Hud {
  private readonly top = el('div', 'hud-top');
  private readonly bottom = el('div', 'hud-bottom');
  private readonly pauseBtn: IconButton;
  private readonly speedBtn: IconButton;
  private readonly tracker = new TrackerView(t.hud.objectiveLabel);
  private readonly paused = el('div', 'hud-paused hidden');
  private readonly queued = el('span', 'hud-paused-queued');
  private readonly clearBtn: HTMLButtonElement;
  private readonly reason = el('span', 'hud-paused-reason');
  private readonly jumpBtn: HTMLButtonElement;
  private readonly log: EventLog;
  private readonly squad: SquadList;
  private readonly commands: CommandBar;
  private readonly devMenu: DevMenu;
  private readonly hints = new Hints();
  private readonly pressure = el('div', 'hud-pressure');
  private readonly minimap: Minimap;
  private readonly inspect = new InspectCard();
  private readonly load: LoadChipView;
  private endShown = false;
  /** "?" opens the keyboard shortcuts (desktop). */
  private readonly onKey = (e: KeyboardEvent) => {
    if (e.key === '?' && !sheetOpen()) openShortcuts();
  };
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
    this.pauseBtn = new IconButton('pause', 'pause', t.hud.pause, () => controller.togglePause());
    this.speedBtn = new IconButton('speed', 'speed', t.hud.speed(controller.speed), () => controller.cycleSpeed());
    const helpBtn = new IconButton('help', 'help', t.hud.help, () => openHelpMenu(controller, actions.menu));
    this.devMenu = new DevMenu(controller, dev, view);
    const devOn = DEV_TOOLS.enabled && loadUiSettings().devTools;
    this.devMenu.toggle.classList.toggle('hidden', !devOn);
    this.load = new LoadChipView(controller, selection);
    this.top.append(this.pauseBtn.root, this.speedBtn.root, this.tracker.root, this.load.root, this.devMenu.toggle, helpBtn.root);

    this.paused.setAttribute('role', 'status');
    this.paused.setAttribute('aria-live', 'polite');
    this.clearBtn = button('hud-paused-btn clear', t.hud.clearOrders, () => {
      const n = controller.clearPending();
      if (n > 0) toast(t.hud.ordersCleared(n));
    });
    this.jumpBtn = button('hud-paused-btn jump', t.hud.jumpTo, () => this.jumpToReason());
    this.paused.append(el('strong', 'hud-paused-chip', t.hud.pausedBanner), this.queued, this.clearBtn, this.reason, this.jumpBtn);

    this.log = new EventLog(view);
    this.squad = new SquadList(controller, selection, view);
    this.commands = new CommandBar(controller, selection, {
      all: () => selectAll(controller, selection),
      hold: () => orderHold(controller, selection),
      fire: () => orderCycleFireMode(controller, selection),
      gait: () => orderToggleGait(controller, selection),
      heal: () => orderHeal(controller, selection),
      canHeal: () => healPair(controller, selection) !== null,
      search: () => orderSearchNearby(controller, selection),
      canSearch: () => nearbyContainer(controller, selection) !== null,
    });
    this.bottom.append(this.squad.root, this.commands.root);
    this.minimap = new Minimap(controller, view);

    const head = el('div', 'hud-head');
    head.append(this.top, this.paused, this.pressure, this.hints.root, this.log.root);
    root.append(head, this.minimap.root, this.bottom, this.devMenu.panel, this.commands.formationPanel, this.inspect.root);
    window.addEventListener('keydown', this.onKey);
    const loop = () => {
      this.update();
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    window.removeEventListener('keydown', this.onKey);
    this.commands.destroy();
    this.hints.destroy();
    this.root.replaceChildren();
  }

  /** "Reinforcements: next in M:SS", only once the first group has arrived (TASK 8g). */
  private updatePressure(): void {
    const p = this.controller.world.pressure;
    const next = p && p.groups > 0 ? nextReinforcementIn(p) : null;
    setText(this.pressure, next === null ? '' : t.reinforcements(formatTime(Math.max(0, next))));
    this.pressure.classList.toggle('hidden', next === null);
  }

  private update(): void {
    const c = this.controller;
    this.pauseBtn.set(c.paused ? 'play' : 'pause', c.paused ? t.hud.resume : t.hud.pause);
    this.pauseBtn.root.classList.toggle('active', c.paused);
    this.speedBtn.set('speed', t.hud.speed(c.speed));
    const tr = objectiveTracker(c.world);
    this.tracker.set(tr.icon, tr.text, tr.progress);
    this.updatePaused();
    this.load.update();
    this.log.update(c.world);
    this.updatePressure();
    this.squad.update();
    this.commands.update();
    this.devMenu.update();
    this.watchEvents();
    if (this.view.sheetFor !== null) {
      if (!sheetOpen()) {
        openMissionSheet(c, this.actions.run, this.view.sheetFor, {
          select: (id) => this.selection.set([id]),
          center: (id) => {
            const u = c.world.units.find((x) => x.id === id);
            if (u) this.view.centerOn = { ...u.pos };
          },
        });
      }
      this.view.sheetFor = null;
    }
    if (this.view.notice) {
      toast(this.view.notice);
      this.view.notice = null;
    }
    this.view.insets.top = this.top.getBoundingClientRect().bottom + (c.paused ? this.paused.offsetHeight : 0);
    this.view.insets.bottom = window.innerHeight - this.bottom.getBoundingClientRect().top;
    this.minimap.root.style.top = `${Math.round(this.top.getBoundingClientRect().bottom + 8)}px`;
    this.minimap.update();
    this.inspect.update(this.controller.world, this.view);
    if (c.world.outcome && !this.endShown) {
      this.endShown = true;
      this.root.append(createEndScreen(c.world, this.actions));
    }
  }

  private updatePaused(): void {
    const c = this.controller;
    this.paused.classList.toggle('hidden', !c.paused);
    if (!c.paused) return;
    const n = queuedOrderCount(c.pendingCommands);
    setText(this.queued, n > 0 ? t.hud.queuedOrders(n) : t.hud.ordersOnResume);
    this.clearBtn.classList.toggle('hidden', c.pendingCommands.length === 0);
    const r = c.autoPauseReason;
    setText(this.reason, r ? t.autoPause.banner(eventText(c.world, r)) : '');
    this.reason.classList.toggle('hidden', !r);
    this.jumpBtn.classList.toggle('hidden', !r || !eventFocus(c.world, r));
  }

  /** First-time hints and the casualty vibration, from this frame's state and new events. */
  private watchEvents(): void {
    const w = this.controller.world;
    const fresh = w.events.filter((e) => e.seq > this.lastEventSeq);
    if (fresh.length) this.lastEventSeq = fresh[fresh.length - 1].seq;
    if (fresh.some((e) => e.type === 'SoldierDown')) vibrateCasualty();
    for (const e of fresh) {
      if (e.type !== 'Looted' || e.containerId === undefined) continue;
      const found = resourceList(w.containers[e.containerId]?.contents ?? {});
      if (found !== t.nothingFound) toast(t.hud.lootToast(found));
    }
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
  private jumpToReason(): void {
    const reason = this.controller.autoPauseReason;
    const pos = reason ? eventFocus(this.controller.world, reason) : null;
    if (pos) this.view.centerOn = { ...pos };
  }
}
