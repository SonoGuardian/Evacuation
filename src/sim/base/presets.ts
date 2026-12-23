import { BASE } from '../../data/base';
import { ITEMS, type ItemId } from '../../data/items';
import { getWeapon } from '../../data/weapons';
import { ammoResource, type Resources } from '../../data/resources';
import { wornGear } from '../load';
import { weaponOf } from '../run/roster';
import { fitBlock } from '../run/equip';
import type { SoldierState } from '../run/types';
import { type ExpeditionPlan, planEquip, planResources } from './provision';
import type { BaseState, LoadoutPreset, NamedPreset, PresetId } from './types';

/**
 * Loadout presets (TASK 15e): up to 3 per base, `A` `B` `C`, with an optional name. Saving copies
 * the plan's loadout; applying takes what the stock and armory still cover and reports the rest.
 */
export const PRESET_IDS: readonly PresetId[] = BASE.presetIds;

export function presetFromPlan(plan: ExpeditionPlan): LoadoutPreset {
  return { soldiers: plan.soldiers.map((s, i) => ({ spareMags: plan.spareMags[i] ?? 0, items: wornGear(s) })), pack: { ...plan.pack } };
}

export function savePreset(base: BaseState, id: PresetId, plan: ExpeditionPlan, name?: string): BaseState {
  const prev = base.loadoutPresets.find((p) => p.id === id);
  const entry: NamedPreset = { id, name: (name ?? prev?.name ?? '').slice(0, BASE.presetNameMax), preset: presetFromPlan(plan) };
  const rest = base.loadoutPresets.filter((p) => p.id !== id);
  return { ...base, loadoutPresets: [...rest, entry].sort((a, b) => PRESET_IDS.indexOf(a.id) - PRESET_IDS.indexOf(b.id)) };
}

export function renamePreset(base: BaseState, id: PresetId, name: string): BaseState {
  return { ...base, loadoutPresets: base.loadoutPresets.map((p) => (p.id === id ? { ...p, name: name.trim().slice(0, BASE.presetNameMax) } : p)) };
}

export interface PresetResult {
  plan: ExpeditionPlan;
  missing: { resources: Partial<Resources>; items: ItemId[] };
}

/** Strip a soldier to the weapon, so the preset decides every other slot. */
function bare(s: SoldierState): SoldierState {
  return { ...s, equipment: { weapon: s.equipment.weapon, armor: null, utility: s.equipment.utility.map(() => null) } };
}

/** First sim slot that takes the item on this soldier, or null. */
function slotFor(s: SoldierState, item: ItemId): { slot: 'armor' | 'utility'; index: number } | null {
  const slot = ITEMS[item].slot;
  if (slot === 'armor') return fitBlock(s, 'armor', 0, item) ? null : { slot, index: 0 };
  if (slot !== 'utility') return null;
  for (let i = 0; i < s.equipment.utility.length; i++) if (!s.equipment.utility[i] && !fitBlock(s, 'utility', i, item)) return { slot, index: i };
  return null;
}

/** Apply a preset to the current soldiers (by roster index). Partial when stock or armory are short. */
export function applyPreset(base: BaseState, plan: ExpeditionPlan, preset: LoadoutPreset): PresetResult {
  const missingRes: Partial<Resources> = {};
  const missingItems: ItemId[] = [];
  const miss = (id: keyof Resources, n: number) => n > 0 && (missingRes[id] = (missingRes[id] ?? 0) + n);
  let next: ExpeditionPlan = { soldiers: plan.soldiers.map(bare), spareMags: plan.soldiers.map(() => 0), pack: {} };
  next.soldiers.forEach((_, i) => {
    for (const item of preset.soldiers[i]?.items ?? []) {
      const at = slotFor(next.soldiers[i], item);
      const after = at ? planEquip(base, next, i, at.slot, at.index, item) : null;
      if (after) next = after;
      else missingItems.push(item);
    }
  });
  next.soldiers.forEach((s, i) => {
    const want = Math.min(preset.soldiers[i]?.spareMags ?? 0, getWeapon(weaponOf(s)).spareMagazines);
    const ammo = ammoResource(weaponOf(s));
    const left = Math.max(0, (base.stock[ammo] ?? 0) - (planResources(next, base.stock)[ammo] ?? 0));
    const got = Math.min(want, left);
    next = { ...next, spareMags: next.spareMags.map((n, j) => (j === i ? got : n)) };
    miss(ammo, want - got);
  });
  for (const [id, n] of Object.entries(preset.pack) as [keyof Resources, number][]) {
    const left = Math.max(0, (base.stock[id] ?? 0) - (planResources(next, base.stock)[id] ?? 0));
    const got = Math.min(n ?? 0, left);
    if (got > 0) next = { ...next, pack: { ...next.pack, [id]: got } };
    miss(id, (n ?? 0) - got);
  }
  return { plan: next, missing: { resources: missingRes, items: missingItems } };
}
