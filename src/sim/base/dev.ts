import { BASE } from '../../data/base';
import { RESOURCE_IDS } from '../../data/resources';
import type { GearId } from '../../data/items';
import { stockCaps } from './effects';
import type { BaseState } from './types';

/** Dev-menu shelter actions (TASK 13h). Pure, like every base action. */
export type DevBaseAction =
  | { type: 'DevSetStock'; fill: 'full' | 'empty' }
  | { type: 'DevAddEp'; amount: number }
  /** Set the number of dug slots (TASK 14h), never below the start or the highest occupied slot. */
  | { type: 'DevSetSlots'; slots: number }
  /** Put one piece of gear into the armory (TASK 15g). */
  | { type: 'DevAddItem'; item: GearId };

export function applyDevBaseAction(base: BaseState, a: DevBaseAction): BaseState {
  switch (a.type) {
    case 'DevSetStock': {
      const caps = stockCaps(base);
      const stock = { ...base.stock };
      for (const id of RESOURCE_IDS) stock[id] = a.fill === 'full' ? caps[id] : 0;
      return { ...base, stock };
    }
    case 'DevAddEp':
      return { ...base, expansionPoints: Math.max(0, base.expansionPoints + a.amount) };
    case 'DevAddItem':
      return { ...base, armory: [...base.armory, a.item] };
    case 'DevSetSlots': {
      const used = Math.max(0, ...base.modules.map((m) => (typeof m.slot === 'number' ? m.slot : 0)));
      return { ...base, slots: Math.max(BASE.startSlots, used, Math.min(BASE.maxSlots, a.slots)) };
    }
  }
}
