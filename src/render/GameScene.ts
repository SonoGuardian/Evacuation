import Phaser from 'phaser';
import type { InputContext } from '../input/context';
import { InputRouter } from '../input/inputRouter';
import { effectiveFormation } from '../sim/pending';
import type { DevState } from '../input/devState';
import type { ViewRequests } from '../input/viewRequests';
import { SIM_CONFIG } from '../data/sim';
import type { Selection } from '../input/selection';
import type { SimController } from '../sim/controller';
import { tileCenter } from '../sim/types';
import { isAlive } from '../sim/unit';
import { CameraControl } from './camera';
import { tileToWorld } from './coords';
import { EffectsView } from './effectsView';
import { FogView } from './fogView';
import { GhostTracker } from './ghosts';
import { GhostView } from './ghostView';
import { GuideView } from './guideView';
import { HUD } from '../data/hud';
import { lastHitTicks } from '../sim/events';
import { createMapLayer, type MapLayer } from './mapLayer';
import { MarkerView } from './markerView';
import { ObjectiveView } from './objectiveView';
import { DoorView } from './doorView';
import { LodView } from './lodView';
import { UnitBodyView } from './units/unitBodyView';
import { createUnitArt } from './units/unitArtFactory';
import { createLooks } from './units/looks';
import { RoofView } from './roofView';
import { ContainerView } from './containerView';
import { RENDER_CONFIG } from './config';
import { FogMemory } from './fogMemory';
import { CONTAINERS } from '../data/containers';
import { FOG } from '../data/visuals';
import { UnitView } from './unitView';
import { DISPLAY_PREFS } from './displayPrefs';
import { BarkLayer } from './barkLayer';
import { VisibilityCache } from './visibilityCache';
import { ZombieView } from './zombieView';

export interface GameSceneDeps {
  controller: SimController;
  selection: Selection;
  dev: DevState;
  view: ViewRequests;
}

/** Top-down view of the sim. Advances the sim loop each frame, then draws its state. */
export class GameScene extends Phaser.Scene {
  private deps!: GameSceneDeps;
  private units!: UnitView;
  private zombies!: ZombieView;
  private effects!: EffectsView;
  private fog!: FogView;
  private objective!: ObjectiveView;
  private visibility = new VisibilityCache();
  private ghosts = new GhostTracker();
  private ghostView!: GhostView;
  private markers!: MarkerView;
  private guide!: GuideView;
  private roofs!: RoofView;
  private doors!: DoorView;
  private lod!: LodView;
  private bodies!: UnitBodyView;
  private containers!: ContainerView;
  private readonly memory = new FogMemory();
  private router!: InputRouter;
  private camera!: CameraControl;
  private mapLayer!: MapLayer;
  private barks!: BarkLayer;

  constructor() {
    super('game');
  }

  init(deps: GameSceneDeps): void {
    this.deps = deps;
  }

  create(): void {
    const { controller, selection, dev } = this.deps;
    this.cameras.main.setBackgroundColor(FOG.outside);
    // The scene instance is reused between missions: reset per-mission state here, not in fields.
    this.visibility = new VisibilityCache();
    this.ghosts = new GhostTracker();
    this.mapLayer = createMapLayer(this, controller.world);
    this.fog = new FogView(this, controller.world.map);
    this.doors = new DoorView(this, controller.world.map, this.mapLayer.lib);
    this.roofs = new RoofView(this, controller.world.map, this.mapLayer.lib, controller.world.seed);
    this.containers = new ContainerView(this, controller.world.map, this.mapLayer.lib);
    this.markers = new MarkerView(this);
    this.ghostView = new GhostView(this);
    this.zombies = new ZombieView(this, this.mapLayer.lib);
    this.units = new UnitView(this);
    this.bodies = new UnitBodyView(this, createUnitArt(this, RENDER_CONFIG.tileSize), createLooks(controller.world.seed));
    this.effects = new EffectsView(this, this.mapLayer.lib);
    this.objective = new ObjectiveView(this);
    this.guide = new GuideView(this);
    this.lod = new LodView(this, this.mapLayer.lib);
    this.barks = new BarkLayer(this, SIM_CONFIG.ticksPerSecond);
    this.deps.view.voices = [];
    this.camera = new CameraControl(this.cameras.main, controller.world.map);
    this.camera.fit(tileToWorld(tileCenter(controller.world.map.spawn)));
    const onResize = () => this.camera.clamp();
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, onResize));

    const ctx: InputContext = { controller, selection, dev, camera: this.camera, visibility: this.visibility, view: this.deps.view };
    this.router = new InputRouter(this, ctx);
  }

  override update(_time: number, delta: number): void {
    const { controller, selection, dev, view } = this.deps;
    controller.advance(delta);
    this.mapLayer.grading.update();
    if (view.centerOn) {
      this.camera.centerOn(tileToWorld(view.centerOn));
      view.centerOn = null;
    }
    this.router.update(delta);
    const world = controller.world;
    selection.retain((id) => world.units.some((u) => u.id === id && isAlive(u)));
    this.visibility.update(world, dev.revealMap);
    const seen = this.visibility.zombies;
    this.memory.update(world, this.visibility.tiles);
    view.memory = this.memory;
    view.visibleZombies = seen;
    const r = this.camera.visibleRect();
    const T = RENDER_CONFIG.tileSize;
    view.cameraTiles = { x: r.x / T, y: r.y / T, w: r.w / T, h: r.h / T };
    this.fog.draw(world.map, this.visibility.tiles, this.memory.seen, this.memory.version);
    this.doors.update(this.memory.doors);
    this.effects.doorDust(world, this.doors.opened);
    this.roofs.update(dev.revealMap ? allBuildings(world.map.buildingCount) : world.visitedBuildings);
    this.containers.draw(world.containers, world.units, (c) => CONTAINERS[c.kind].searchSeconds);
    this.ghosts.update(world, seen, this.visibility.tiles, SIM_CONFIG.ticksPerSecond);
    this.ghostView.draw(world, dev.revealMap ? new Map() : this.ghosts.ghosts, this.camera.zoom);
    const hover = selection.hover;
    const preview = hover ? { tile: hover, formation: effectiveFormation(controller) } : null;
    this.markers.draw(world, controller.pendingCommands, selection.selected, selection.box, seen, preview, this.camera.zoom);
    this.bodies.draw(world, seen, r, SIM_CONFIG.ticksPerSecond);
    this.zombies.draw(world.zombies, seen, this.camera.zoom);
    const flash = HUD.hitFlashSeconds * SIM_CONFIG.ticksPerSecond;
    const hurt = new Set([...lastHitTicks(world.events)].filter(([, tick]) => world.tick - tick <= flash).map(([id]) => id));
    this.units.draw(world.units, selection.selected, hurt, this.camera.zoom);
    this.effects.draw(world, seen);
    this.objective.draw(world.objective, this.camera.zoom);
    this.lod.draw(world, this.memory.seen, this.roofs.visible, this.camera.zoom, delta);
    this.barks.update(world, selection, view, this.camera.zoom, DISPLAY_PREFS.squadColor);
    this.guide.draw(world, this.camera, view, seen, dev.revealMap ? new Map() : this.ghosts.ghosts);
  }
}

function allBuildings(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}
