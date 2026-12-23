import { playDeparture, playReturn } from './ui/base/shelterMoments';
import { SHELTER_SCENE_KEY, ShelterScene } from './render/shelter/ShelterScene';
import type { ShelterSceneControl } from './ui/base/shelterScreen';
import Phaser from 'phaser';
import { t } from './i18n/en';
import { type MissionConfig, findMission } from './data/missions';
import { SIM_CONFIG } from './data/sim';
import { STARTING_SQUAD } from './data/soldiers';
import { applyCallsigns } from './sim/run/rename';
import { loadSquadPrefs } from './ui/squadPrefs';
import { applySquadTheme } from './ui/squadTheme';
import { squadIdentity } from './sim/run/squadIdentity';
import { DevState } from './input/devState';
import { ViewRequests } from './input/viewRequests';
import { loadAutoPause } from './ui/settings';
import { Selection } from './input/selection';
import { GameScene, type GameSceneDeps } from './render/GameScene';
import { RENDER_DPR } from './render/dpr';
import { PALETTE } from './render/palette';
import { SimController } from './sim/controller';
import { createWorld } from './sim/world';
import { Hud } from './ui/hud';
import { createMainMenu } from './ui/mainMenu';
import { showShelter } from './ui/base/shelterHub';
import { showProvision } from './ui/base/provisionScreen';
import { RunFlow, type RunFlowHost } from './ui/run/runFlow';
import { type RunStore, loadRun } from './ui/run/runStore';
import type { RunMission } from './sim/run/missionSetup';
import { extractMissionResult } from './sim/run/result';
import type { RunState } from './sim/run/types';
import { randomSeed, urlSeed } from './ui/seed';

const SCENE_KEY = 'game';

function cssW(): number {
  return document.getElementById('game')?.clientWidth || window.innerWidth;
}

function cssH(): number {
  return document.getElementById('game')?.clientHeight || window.innerHeight;
}

/** Owns the screens: main menu -> mission (scene + HUD) -> end screen -> restart or menu. */
export class App {
  private readonly game: Phaser.Game;
  private hud: Hud | null = null;

  constructor(
    private readonly hudRoot: HTMLElement,
    private readonly menuRoot: HTMLElement,
  ) {
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game',
      backgroundColor: PALETTE.background,
      // Canvas at RENDER_DPR x the CSS size, shown at CSS size (zoom 1/dpr): crisp on phones (TASK 9b).
      scale: { mode: Phaser.Scale.NONE, width: cssW() * RENDER_DPR, height: cssH() * RENDER_DPR, zoom: 1 / RENDER_DPR },
      render: { antialias: true, roundPixels: false },
      input: { activePointers: 3 },
    });
    this.game.scene.add(SCENE_KEY, GameScene, false);
    this.game.scene.add(SHELTER_SCENE_KEY, ShelterScene, false);
    window.addEventListener('resize', () => this.game.scale.resize(cssW() * RENDER_DPR, cssH() * RENDER_DPR));
  }

  /**
   * ?mission=district skips the menu; ?seed=... fixes the map; ?run=<seed> starts a run.
   * A saved run in progress is resumed on load (so a page reload continues the run).
   */
  boot(): void {
    const params = new URLSearchParams(window.location.search);
    const runSeed = params.get('run');
    const mission = findMission(params.get('mission') ?? '');
    const saved = loadRun().run;
    if (runSeed !== null) {
      dropRunParam();
      const seed = runSeed.trim();
      if (saved && (seed === '' || saved.seed === seed)) new RunFlow(this.runHost(), saved).show();
      else RunFlow.start(this.runHost(), seed || String(randomSeed())).show();
    } else if (mission) this.start(mission, urlSeed(params) ?? randomSeed());
    else if (saved) new RunFlow(this.runHost(), saved).show();
    else this.showMenu();
  }

  showMenu(): void {
    this.stopMission();
    const saved = loadRun();
    const host = this.runHost();
    this.menuRoot.replaceChildren(
      createMainMenu(urlSeed() ?? randomSeed(), {
        single: (m, seed) => this.start(m, seed),
        shelter: () => this.showShelter(),
        continueRun: saved.run ? () => new RunFlow(host, saved.run as RunState).show() : null,
        savedRun: saved.run,
        discarded: !saved.run && saved.discarded,
      }),
    );
  }

  start(mission: MissionConfig, seed: number, run?: { m: RunMission; store: RunStore; back: () => void }): void {
    this.stopMission();
    this.menuRoot.replaceChildren();
    const setup = run ? { roster: run.m.roster, medkits: run.m.medkits, shelter: run.m.shelter, packKg: run.m.packKg, watchpost: run.m.watchpost } : {};
    applySquadTheme(run ? squadIdentity(run.store.run).colorId : loadSquadPrefs().squad.colorId);
    const controller = new SimController(createWorld(seed, mission, applyCallsigns(STARTING_SQUAD, loadSquadPrefs().callsigns), setup), SIM_CONFIG);
    const selection = new Selection();
    const dev = new DevState();
    const view = new ViewRequests();
    controller.autoPause = loadAutoPause();
    // Briefing defaults (TASK 15b): applied as ordinary commands on the first tick.
    const ids = controller.world.units.map((u) => u.id);
    if (run?.m.setup) {
      controller.issue({ type: 'SetFormation', unitIds: ids, formation: run.m.setup.formation });
      controller.issue({ type: 'SetGait', unitIds: ids, gait: run.m.setup.gait });
    }
    const deps: GameSceneDeps = { controller, selection, dev, view };
    this.game.scene.start(SCENE_KEY, deps);
    this.hud = new Hud(this.hudRoot, controller, selection, dev, view, {
      missionName: t.missions[mission.id].name,
      restart: () => this.start(mission, seed, run),
      menu: () => this.showMenu(),
      run: run?.store.run,
      continueRun: run
        ? () => {
            run.store.dispatch({ type: 'CompleteMission', result: extractMissionResult(controller.world) });
            // The mission end screen already showed the supplies: skip the short result screen.
            if (run.store.run.phase === 'result') run.store.dispatch({ type: 'Continue' });
            this.stopMission();
            run.back();
          }
        : undefined,
    });
  }

  private runHost(): RunFlowHost {
    return {
      root: this.menuRoot,
      playMission: (m, store, back) => this.start(m.mission, m.seed, { m, store, back }),
      showMenu: () => this.showMenu(),
      newRunSeed: () => String(randomSeed()),
      showShelter: () => this.showShelter(),
      playReturn: (run, done) => playReturn(this.shelterScene(), this.menuRoot, run, done),
    };
  }

  /** The shelter hub (TASK 13g); Prepare expedition leads to provisioning and then the run. */
  showShelter(): void {
    this.stopMission();
    showShelter({
      root: this.menuRoot,
      menu: () => this.showMenu(),
      runActive: loadRun().run !== null,
      scene: this.shelterScene(),
      prepare: () => {
        this.stopShelterScene();
        showProvision({
          root: this.menuRoot,
          cancel: () => this.showShelter(),
          runSeed: () => String(randomSeed()),
          started: (run) => playDeparture(this.shelterScene(), this.menuRoot, run, () => new RunFlow(this.runHost(), run).show()),
        });
      },
    });
  }

  /** Start/stop control of the shelter cross-section scene (TASK 14b). */
  private shelterScene(): ShelterSceneControl {
    return {
      start: (deps) => {
        if (this.game.scene.isActive(SHELTER_SCENE_KEY)) this.game.scene.stop(SHELTER_SCENE_KEY);
        this.game.scene.start(SHELTER_SCENE_KEY, deps);
      },
      stop: () => this.stopShelterScene(),
    };
  }

  private stopShelterScene(): void {
    if (this.game.scene.isActive(SHELTER_SCENE_KEY) || this.game.scene.isPaused(SHELTER_SCENE_KEY)) this.game.scene.stop(SHELTER_SCENE_KEY);
  }

  private stopMission(): void {
    this.stopShelterScene();
    this.hud?.destroy();
    this.hud = null;
    if (this.game.scene.isActive(SCENE_KEY) || this.game.scene.isPaused(SCENE_KEY)) this.game.scene.stop(SCENE_KEY);
  }
}

/** Removes ?run= so a reload resumes the saved run instead of starting a new one. */
function dropRunParam(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('run');
  window.history.replaceState(null, '', url.toString());
}
