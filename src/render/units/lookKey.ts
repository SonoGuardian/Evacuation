import type { SoldierLook } from '../../data/units/looks';

/** A stable key per distinct look (one baked texture per look and pose). */
export function lookKey(look: SoldierLook): string {
  return `b${look.body}s${look.skin}h${look.hair}.${look.hairStyle ?? 0}${look.headgear}u${look.uniform}a${look.accent}`;
}
