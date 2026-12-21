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
}

export const ROLES: Record<RoleId, RoleDef> = {
  assault: { id: 'assault', maxHp: 100, moveSpeed: 3.2, sightRange: 12, weaponId: 'rifle', fieldMedic: false },
  marksman: { id: 'marksman', maxHp: 80, moveSpeed: 2.8, sightRange: 16, weaponId: 'dmr', fieldMedic: false },
  medic: { id: 'medic', maxHp: 90, moveSpeed: 3.0, sightRange: 9, weaponId: 'pdw', fieldMedic: true },
};

export function getRole(id: RoleId): RoleDef {
  return ROLES[id];
}
