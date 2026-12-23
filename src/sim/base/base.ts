import { BASE } from '../../data/base';
import { CORE_MODULES, MODULE_IDS } from '../../data/modules';
import { emptyResources, RESOURCE_IDS, type Resources } from '../../data/resources';
import { GEAR_IDS, type ItemId } from '../../data/items';
import { stockCaps } from './effects';
import type { BaseState, NamedPreset } from './types';

/** A new shelter (13b start values): core modules at L1, 3 slots, starting stock. */
export function createBase(seed: string): BaseState {
  return {
    version: BASE.version,
    seed,
    stock: { ...emptyResources(), ...BASE.startStock },
    armory: [],
    slots: BASE.startSlots,
    modules: CORE_MODULES.map((id) => ({ id, level: 1, slot: 'core' as const })),
    expansionPoints: 0,
    stats: { runsStarted: 0, runsWon: 0, runsRetreated: 0, runsLost: 0 },
    runCounters: { ammoCrafted: 0, medkitsCrafted: 0 },
    loadoutPresets: [],
  };
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/**
 * Validate a stored base (13a). Anything that does not match the current shape returns null: the UI
 * discards it with a one-time notice. Missing optional counters are filled.
 */
export function parseBase(raw: unknown): BaseState | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Partial<BaseState>;
  if (((b.version as number) !== 1 && b.version !== BASE.version) || typeof b.seed !== 'string' || !b.stock || typeof b.stock !== 'object') return null;
  const stock = emptyResources();
  for (const id of RESOURCE_IDS) {
    const v = (b.stock as Partial<Resources>)[id] ?? 0;
    if (!isCount(v)) return null;
    stock[id] = Math.floor(v);
  }
  if (!isCount(b.slots) || b.slots < BASE.startSlots || b.slots > BASE.maxSlots) return null;
  if (!Array.isArray(b.modules) || b.modules.some((m) => !MODULE_IDS.includes(m?.id) || !isCount(m.level))) return null;
  if (CORE_MODULES.some((id) => !b.modules!.some((m) => m.id === id))) return null;
  if (!isCount(b.expansionPoints) || !b.stats) return null;
  const armory = Array.isArray(b.armory) ? b.armory.filter((i): i is ItemId => (GEAR_IDS as readonly string[]).includes(i)) : [];
  return {
    ...(b as BaseState),
    stock,
    armory,
    runCounters: b.runCounters ?? { ammoCrafted: 0, medkitsCrafted: 0 },
    // v1 -> v2 (TASK 15e): presets added, nothing else changes.
    version: BASE.version,
    loadoutPresets: parsePresets(b.loadoutPresets),
  };
}

function parsePresets(raw: unknown): NamedPreset[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((p): p is NamedPreset => !!p && BASE.presetIds.includes(p.id) && typeof p.name === 'string' && !!p.preset && Array.isArray(p.preset.soldiers) && typeof p.preset.pack === 'object').slice(0, BASE.presetIds.length);
}

/**
 * Add resources to the stock, clamped to the caps (13b overflow rule). Returns the new stock, what
 * actually went in and what was lost to full storage.
 */
export function addToStock(base: BaseState, add: Readonly<Partial<Resources>>): { stock: Resources; added: Partial<Resources>; overflow: Partial<Resources> } {
  const caps = stockCaps(base);
  const stock = { ...base.stock };
  const added: Partial<Resources> = {};
  const overflow: Partial<Resources> = {};
  for (const id of RESOURCE_IDS) {
    const n = add[id] ?? 0;
    if (n <= 0) continue;
    const room = Math.max(0, caps[id] - stock[id]);
    const put = Math.min(room, n);
    stock[id] += put;
    if (put > 0) added[id] = put;
    if (n > put) overflow[id] = n - put;
  }
  return { stock, added, overflow };
}
