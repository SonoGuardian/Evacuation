import type { TilePos, Vec2 } from '../sim/types';

/** UI <-> scene requests that are not Commands (they never touch the sim). */
export class ViewRequests {
  /** Center the camera on this tile-unit point on the next frame, then clear. */
  centerOn: Vec2 | null = null;
  /** A short notice for the UI to show (e.g. "Order cancelled"), then clear. */
  notice: string | null = null;
  /** A move order was just given to this tile: the renderer shows a ping there, then clears. */
  ping: TilePos | null = null;
  /** Screen pixels covered by the HUD at the top and bottom (edge arrows stay inside the rest). */
  insets = { top: 0, bottom: 0 };
}
