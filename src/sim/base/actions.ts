import { EXPANSION, MODULE_EFFECTS, MODULES, type ModuleId } from '../../data/modules';
import { BASE } from '../../data/base';
import { getRecipe } from '../../data/recipes';
import { RESOURCE_IDS, type Resources } from '../../data/resources';
import { addToStock } from './base';
import { moduleLevel, stockCaps } from './effects';
import type { BaseState, ModuleState } from './types';

/**
 * Shelter actions (TASK 13d). Pure: an invalid action (not affordable, wrong slot, over a cap...)
 * returns the same state object unchanged.
 */
export type BaseAction =
  | { type: 'Build'; moduleId: ModuleId; slot: number }
  | { type: 'Upgrade'; moduleId: ModuleId }
  | { type: 'Demolish'; moduleId: ModuleId }
  | { type: 'ExpandSlots' }
  | { type: 'Craft'; recipeId: string; count: number };

export function canAfford(stock: Resources, cost: Readonly<Partial<Resources>>, times = 1): boolean {
  return RESOURCE_IDS.every((id) => stock[id] >= (cost[id] ?? 0) * times);
}

function spend(stock: Resources, cost: Readonly<Partial<Resources>>, times = 1): Resources {
  const out = { ...stock };
  for (const id of RESOURCE_IDS) out[id] -= (cost[id] ?? 0) * times;
  return out;
}

function addSpent(prev: Partial<Resources> | undefined, cost: Readonly<Partial<Resources>>): Partial<Resources> {
  return { scrap: (prev?.scrap ?? 0) + (cost.scrap ?? 0), parts: (prev?.parts ?? 0) + (cost.parts ?? 0) };
}

/** Cost to build (level 0) or upgrade a module to the next level, or null at max / for core L0. */
export function nextLevelCost(base: BaseState, id: ModuleId): Partial<Resources> | null {
  const level = base.modules.find((m) => m.id === id)?.level ?? 0;
  const def = MODULES[id];
  if (level >= def.maxLevel) return null;
  return def.cost[level] ?? null;
}

/** EP cost of the next slot, or null at the maximum. */
export function nextSlotCost(base: BaseState): number | null {
  return base.slots >= BASE.maxSlots ? null : (EXPANSION.slotCost[base.slots + 1] ?? null);
}

/** Recipe cost after the Workshop L3 discount (rounded, at least 1 of each listed resource). */
export function recipeCost(base: BaseState, recipeId: string): Partial<Resources> {
  const r = getRecipe(recipeId);
  if (!r) return {};
  const mul = r.tier > 0 ? MODULE_EFFECTS.workshopCostMul[moduleLevel(base, 'workshop')] : 1;
  const out: Partial<Resources> = {};
  for (const [id, n] of Object.entries(r.cost)) out[id as keyof Resources] = Math.max(1, Math.round((n ?? 0) * mul));
  return out;
}

/** How many more of a recipe may be crafted this run (Infinity when not limited). */
export function craftAllowance(base: BaseState, recipeId: string): number {
  const r = getRecipe(recipeId);
  if (!r) return 0;
  if (r.tier > 0 && MODULE_EFFECTS.workshopTier[moduleLevel(base, 'workshop')] < r.tier) return 0;
  if (r.limit === 'bench') {
    const made = Object.values(r.makes.resources ?? {}).reduce((a, n) => a + (n ?? 0), 0);
    return Math.floor((MODULE_EFFECTS.workshopBenchCap[moduleLevel(base, 'workshop')] - base.runCounters.ammoCrafted) / Math.max(1, made));
  }
  if (r.limit === 'medkit') return MODULE_EFFECTS.infirmaryMedkitsPerRun[moduleLevel(base, 'infirmary')] - base.runCounters.medkitsCrafted;
  return Infinity;
}

export function applyBaseAction(base: BaseState, action: BaseAction): BaseState {
  switch (action.type) {
    case 'Build': {
      const def = MODULES[action.moduleId];
      const slotFree = !base.modules.some((m) => m.slot === action.slot);
      if (def.core || base.modules.some((m) => m.id === action.moduleId)) return base;
      if (!Number.isInteger(action.slot) || action.slot < 1 || action.slot > base.slots || !slotFree) return base;
      const cost = def.cost[0];
      if (!canAfford(base.stock, cost)) return base;
      const mod: ModuleState = { id: action.moduleId, level: 1, slot: action.slot, readyIn: def.buildDelayRuns, spent: addSpent(undefined, cost) };
      return { ...base, stock: spend(base.stock, cost), modules: [...base.modules, mod] };
    }
    case 'Upgrade': {
      const m = base.modules.find((x) => x.id === action.moduleId);
      const cost = nextLevelCost(base, action.moduleId);
      if (!m || !cost || (m.readyIn ?? 0) > 0 || !canAfford(base.stock, cost)) return base;
      const next: ModuleState = { ...m, level: m.level + 1, readyIn: MODULES[m.id].buildDelayRuns, spent: addSpent(m.spent, cost) };
      return { ...base, stock: spend(base.stock, cost), modules: base.modules.map((x) => (x === m ? next : x)) };
    }
    case 'Demolish': {
      const m = base.modules.find((x) => x.id === action.moduleId);
      if (!m || MODULES[m.id].core) return base;
      const refund = { scrap: Math.floor((m.spent?.scrap ?? 0) * EXPANSION.demolishRefund), parts: Math.floor((m.spent?.parts ?? 0) * EXPANSION.demolishRefund) };
      const modules = base.modules.filter((x) => x !== m);
      return { ...base, modules, stock: addToStock({ ...base, modules }, refund).stock };
    }
    case 'ExpandSlots': {
      const cost = nextSlotCost(base);
      if (cost === null || base.expansionPoints < cost) return base;
      return { ...base, slots: base.slots + 1, expansionPoints: base.expansionPoints - cost };
    }
    case 'Craft':
      return craft(base, action.recipeId, action.count);
  }
}

function craft(base: BaseState, recipeId: string, count: number): BaseState {
  const r = getRecipe(recipeId);
  if (!r || !Number.isInteger(count) || count < 1 || craftAllowance(base, recipeId) < count) return base;
  const cost = recipeCost(base, recipeId);
  if (!canAfford(base.stock, cost, count)) return base;
  let stock = spend(base.stock, cost, count);
  const caps = stockCaps(base);
  for (const [id, n] of Object.entries(r.makes.resources ?? {})) {
    const key = id as keyof Resources;
    if (stock[key] + (n ?? 0) * count > caps[key]) return base; // would overflow: refuse rather than waste
    stock = { ...stock, [key]: stock[key] + (n ?? 0) * count };
  }
  const made = Object.values(r.makes.resources ?? {}).reduce((a, n) => a + (n ?? 0), 0) * count;
  const runCounters = {
    ammoCrafted: base.runCounters.ammoCrafted + (r.limit === 'bench' ? made : 0),
    medkitsCrafted: base.runCounters.medkitsCrafted + (r.limit === 'medkit' ? made : 0),
  };
  const armory = r.makes.item ? [...base.armory, ...Array<typeof r.makes.item>(count).fill(r.makes.item)] : base.armory;
  return { ...base, stock, armory, runCounters };
}

/** At expedition start: per-run counters reset and delayed builds move one run closer. */
export function startOfRun(base: BaseState): BaseState {
  return {
    ...base,
    runCounters: { ammoCrafted: 0, medkitsCrafted: 0 },
    modules: base.modules.map((m) => ((m.readyIn ?? 0) > 0 ? { ...m, readyIn: (m.readyIn ?? 0) - 1 } : m)),
  };
}
