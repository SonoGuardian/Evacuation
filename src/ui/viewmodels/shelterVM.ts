import { BASE } from '../../data/base';
import { MODULES, MODULE_EFFECTS, MODULE_IDS, type ModuleId } from '../../data/modules';
import { RECIPES } from '../../data/recipes';
import { RESOURCES, RESOURCE_IDS, type ResourceId, type Resources } from '../../data/resources';
import { t } from '../../i18n/en';
import { canAfford, craftAllowance, nextLevelCost, nextSlotCost, recipeCost } from '../../sim/base/actions';
import { moduleLevel, stockCaps } from '../../sim/base/effects';
import type { BaseState } from '../../sim/base/types';
import type { IconName } from '../theme/icons';

/** Shelter hub view-models (TASK 13g). Pure: base in, display data out. */

export interface StockItem {
  id: ResourceId;
  icon: IconName;
  label: string;
  amount: number;
  cap: number;
  /** At or above 80% of the cap. */
  nearCap: boolean;
  /** Pinned in Storage (TASK 15d): listed first and marked. */
  pinned: boolean;
}

export function stockStrip(base: BaseState, pinned: readonly string[] = []): StockItem[] {
  const caps = stockCaps(base);
  const items = RESOURCES.map((r) => {
    const amount = Math.max(0, Math.floor(base.stock[r.id] ?? 0));
    const cap = caps[r.id];
    return { id: r.id, icon: r.icon as IconName, label: t.resources[r.labelKey].short, amount, cap, nearCap: cap > 0 && amount >= cap * 0.8, pinned: pinned.includes(r.id) };
  });
  return [...items.filter((x) => x.pinned), ...items.filter((x) => !x.pinned)];
}

/** Toggle a pin; order of the other pins is kept. */
export function togglePin(pinned: readonly string[], id: string): string[] {
  return pinned.includes(id) ? pinned.filter((x) => x !== id) : [...pinned, id];
}

export interface CostChip {
  id: ResourceId;
  amount: number;
  ok: boolean;
  text: string;
}

export function costChips(stock: Resources, cost: Readonly<Partial<Resources>>, times = 1): CostChip[] {
  return RESOURCE_IDS.filter((id) => (cost[id] ?? 0) > 0).map((id) => {
    const amount = (cost[id] ?? 0) * times;
    const ok = stock[id] >= amount;
    return { id, amount, ok, text: t.base.cost.label(`${amount} ${t.resources[id].short}`, ok) };
  });
}

export type SlotCard =
  | { kind: 'module'; id: ModuleId; name: string; level: number; maxLevel: number; effect: string; core: boolean; slot: number | 'core'; upgrade: { cost: CostChip[]; affordable: boolean } | null }
  | { kind: 'empty'; slot: number }
  | { kind: 'locked'; slot: number; ep: number | null; canExpand: boolean };

function moduleCard(base: BaseState, id: ModuleId): SlotCard {
  const m = base.modules.find((x) => x.id === id)!;
  const cost = nextLevelCost(base, id);
  const names = t.base.modules[id];
  return {
    kind: 'module',
    id,
    name: names.name,
    level: m.level,
    maxLevel: MODULES[id].maxLevel,
    effect: names.levels[Math.max(0, m.level - 1)] ?? '',
    core: MODULES[id].core,
    slot: m.slot,
    upgrade: cost ? { cost: costChips(base.stock, cost), affordable: canAfford(base.stock, cost) } : null,
  };
}

/** Core modules first, then slots 1..7: built, empty, or locked (only the next one can be expanded). */
export function slotCards(base: BaseState): SlotCard[] {
  const out: SlotCard[] = MODULE_IDS.filter((id) => MODULES[id].core && base.modules.some((m) => m.id === id)).map((id) => moduleCard(base, id));
  for (let slot = 1; slot <= BASE.maxSlots; slot++) {
    if (slot > base.slots) {
      const ep = slot === base.slots + 1 ? nextSlotCost(base) : null;
      out.push({ kind: 'locked', slot, ep, canExpand: ep !== null && base.expansionPoints >= ep });
      continue;
    }
    const m = base.modules.find((x) => x.slot === slot);
    out.push(m ? moduleCard(base, m.id) : { kind: 'empty', slot });
  }
  return out;
}

export interface BuildOption {
  id: ModuleId;
  name: string;
  effect: string;
  cost: CostChip[];
  affordable: boolean;
}

export function buildOptions(base: BaseState): BuildOption[] {
  return MODULE_IDS.filter((id) => !MODULES[id].core && !base.modules.some((m) => m.id === id)).map((id) => {
    const cost = MODULES[id].cost[0];
    return { id, name: t.base.modules[id].name, effect: t.base.modules[id].levels[0], cost: costChips(base.stock, cost), affordable: canAfford(base.stock, cost) };
  });
}

/** Module detail: current and next effect, upgrade cost, demolish refund. */
export function moduleDetail(base: BaseState, id: ModuleId): { name: string; now: string; next: string | null; cost: CostChip[] | null; affordable: boolean; refund: Partial<Resources> | null } {
  const m = base.modules.find((x) => x.id === id);
  const names = t.base.modules[id];
  const level = m?.level ?? 0;
  const cost = nextLevelCost(base, id);
  const refund = m && !MODULES[id].core ? { scrap: Math.floor((m.spent?.scrap ?? 0) / 2), parts: Math.floor((m.spent?.parts ?? 0) / 2) } : null;
  return {
    name: names.name,
    now: level > 0 ? names.levels[level - 1] : t.base.module.notBuilt,
    next: level < MODULES[id].maxLevel ? names.levels[level] : null,
    cost: cost ? costChips(base.stock, cost) : null,
    affordable: !!cost && canAfford(base.stock, cost),
    refund,
  };
}

export interface RecipeRow {
  id: string;
  name: string;
  cost: CostChip[];
  /** Why it can't be crafted now, or null. */
  block: 'locked' | 'capped' | 'short' | 'full' | null;
  left: number | null;
}

export function recipeRows(base: BaseState, names: (id: string) => string): RecipeRow[] {
  const caps = stockCaps(base);
  return RECIPES.map((r) => {
    const cost = recipeCost(base, r.id);
    const allowance = craftAllowance(base, r.id);
    const full = Object.entries(r.makes.resources ?? {}).some(([id, n]) => base.stock[id as ResourceId] + (n ?? 0) > caps[id as ResourceId]);
    const open = r.limit === 'medkit' ? MODULE_EFFECTS.infirmaryMedkitsPerRun[moduleLevel(base, 'infirmary')] > 0 : MODULE_EFFECTS.workshopTier[moduleLevel(base, 'workshop')] >= r.tier;
    let block: RecipeRow['block'] = null;
    if (!open) block = 'locked';
    else if (allowance <= 0) block = 'capped';
    else if (!canAfford(base.stock, cost)) block = 'short';
    else if (full) block = 'full';
    return { id: r.id, name: names(r.id), cost: costChips(base.stock, cost), block, left: Number.isFinite(allowance) ? Math.max(0, allowance) : null };
  });
}
