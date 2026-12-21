/** First-time hints (TASK 7e): shown once each, never in the first seconds of a mission. */
export const HINT_IDS = ['firstSelection', 'firstPause', 'firstContact', 'lowAmmo', 'hitOnFree', 'firstRunMap'] as const;
export type HintId = (typeof HINT_IDS)[number];

export const HINTS = {
  /** No hint during the first seconds of a mission. */
  graceSeconds: 3,
  /** A hint hides itself after this many seconds. */
  showSeconds: 9,
  /** "Ammo is low" when the squad has less than this share of its starting rounds. */
  lowAmmoShare: 0.25,
} as const;
