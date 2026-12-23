import type { RoleId } from './roles';

/** Expedition provisioning (TASK 13e). */
export const PROVISION = {
  /** Auto-fill: spare magazines per role (bounded by the weapon's spare cap, stock and capacity). */
  autoFillMags: { assault: 4, marksman: 5, medic: 3 } as Record<RoleId, number>,
  autoFillMedkits: 2,
  /** Rations paid at the start of an expedition, per soldier. */
  rationsPerSoldier: 1,
  /** A soldier the squad could not feed starts at this share of max HP ("Weak"). */
  weakHpPct: 0.7,
  /**
   * Emergency issue: when the stock can't cover a soldier's loaded magazine, the shelter scrapes
   * one together for free, so an empty armory never locks the player out of expeditions.
   * Spare magazines always come from the stock.
   */
  freeLoadedMagWhenShort: true,
} as const;
