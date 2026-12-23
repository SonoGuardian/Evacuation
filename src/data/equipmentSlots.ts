import type { InvCategory } from './itemDisplay';

/**
 * Paper-doll slots (TASK 15e). Display slots over the sim's equipment (TASK 11c): `body` is the armor
 * slot, `weapon` the fixed role weapon; weapon mods, feet and utility all live in the sim's
 * rank-gated utility slots, shown at the spot where they are worn. `anchor` is the slot's point on
 * the 100 x 160 doll drawing; `side` puts its cell left or right of the body.
 */
export type DollSlotId = 'head' | 'body' | 'weapon' | 'weaponModA' | 'weaponModB' | 'feet' | 'utilityA' | 'utilityB';

export interface DollSlotDef {
  id: DollSlotId;
  accepts: readonly InvCategory[];
  anchor: [number, number];
  side: 'left' | 'right';
  order: number;
  /** Which sim slot holds it. */
  sim: 'weapon' | 'armor' | 'utility' | 'none';
}

export const DOLL_SLOTS: readonly DollSlotDef[] = [
  { id: 'head', accepts: ['head'], anchor: [50, 14], side: 'left', order: 0, sim: 'none' },
  { id: 'body', accepts: ['body'], anchor: [50, 56], side: 'left', order: 1, sim: 'armor' },
  { id: 'utilityA', accepts: ['utility'], anchor: [30, 78], side: 'left', order: 2, sim: 'utility' },
  { id: 'feet', accepts: ['feet'], anchor: [42, 152], side: 'left', order: 3, sim: 'utility' },
  { id: 'weapon', accepts: ['weapon'], anchor: [80, 74], side: 'right', order: 4, sim: 'weapon' },
  { id: 'weaponModA', accepts: ['weaponMod'], anchor: [88, 62], side: 'right', order: 5, sim: 'utility' },
  { id: 'weaponModB', accepts: ['weaponMod'], anchor: [92, 86], side: 'right', order: 6, sim: 'utility' },
  { id: 'utilityB', accepts: ['utility'], anchor: [70, 96], side: 'right', order: 7, sim: 'utility' },
];

export function dollSlot(id: DollSlotId): DollSlotDef {
  return DOLL_SLOTS.find((s) => s.id === id)!;
}
