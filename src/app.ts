import Phaser from 'phaser';
import { type MissionConfig, findMission } from './data/missions';
import { SIM_CONFIG } from './data/sim';
import { STARTING_SQUAD } from './data/soldiers';
import { DevState } from './input/devState';
import { ViewRequests } from './input/viewRequests';
import { loadAutoPause } from './ui/settings';
import { Selection } from './input/selection';
import { GameScene, type GameSceneDeps } from './render/GameScene';
import { PALETTE } from './render/palette';
import { SimController } from './sim/controller';
import { createWorld } from './sim/world';
import { Hud } from './ui/hud';
import { createMainMenu } from './ui/mainMenu';
import { randomSeed, urlSeed } from './ui/seed';

const SCENE_KEY = 'game';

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
      scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
      render: { antialias: true },
      input: { activePointers: 3 },
    });
    this.game.scene.add(SCENE_KEY, GameScene, false);
  }

  /** ?mission=district skips the menu; ?seed=... fixes the map. */
  boot(): void {
    const params = new URLSearchParams(window.location.search);
    const mission = findMission(params.get('mission') ?? '');
    if (mission) this.start(mission, urlSeed(params) ?? randomSeed());
    else this.showMenu();
  }

  showMenu(): void {
    this.stopMission();
    this.menuRoot.replaceChildren(createMainMenu(urlSeed() ?? randomSeed(), (m, seed) => this.start(m, seed)));
  }

  start(mission: MissionConfig, seed: number): void {
    this.stopMission();
    this.menuRoot.replaceChildren();
    const controller = new SimController(createWorld(seed, mission, STARTING_SQUAD), SIM_CONFIG);
    const selection = new Selection();
    const dev = new DevState();
    const view = new ViewRequests();
    controller.autoPause = loadAutoPause();
    const deps: GameSceneDeps = { controller, selection, dev, view };
    this.game.scene.start(SCENE_KEY, deps);
    this.hud = new Hud(this.hudRoot, controller, selection, dev, view, {
      restart: () => this.start(mission, seed),
      menu: () => this.showMenu(),
    });
  }

  private stopMission(): void {
    this.hud?.destroy();
    this.hud = null;
    if (this.game.scene.isActive(SCENE_KEY) || this.game.scene.isPaused(SCENE_KEY)) this.game.scene.stop(SCENE_KEY);
  }
}
