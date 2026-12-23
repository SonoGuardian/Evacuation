import { RESOURCE_IDS } from '../../data/resources';
import { stockCaps } from './effects';
import type { BaseState } from './types';

/** Dev-menu shelter actions (TASK 13h). Pure, like every base action. */
export type DevBaseAction = { type: 'DevSetStock'; fill: 'full' | 'empty' } | { type: 'DevAddEp'; amount: number };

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
  }
}
