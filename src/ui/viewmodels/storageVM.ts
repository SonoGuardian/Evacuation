import { GRID, type InvCategory, ITEM_DISPLAY, RESOURCE_DISPLAY } from '../../data/itemDisplay';
import { itemKg } from '../../data/load';
import { MODULE_EFFECTS, MODULE_IDS } from '../../data/modules';
import { RECIPES } from '../../data/recipes';
import { RESOURCE_IDS, type ResourceId, getResource } from '../../data/resources';
import { NEAR_CAP_SHARE } from '../../data/shelterLayout';
import { moduleLevel, stockCaps } from '../../sim/base/effects';
import { nextLevelCost, recipeCost } from '../../sim/base/actions';
import type { BaseState } from '../../sim/base/types';
import type { ItemId } from '../../data/items';
import { t } from '../../i18n/en';
import { type CellVM, emptyCell, itemCell, resCell } from '../inventory/cellView';

/** Storage screen view-model (TASK 15d). Visual only: TASK 13 caps stay the source of truth. */
export type StorageFilter = 'all' | 'ammo' | 'medical' | 'material' | 'food' | 'intel' | 'gear';
export type StorageSort = 'category' | 'fullest' | 'heaviest';
export const STORAGE_FILTERS: readonly StorageFilter[] = ['all', 'ammo', 'medical', 'material', 'food', 'intel', 'gear'];
export const STORAGE_SORTS: readonly StorageSort[] = ['category', 'fullest', 'heaviest'];

export interface StorageRow {
  id: ResourceId;
  amount: number;
  cap: number;
  kg: number;
  nearCap: boolean;
  cells: CellVM[];
}

export interface StorageSection {
  id: InvCategory | 'gear';
  title: string;
  rows: StorageRow[];
  /** Gear section only. */
  gear?: CellVM[];
  nearCap: boolean;
}

export interface StorageView {
  sections: StorageSection[];
  totalKg: number;
  empty: boolean;
}

const RES_CATS: readonly InvCategory[] = ['ammo', 'medical', 'material', 'food', 'intel'];

const safe = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

/** Capacity cells for one resource: ceil(cap / stackSize), stacks filled left to right, last partial. */
export function resourceCells(id: ResourceId, amount: number, cap: number): CellVM[] {
  const size = RESOURCE_DISPLAY[id].stackSize;
  const a = safe(amount);
  const total = Math.max(Math.ceil(safe(cap) / size), Math.ceil(a / size));
  const out: CellVM[] = [];
  for (let i = 0; i < total; i++) {
    const n = Math.min(size, a - i * size);
    out.push(n > 0 ? { ...resCell({ kind: 'base' }, id, n, i), stack: true } : emptyCell({ kind: 'base' }, i + 1000 * RESOURCE_DISPLAY[id].order));
  }
  return out;
}

export function gearCells(armory: readonly ItemId[]): CellVM[] {
  const out = [...armory].sort((a, b) => ITEM_DISPLAY[a].order - ITEM_DISPLAY[b].order).map((id, i) => itemCell({ kind: 'base' }, id, i));
  for (let i = out.length; i < GRID.gearMinCells; i++) out.push(emptyCell({ kind: 'base' }, 9000 + i));
  return out;
}

function row(base: BaseState, id: ResourceId, caps: Record<ResourceId, number>): StorageRow {
  const amount = safe(base.stock[id] ?? 0);
  const cap = safe(caps[id]);
  return { id, amount, cap, kg: amount * getResource(id).weightKg, nearCap: cap > 0 && amount >= cap * NEAR_CAP_SHARE, cells: resourceCells(id, amount, cap) };
}

export function buildStorageView(base: BaseState, filter: StorageFilter = 'all', sort: StorageSort = 'category'): StorageView {
  const caps = stockCaps(base);
  const all = RESOURCE_IDS.map((id) => row(base, id, caps));
  const sections: StorageSection[] = [];
  const cmp = (a: StorageRow, b: StorageRow): number => {
    if (sort === 'fullest') return b.amount / Math.max(1, b.cap) - a.amount / Math.max(1, a.cap) || RESOURCE_DISPLAY[a.id].order - RESOURCE_DISPLAY[b.id].order;
    if (sort === 'heaviest') return b.kg - a.kg || RESOURCE_DISPLAY[a.id].order - RESOURCE_DISPLAY[b.id].order;
    return RESOURCE_DISPLAY[a.id].order - RESOURCE_DISPLAY[b.id].order;
  };
  for (const cat of RES_CATS) {
    if (filter !== 'all' && filter !== cat) continue;
    const rows = all.filter((r) => RESOURCE_DISPLAY[r.id].category === cat).sort(cmp);
    sections.push({ id: cat, title: t.inv.categories[cat], rows, nearCap: rows.some((r) => r.nearCap) });
  }
  if (filter === 'all' || filter === 'gear') sections.push({ id: 'gear', title: t.inv.categories.gear, rows: [], gear: gearCells(base.armory), nearCap: false });
  const totalKg = all.reduce((s, r) => s + r.kg, 0) + base.armory.reduce((s, id) => s + itemKg(id), 0);
  return { sections, totalKg, empty: all.every((r) => r.amount === 0) && base.armory.length === 0 };
}

/** "Workshop L2 needs 4", "Scope needs 3": next module levels and open recipes that use this resource now. */
export function neededFor(base: BaseState, id: ResourceId, recipeName: (id: string) => string): string[] {
  const out: string[] = [];
  for (const m of MODULE_IDS) {
    const cost = nextLevelCost(base, m);
    const n = cost?.[id] ?? 0;
    if (n > 0) out.push(t.inv.storage.needsModule(t.base.modules[m].name, moduleLevel(base, m) + 1, n));
  }
  for (const r of RECIPES) {
    const open = r.limit === 'medkit' ? MODULE_EFFECTS.infirmaryMedkitsPerRun[moduleLevel(base, 'infirmary')] > 0 : MODULE_EFFECTS.workshopTier[moduleLevel(base, 'workshop')] >= r.tier;
    const n = recipeCost(base, r.id)[id] ?? 0;
    if (open && n > 0) out.push(t.inv.storage.needsRecipe(recipeName(r.id), n));
  }
  return out;
}

/** Recipes that make this resource or item and are open now (for the Craft… button). */
export function craftsFor(base: BaseState, what: { res?: ResourceId; item?: ItemId }): string[] {
  return RECIPES.filter((r) => {
    const open = r.limit === 'medkit' ? MODULE_EFFECTS.infirmaryMedkitsPerRun[moduleLevel(base, 'infirmary')] > 0 : MODULE_EFFECTS.workshopTier[moduleLevel(base, 'workshop')] >= r.tier;
    const uses = what.res ? (r.cost[what.res] ?? 0) > 0 || (r.makes.resources?.[what.res] ?? 0) > 0 : r.makes.item === what.item;
    return open && uses;
  }).map((r) => r.id);
}

export function nextFilter(f: StorageFilter): StorageFilter {
  return STORAGE_FILTERS[(STORAGE_FILTERS.indexOf(f) + 1) % STORAGE_FILTERS.length];
}
