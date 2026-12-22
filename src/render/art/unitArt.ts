import type { Directions } from '../../data/art/unitPack';
import type { ClipName } from '../../data/units/anim';
import type { UnitKind } from '../../data/units/unitKinds';
import type { ClipSpec } from '../units/animator';
import type { AnimPick } from '../units/animator';
import type { UnitAppearance } from '../units/appearance';

/** The texture (and frame) to show for one unit this frame. */
export interface UnitFrame {
  key: string;
  frame?: number;
  /** World px per texture px. */
  scale: number;
  /** True when the procedural body drew it (the procedural motion layer then adds sway/recoil). */
  procedural: boolean;
}

/**
 * Soldier and zombie bodies (asset policy 8, TASK 9h/10c). A UnitArt turns appearance + animation pick
 * into a texture. Markers, rings, badges and labels stay in the views and never come from a pack.
 */
export interface UnitArt {
  readonly id: string;
  directions(kind: UnitKind): Directions;
  clips(kind: UnitKind): Partial<Record<ClipName, ClipSpec>>;
  frame(app: UnitAppearance, pick: AnimPick): UnitFrame;
}
