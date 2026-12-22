import type { Attributes } from './attributes';
import type { WeaponId } from './weapons';

/**
 * Unit roles. Plain data: adding a role should only need a new entry here
 * (plus its display name in src/i18n/en.ts and a color in src/render/palette.ts).
 */
export type RoleId = 'assault' | 'marksman' | 'medic';

export interface RoleDef {
  id: RoleId;
  maxHp: number;
  /** Movement speed in tiles per second. */
  moveSpeed: number;
  /** How far the soldier can spot enemies, in tiles (also capped by weapon range for shooting). */
  sightRange: number;
  weaponId: WeaponId;
  /** Can use field medkits on allies (UseMedkit). */
  fieldMedic: boolean;
  /** Starting attributes before seeded variance (TASK 11a; 5 = no change). */
  attributeTemplate: Attributes;
}

export const ROLES: Record<RoleId, RoleDef> = {
  assault: { id: 'assault', maxHp: 100, moveSpeed: 3.2, sightRange: 12, weaponId: 'rifle', fieldMedic: false,
    attributeTemplate: { aim: 5, reflex: 5, toughness: 6, perception: 5, stealth: 4 } },
  marksman: { id: 'marksman', maxHp: 80, moveSpeed: 2.8, sightRange: 16, weaponId: 'dmr', fieldMedic: false,
    attributeTemplate: { aim: 6, reflex: 4, toughness: 4, perception: 6, stealth: 5 } },
  medic: { id: 'medic', maxHp: 90, moveSpeed: 3.0, sightRange: 9, weaponId: 'pdw', fieldMedic: true,
    attributeTemplate: { aim: 4, reflex: 5, toughness: 5, perception: 5, stealth: 6 } },
};

export function getRole(id: RoleId): RoleDef {
  return ROLES[id];
}
