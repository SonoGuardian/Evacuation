import { type ItemId, type ItemSlot, getItem } from '../../data/items';
import { RANKS } from '../../data/ranks';
import { getWeapon } from '../../data/weapons';
import { t } from '../../i18n/en';
import { type EquipBlock, fitBlock, slotOpen } from '../../sim/run/equip';
import { weaponOf } from '../../sim/run/roster';
import type { SoldierState } from '../../sim/run/types';
import { type StatDeltaVM, statDeltas } from './sheetStatsVM';

const S = () => t.soldier.sheet;

export interface SlotVM {
  slot: ItemSlot;
  index: number;
  label: string;
  item: { id: ItemId; name: string; desc: string } | null;
  /** Why the slot is closed ("Opens at Rank 3"), or null when open. */
  lock: string | null;
  canUnequip: boolean;
}

export interface EquipOptionVM {
  slot: ItemSlot;
  index: number;
  slotLabel: string;
  /** Null when it can be equipped there; else the reason. */
  blocked: string | null;
  deltas: StatDeltaVM[];
}

export interface ArmoryItemVM {
  id: ItemId;
  name: string;
  desc: string;
  count: number;
  options: EquipOptionVM[];
}

export interface GearVM {
  slots: SlotVM[];
  armory: ArmoryItemVM[];
  /** Equipping is off (in a mission, on the memorial, ...), with the reason. */
  disabledReason: string | null;
  weapon: { name: string; lines: string[] };
}

const firstRankWith = (pred: (r: (typeof RANKS)[number]) => boolean) => Math.max(0, RANKS.findIndex(pred));

function slotLabel(slot: ItemSlot, index: number): string {
  return slot === 'utility' ? S().slots.utility(index + 1) : S().slots[slot];
}

/** Lock text for a closed slot. */
export function slotLock(s: SoldierState, slot: ItemSlot, index: number): string | null {
  if (slotOpen(s, slot, index)) return null;
  const rank = slot === 'armor' ? firstRankWith((r) => r.unlocks.armor) : firstRankWith((r) => r.unlocks.utilitySlots > index);
  return S().locks.locked(t.soldier.ranks[rank]);
}

/** Reason text for an equip block. */
export function blockText(block: EquipBlock, s: SoldierState, slot: ItemSlot, index: number, itemId: ItemId): string {
  const L = S().locks;
  const def = getItem(itemId);
  switch (block) {
    case 'locked':
      return slotLock(s, slot, index) ?? L.slot;
    case 'rank':
      return L.rank(t.soldier.ranks[def.requiresRank ?? 0]);
    case 'role':
      return L.role((def.roles ?? []).map((r) => t.roles[r].name).join(', '));
    case 'phase':
      return L.phase;
    case 'missing':
      return L.missing;
    case 'slot':
      return L.slot;
  }
}

function itemText(id: ItemId) {
  const [name, desc] = t.soldier.items[id];
  return { id, name, desc };
}

function withItem(s: SoldierState, slot: ItemSlot, index: number, id: ItemId | null): SoldierState {
  const equipment = { ...s.equipment, utility: [...s.equipment.utility] };
  if (slot === 'armor') equipment.armor = id;
  else equipment.utility[index] = id;
  return { ...s, equipment };
}

function slotsOf(s: SoldierState): { slot: ItemSlot; index: number }[] {
  return [{ slot: 'weapon', index: 0 }, { slot: 'armor', index: 0 }, ...s.equipment.utility.map((_, index) => ({ slot: 'utility' as const, index }))];
}

/** Gear tab: slots with lock reasons, armory with per-slot compare deltas, weapon details. */
export function gearVM(s: SoldierState, armory: readonly ItemId[], disabledReason: string | null): GearVM {
  const slots: SlotVM[] = slotsOf(s).map(({ slot, index }) => {
    const id = slot === 'weapon' ? s.equipment.weapon : slot === 'armor' ? s.equipment.armor : s.equipment.utility[index];
    return { slot, index, label: slotLabel(slot, index), item: id ? itemText(id) : null, lock: slot === 'weapon' ? null : slotLock(s, slot, index), canUnequip: !disabledReason && slot !== 'weapon' && !!id };
  });
  const counts = new Map<ItemId, number>();
  for (const id of armory) counts.set(id, (counts.get(id) ?? 0) + 1);
  const items: ArmoryItemVM[] = [...counts.entries()].map(([id, count]) => {
    const def = getItem(id);
    const options = slotsOf(s)
      .filter((x) => x.slot === def.slot && x.slot !== 'weapon')
      .map(({ slot, index }) => {
        const block = fitBlock(s, slot, index, id);
        return {
          slot,
          index,
          slotLabel: slotLabel(slot, index),
          blocked: disabledReason ?? (block ? blockText(block, s, slot, index, id) : null),
          deltas: statDeltas(s, withItem(s, slot, index, id)),
        };
      });
    return { ...itemText(id), count, options };
  });
  const w = getWeapon(weaponOf(s));
  const W = S().weapon;
  return {
    slots,
    armory: items,
    disabledReason,
    weapon: {
      name: t.weapons[w.id],
      lines: [W.damage(w.damage, Math.round(w.minDamageFactor * 100), w.falloffStart), W.bands(w.optimalRange[0], w.optimalRange[1], w.range), W.mag(w.magazine, w.reloadTime.toFixed(1)), W.noise(w.noiseRadius)],
    },
  };
}
