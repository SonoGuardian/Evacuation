import { t } from '../../i18n/en';
import type { Reward } from '../../sim/run/types';

/** Icons for reward kinds (TASK 11c adds gear). */
export const REWARD_ICONS = { ammo: 'ammo', medkits: 'medkit', survivor: 'soldier', item: 'check' } as const;

/** "+2 mags", or the gear's name for an item reward. */
export function rewardText(r: Reward): string {
  if (r.kind === 'item' && r.itemId) return `+ ${t.soldier.items[r.itemId][0]}`;
  return t.run.rewards[r.kind](r.amount);
}

export function rewardName(r: Reward): string {
  return r.kind === 'item' && r.itemId ? t.soldier.items[r.itemId][0] : t.run.rewardNames[r.kind];
}

export function rewardContents(r: Reward): string {
  return r.kind === 'item' && r.itemId ? t.soldier.items[r.itemId][1] : t.run.ui.cache.contents[r.kind](r.amount);
}
