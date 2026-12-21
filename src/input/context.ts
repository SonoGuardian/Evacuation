import type { ViewRequests } from './viewRequests';
import type { CameraControl } from '../render/camera';
import type { VisibilityCache } from '../render/visibilityCache';
import type { SimController } from '../sim/controller';
import type { DevState } from './devState';
import type { Selection } from './selection';

/** Everything an input scheme needs. Input reads sim state and issues Commands; it never mutates the sim. */
export interface InputContext {
  controller: SimController;
  selection: Selection;
  camera: CameraControl;
  dev: DevState;
  /** What the player can see; hidden zombies can't be clicked. */
  visibility: VisibilityCache;
  /** Requests to the UI (notices). */
  view: ViewRequests;
}
