import type { Resources } from './resources';

/**
 * The shelter (TASK 13): persistent base between runs. Start values and limits; module and recipe
 * data live in src/data/modules.ts and src/data/recipes.ts.
 */
export const BASE = {
  saveKey: 'evacuation.base.v1',
  /** 2 = TASK 15e loadout presets (v1 saves migrate with none). */
  version: 2 as const,
  presetIds: ['A', 'B', 'C'] as const,
  presetNameMax: 16,
  startSlots: 3,
  maxSlots: 7,
  /** Starting stock (13b). Missing resources start at 0. */
  startStock: {
    scrap: 3,
    parts: 2,
    rations: 12,
    intel: 2,
    'ammo.rifle': 12,
    'ammo.dmr': 8,
    'ammo.pdw': 6,
    medkit: 3,
  } as Partial<Resources>,
  /** Runs kept in the base's own records list (Records screen). */
  recordsKept: 10,
};
