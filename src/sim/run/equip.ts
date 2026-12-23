import { type ItemId, type ItemSlot, getItem } from '../../data/items';
import { rankDef } from '../../data/ranks';
import { refreshMaxHp } from './roster';
import type { RunPhase, RunState, SoldierState } from './types';

/** Phases where gear may change (TASK 11c): between missions only. */
export const EQUIP_PHASES: readonly RunPhase[] = ['map', 'briefing', 'camp'];

/** Why an item cannot go into a slot (for the sheet's lock reasons), or null when it can. */
export type EquipBlock = 'phase' | 'slot' | 'locked' | 'rank' | 'role' | 'missing';

/** Is this slot open for the soldier's rank? Weapon slot is always open but not swappable yet. */
export function slotOpen(s: SoldierState, slot: ItemSlot, index = 0): boolean {
  const unlocks = rankDef(s.rank).unlocks;
  if (slot === 'armor') return unlocks.armor;
  if (slot === 'utility') return index >= 0 && index < unlocks.utilitySlots;
  return true;
}

/** Can `itemId` be fitted into this slot (ignores phase and armory)? */
export function fitBlock(s: SoldierState, slot: ItemSlot, index: number, itemId: ItemId): EquipBlock | null {
  const def = getItem(itemId);
  if (!def || def.slot !== slot || slot === 'weapon') return 'slot';
  if (!slotOpen(s, slot, index)) return 'locked';
  if (def.requiresRank !== undefined && s.rank < def.requiresRank) return 'rank';
  if (def.roles && !def.roles.includes(s.role)) return 'role';
  return null;
}

export function equipBlock(run: RunState, soldierId: number, slot: ItemSlot, index: number, itemId: ItemId): EquipBlock | null {
  if (!EQUIP_PHASES.includes(run.phase)) return 'phase';
  const s = run.roster.find((x) => x.id === soldierId);
  if (!s || !run.pack.items.includes(itemId)) return 'missing';
  return fitBlock(s, slot, index, itemId);
}

function current(s: SoldierState, slot: ItemSlot, index: number): ItemId | null {
  if (slot === 'armor') return s.equipment.armor;
  if (slot === 'utility') return s.equipment.utility[index] ?? null;
  return null;
}

/** A soldier with one slot set (max HP refreshed). */
export function setSlot(s: SoldierState, slot: ItemSlot, index: number, itemId: ItemId | null): SoldierState {
  const equipment = { ...s.equipment, utility: [...s.equipment.utility] };
  if (slot === 'armor') equipment.armor = itemId;
  else equipment.utility[index] = itemId;
  return refreshMaxHp({ ...s, equipment });
}

function without(list: readonly ItemId[], item: ItemId): ItemId[] {
  const i = list.indexOf(item);
  return i < 0 ? [...list] : [...list.slice(0, i), ...list.slice(i + 1)];
}

/** Move an item from the armory into a slot; whatever was there goes back to the armory. */
export function equip(run: RunState, soldierId: number, slot: ItemSlot, index: number, itemId: ItemId): RunState {
  if (equipBlock(run, soldierId, slot, index, itemId)) return run;
  let armory = without(run.pack.items, itemId);
  const roster = run.roster.map((s) => {
    if (s.id !== soldierId) return s;
    const old = current(s, slot, index);
    if (old) armory = [...armory, old];
    return setSlot(s, slot, index, itemId);
  });
  return { ...run, roster, pack: { ...run.pack, items: armory } };
}

/** Take an item off into the armory. Weapons and empty slots: unchanged. */
export function unequip(run: RunState, soldierId: number, slot: ItemSlot, index: number): RunState {
  const s = run.roster.find((x) => x.id === soldierId);
  if (!EQUIP_PHASES.includes(run.phase) || !s || slot === 'weapon') return run;
  const old = current(s, slot, index);
  if (!old) return run;
  return { ...run, roster: run.roster.map((x) => (x.id === soldierId ? setSlot(x, slot, index, null) : x)), pack: { ...run.pack, items: [...run.pack.items, old] } };
}
