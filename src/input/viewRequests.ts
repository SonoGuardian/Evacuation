import type { Vec2 } from '../sim/types';

/** UI -> scene requests that are not Commands (they never touch the sim). */
export class ViewRequests {
  /** Center the camera on this tile-unit point on the next frame, then clear. */
  centerOn: Vec2 | null = null;
}
