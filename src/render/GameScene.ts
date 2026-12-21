import Phaser from 'phaser';
import type { InputContext } from '../input/context';
import { InputRouter } from '../input/inputRouter';
import type { Selection } from '../input/selection';
import type { SimController } from '../sim/controller';
import { tileCenter } from '../sim/types';
import { CameraControl } from './camera';
import { tileToWorld } from './coords';
import { drawMap } from './mapView';
import { MarkerView } from './markerView';
import { PALETTE } from './palette';
import { UnitView } from './unitView';

export interface GameSceneDeps {
  controller: SimController;
  selection: Selection;
}

/** Top-down view of the sim. Advances the sim loop each frame, then draws its state. */
export class GameScene extends Phaser.Scene {
  private deps!: GameSceneDeps;
  private units!: UnitView;
  private markers!: MarkerView;
  private router!: InputRouter;
  private camera!: CameraControl;

  constructor() {
    super('game');
  }

  init(deps: GameSceneDeps): void {
    this.deps = deps;
  }

  create(): void {
    const { controller, selection } = this.deps;
    this.cameras.main.setBackgroundColor(PALETTE.background);
    drawMap(this, controller.world.map);
    this.markers = new MarkerView(this);
    this.units = new UnitView(this);
    this.camera = new CameraControl(this.cameras.main, controller.world.map);
    this.camera.fit(tileToWorld(tileCenter(controller.world.map.spawn)));
    this.scale.on(Phaser.Scale.Events.RESIZE, () => this.camera.clamp());

    const ctx: InputContext = { controller, selection, camera: this.camera };
    this.router = new InputRouter(this, ctx);
  }

  override update(_time: number, delta: number): void {
    const { controller, selection } = this.deps;
    controller.advance(delta);
    this.router.update(delta);
    const units = controller.world.units;
    this.markers.draw(units, controller.pendingCommands, selection.selected, selection.box);
    this.units.draw(units, selection.selected);
  }
}
