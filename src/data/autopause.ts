import type { GameEventType } from './events';

/** Which events pause the game on their own. The player can toggle these in the Help panel. */
export type AutoPauseSettings = Record<GameEventType, boolean>;

export const AUTOPAUSE_DEFAULTS: AutoPauseSettings = {
  Contact: true,
  SoldierHit: false,
  SoldierDown: true,
  OutOfAmmo: true,
  ItemPickedUp: false,
  ObjectiveReady: false,
};

export const AUTOPAUSE = {
  /** After a Contact auto-pause, further contacts don't pause again for this long (sim seconds). */
  contactCooldownSeconds: 5,
} as const;
