import type { ClipName } from '../units/anim';
import type { UnitKind } from '../units/unitKinds';

/** How a pack orients characters (TASK 10): one overhead pose rotated by facing, or 4/8 frame rows. */
export type Directions = 'rotate' | '4dir' | '8dir';

/** One clip in a sheet: frames run left to right from `start` on `row` (per direction row if 4dir/8dir). */
export interface UnitClipMapping {
  frames: number;
  fps?: number;
  loop?: boolean;
  row?: number;
  start?: number;
  /** A separate sheet for this clip, if the pack splits them. */
  sheet?: string;
}

/** Sprites for one unit kind. Frames are `frameW` x `frameH` cells; `anchor` is the feet/centre point (0..1). */
export interface UnitKindMapping {
  sheet: string;
  frameW: number;
  frameH: number;
  directions: Directions;
  anchor: { x: number; y: number };
  /** Extra scale to fit the 0.9-tile footprint. */
  scale?: number;
  clips: Partial<Record<ClipName, UnitClipMapping>>;
  /** Grey mask sheet with the same layout: R = skin, G = uniform, B = accent regions (recolour by look). */
  recolorMask?: string;
  /** Body variants as consecutive row blocks (packs with several soldier bodies). */
  bodies?: number;
}

/** A character pack mapping (`src/data/art/units-<pack>.ts`). */
export interface UnitPackMapping {
  id: string;
  kinds: Partial<Record<UnitKind, UnitKindMapping>>;
}

/** The active character pack. None yet: every unit uses the procedural fallback (TASK 10). */
export const ACTIVE_UNIT_PACK: UnitPackMapping | null = null;
