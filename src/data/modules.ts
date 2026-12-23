import type { Resources } from './resources';

/**
 * Shelter modules (TASK 13d). Two core modules (no slot, cannot be demolished) and five optional ones
 * that fill slots. `cost[i]` builds level i+1 (core modules start at L1, so their cost[0] is unused).
 * Effects are numbers per level, read by the pure functions in src/sim/base/effects.ts.
 * Names and effect lines are i18n (`t.base.modules`).
 */
export type ModuleId = 'commandPost' | 'storage' | 'workshop' | 'barracks' | 'infirmary' | 'pantry' | 'watchpost';

export interface ModuleDef {
  id: ModuleId;
  core: boolean;
  icon: string;
  maxLevel: number;
  cost: readonly Partial<Resources>[];
  /** Runs until a build or upgrade is ready (0 = instant). Supported, kept at 0. */
  buildDelayRuns: number;
}

export const MODULES: Record<ModuleId, ModuleDef> = {
  commandPost: { id: 'commandPost', core: true, icon: 'intel', maxLevel: 3, cost: [{}, { scrap: 6, parts: 3, intel: 2 }, { scrap: 10, parts: 6, intel: 5 }], buildDelayRuns: 0 },
  storage: { id: 'storage', core: true, icon: 'cache', maxLevel: 3, cost: [{}, { scrap: 6 }, { scrap: 10, parts: 3 }], buildDelayRuns: 0 },
  workshop: { id: 'workshop', core: false, icon: 'hammer', maxLevel: 3, cost: [{ scrap: 6, parts: 2 }, { scrap: 8, parts: 4 }, { scrap: 12, parts: 8 }], buildDelayRuns: 0 },
  barracks: { id: 'barracks', core: false, icon: 'soldier', maxLevel: 3, cost: [{ scrap: 8, rations: 2 }, { scrap: 8, rations: 4 }, { scrap: 12, parts: 4, rations: 8 }], buildDelayRuns: 0 },
  infirmary: { id: 'infirmary', core: false, icon: 'medkit', maxLevel: 3, cost: [{ scrap: 6, parts: 2 }, { scrap: 8, parts: 3 }, { scrap: 12, parts: 5 }], buildDelayRuns: 0 },
  pantry: { id: 'pantry', core: false, icon: 'rations', maxLevel: 3, cost: [{ scrap: 5, parts: 1 }, { scrap: 7, parts: 2 }, { scrap: 10, parts: 3 }], buildDelayRuns: 0 },
  watchpost: { id: 'watchpost', core: false, icon: 'target', maxLevel: 3, cost: [{ scrap: 6, parts: 3 }, { scrap: 8, parts: 4 }, { scrap: 10, parts: 5 }], buildDelayRuns: 0 },
};

export const MODULE_IDS = Object.keys(MODULES) as ModuleId[];
export const CORE_MODULES: readonly ModuleId[] = MODULE_IDS.filter((id) => MODULES[id].core);
export const OPTIONAL_MODULES: readonly ModuleId[] = MODULE_IDS.filter((id) => !MODULES[id].core);

/** Effects by level (index 0 = not built). */
export const MODULE_EFFECTS = {
  storageCapMul: [1, 1, 1.5, 2],
  workshopTier: [0, 1, 2, 2],
  workshopBenchCap: [0, 2, 4, 6],
  workshopCostMul: [1, 1, 1, 0.8],
  barracksSquadSize: [4, 4, 5, 5],
  barracksCandidates: [0, 6, 8, 8],
  barracksStartRank: [0, 0, 0, 1],
  infirmaryCampHealBonus: [0, 0.1, 0.2, 0.3],
  infirmaryMedkitsPerRun: [0, 0, 1, 3],
  pantryRationsPerWin: [0, 2, 4, 6],
  watchpostDelaySec: [0, 20, 40, 60],
  watchpostFirstGroupSmaller: [0, 0, 0, 1],
  commandPostReroll: [0, 0, 1, 1],
  commandPostExtraOption: [0, 0, 0, 1],
} as const;

/** Expansion Points (13d): +1 per won run; slot n costs SLOT_EP_COST[n]. */
export const EXPANSION = {
  epPerWin: 1,
  slotCost: { 4: 1, 5: 1, 6: 2, 7: 2 } as Record<number, number>,
  /** Demolish refunds this share of scrap and parts spent (rounded down). */
  demolishRefund: 0.5,
};

/** Hooks for more EP sources later (depth milestones...). Empty for now. */
export const expansionRewards: readonly { id: string; ep: number }[] = [];
