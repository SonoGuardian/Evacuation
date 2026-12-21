import type { CameraControl } from '../render/camera';
import type { SimController } from '../sim/controller';
import type { Selection } from './selection';

/** Everything an input scheme needs. Input reads sim state and issues Commands; it never mutates the sim. */
export interface InputContext {
  controller: SimController;
  selection: Selection;
  camera: CameraControl;
}
