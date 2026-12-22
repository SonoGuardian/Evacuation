import type { BarkKind } from '../data/barks';
import type { TilePos, Vec2 } from '../sim/types';

/** A bark copied to the event log (TASK 12c). */
export interface VoiceLine {
  /** Unique, increasing. */
  id: number;
  tick: number;
  text: string;
}

/** UI <-> scene requests that are not Commands (they never touch the sim). */
export class ViewRequests {
  /** Center the camera on this tile-unit point on the next frame, then clear. */
  centerOn: Vec2 | null = null;
  /** Open the character sheet for this unit (U key, long-press on a squad card), then clear. */
  sheetFor: number | null = null;
  /** A short notice for the UI to show (e.g. "Order cancelled"), then clear. */
  notice: string | null = null;
  /** A move order was just given to this tile: the renderer shows a ping there, then clears. */
  ping: TilePos | null = null;
  /** What the player remembers of the map (render fog memory), for the minimap. Set by the scene. */
  memory: { seen: Uint8Array; doors: readonly number[]; version: number } | null = null;
  /** The camera's view in tile units, updated by the scene every frame (minimap frame). */
  cameraTiles = { x: 0, y: 0, w: 0, h: 0 };
  /** Screen pixels covered by the HUD at the top and bottom (edge arrows stay inside the rest). */
  insets = { top: 0, bottom: 0 };
  /** Zombies the squad sees now (set by the scene; inspect card). */
  visibleZombies: ReadonlySet<number> = new Set();
  /** Inspect card request (hover / long-press / I key): tile and CSS-pixel anchor; null = hidden. */
  inspect: { tile: TilePos; cssX: number; cssY: number } | null = null;
  /** Important barks for the event log, newest last (the scene appends, capped). */
  voices: VoiceLine[] = [];
  /** Dev "Trigger bark": the scene makes the first selected soldier say this kind, then clears. */
  devBark: BarkKind | null = null;
  /** Dev "Spam events": the scene feeds this many random bark events at once, then clears. */
  devSpam = 0;
}
