/**
 * Fire discipline. `free`: shoot any visible zombie in range (default).
 * `return`: only zombies that threaten the squad (see COMBAT.returnFireRange / returnFireMemorySeconds).
 * `hold`: never fire on their own. A FocusFire order overrides any mode for its target.
 */
export type FireMode = 'free' | 'return' | 'hold';

/** Order the fire-mode button cycles through. */
export const FIRE_MODE_CYCLE: readonly FireMode[] = ['free', 'return', 'hold'];

export function nextFireMode(mode: FireMode): FireMode {
  return FIRE_MODE_CYCLE[(FIRE_MODE_CYCLE.indexOf(mode) + 1) % FIRE_MODE_CYCLE.length];
}
