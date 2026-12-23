import { DOLL_SLOTS, type DollSlotId, dollSlot } from '../../data/equipmentSlots';
import { ITEM_DISPLAY } from '../../data/itemDisplay';
import type { ItemId, ItemSlot } from '../../data/items';
import { t } from '../../i18n/en';
import { fitBlock, slotOpen } from '../../sim/run/equip';
import type { SoldierState } from '../../sim/run/types';
import { blockText, slotLock } from '../viewmodels/sheetGearVM';

/** Where an item worn by the soldier shows on the doll, and which sim slot that is. */
export interface DollCell {
  id: DollSlotId;
  item: ItemId | null;
  sim: { slot: ItemSlot; index: number } | null;
}

export type PlaceResult = { ok: true; slot: ItemSlot; index: number } | { ok: false; reason: string };

/**
 * Doll view of a soldier's equipment (TASK 15e): armor on `body`, the weapon on `weapon`, each
 * utility item on the first doll slot of its category (mods on the weapon, boots on the feet...).
 * Pure; items that find no spot of their category fall back to the utility spots.
 */
export function dollCells(s: SoldierState): DollCell[] {
  const out = new Map<DollSlotId, DollCell>(DOLL_SLOTS.map((d) => [d.id, { id: d.id, item: null, sim: null }]));
  out.set('weapon', { id: 'weapon', item: s.equipment.weapon, sim: { slot: 'weapon', index: 0 } });
  if (s.equipment.armor) out.set('body', { id: 'body', item: s.equipment.armor, sim: { slot: 'armor', index: 0 } });
  s.equipment.utility.forEach((item, index) => {
    if (!item) return;
    const cat = ITEM_DISPLAY[item].category;
    const spot = DOLL_SLOTS.find((d) => d.sim === 'utility' && d.accepts.includes(cat) && !out.get(d.id)!.item) ?? DOLL_SLOTS.find((d) => d.sim === 'utility' && d.accepts.includes('utility') && !out.get(d.id)!.item);
    if (spot) out.set(spot.id, { id: spot.id, item, sim: { slot: 'utility', index } });
  });
  return DOLL_SLOTS.map((d) => out.get(d.id)!);
}

/** Is a doll slot usable at all (some item category for it exists in the data)? Head is reserved. */
export function dollSlotEnabled(id: DollSlotId): boolean {
  const accepts = dollSlot(id).accepts;
  return Object.values(ITEM_DISPLAY).some((d) => accepts.includes(d.category));
}

/**
 * Can `item` go on this doll slot of the soldier? Mirrors the sim (TASK 11c): category of the slot,
 * then the sim slot behind it (armor / a free utility slot opened by rank), role and rank limits.
 */
export function canPlace(s: SoldierState, id: DollSlotId, item: ItemId): PlaceResult {
  const def = dollSlot(id);
  const I = t.inv;
  if (def.sim === 'none') return { ok: false, reason: I.needs.head };
  if (def.sim === 'weapon') return { ok: false, reason: I.reasons.weaponFixed };
  if (!def.accepts.includes(ITEM_DISPLAY[item].category)) return { ok: false, reason: I.needs[def.accepts[0]] ?? I.needs.utility };
  let slot: ItemSlot = 'armor';
  let index = 0;
  if (def.sim === 'utility') {
    slot = 'utility';
    const here = dollCells(s).find((c) => c.id === id)?.sim;
    const free = s.equipment.utility.findIndex((u, i) => u === null && slotOpen(s, 'utility', i));
    if (here) index = here.index;
    else if (free >= 0) index = free;
    else return { ok: false, reason: `${I.reasons.noFreeUtility}${lockHint(s)}` };
  }
  const block = fitBlock(s, slot, index, item);
  return block ? { ok: false, reason: blockText(block, s, slot, index, item) } : { ok: true, slot, index };
}

function lockHint(s: SoldierState): string {
  const next = s.equipment.utility.findIndex((_, i) => !slotOpen(s, 'utility', i));
  const lock = next >= 0 ? slotLock(s, 'utility', next) : null;
  return lock ? ` (${lock})` : '';
}

/** Doll slots an item could go to right now (for highlighting valid targets). */
export function validDollSlots(s: SoldierState, item: ItemId): DollSlotId[] {
  return DOLL_SLOTS.filter((d) => canPlace(s, d.id, item).ok).map((d) => d.id);
}
