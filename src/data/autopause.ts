import type { LogEventType } from './events';

/** Which events pause the game on their own. The player can toggle these in the Help panel. */
export type AutoPauseSettings = Record<LogEventType, boolean>;

export const AUTOPAUSE_DEFAULTS: AutoPauseSettings = {
  /** Off and not offered in settings for now (pausing on every sighting was too much). */
  Contact: false,
  SoldierHit: false,
  SoldierDown: true,
  OutOfAmmo: true,
  ItemPickedUp: false,
  ObjectiveReady: false,
  Healed: false,
  Looted: false,
  IntelFound: false,
  Reinforcements: false,
  TooHeavy: false,
  LoadChanged: false,
  LootDropped: false,
};

/** Events the player can toggle in the Help panel. Contact is left out for now. */
export const AUTOPAUSE_OPTIONS: readonly LogEventType[] = ['SoldierHit', 'SoldierDown', 'OutOfAmmo', 'ItemPickedUp', 'ObjectiveReady'];

export const AUTOPAUSE = {
  /** After a Contact auto-pause, further contacts don't pause again for this long (sim seconds). */
  contactCooldownSeconds: 5,
} as const;
