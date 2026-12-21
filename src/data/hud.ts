/** In-mission HUD thresholds and timings (UI only, never sim rules). Times in seconds. */
export const HUD = {
  /** Card HP bar turns to the "low" state at or below this share of max HP. */
  lowHpShare: 0.35,
  /** With no spare magazines, ammo is "low" at or below this share of a magazine. */
  lowAmmoShare: 0.35,
  /** Spare-magazine pips shown on a card; more spares show as "+N". */
  maxMagPips: 6,
  /** Hit flash on cards and map units lasts this long (sim time). */
  hitFlashSeconds: 0.6,
  /** Event log: lines shown collapsed and when expanded. */
  logLines: 4,
  logExpandedLines: 20,
  /** Edge arrows: known zombies off screen within this many tiles of a living soldier. */
  threatArrowTiles: 14,
  /** At most this many threat arrows at once (nearest first). */
  maxThreatArrows: 4,
  /** Order ping at the target tile lasts this long (real time). */
  pingSeconds: 0.7,
} as const;
