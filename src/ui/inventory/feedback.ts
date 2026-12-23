import { INVENTORY_HAPTICS } from '../../data/uiSettings';
import { loadUiSettings } from '../settings';

export type InvFeedback = 'placed' | 'refused';

/**
 * Inventory feedback hook (TASK 15f QoL 6): a short vibration where the device supports it and the
 * setting is on. No audio assets; a sound layer can listen to the same calls later.
 */
export function invFeedback(kind: InvFeedback): void {
  if (!loadUiSettings().inventoryHaptics) return;
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { vibrate?: (p: number[]) => boolean }) : null;
  nav?.vibrate?.([...INVENTORY_HAPTICS[kind]]);
}
