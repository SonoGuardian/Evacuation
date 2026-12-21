/**
 * Unit roles. Plain data: adding a role should only need a new entry here
 * (plus its display name in src/i18n/en.ts and a color in src/render/palette.ts).
 * Combat-related numbers are placeholders until combat exists.
 */
export type RoleId = 'assault' | 'marksman' | 'medic';

export interface RoleDef {
  id: RoleId;
  maxHp: number;
  /** Movement speed in tiles per second. */
  moveSpeed: number;
  /** Placeholder 0..1 base hit chance. Unused until combat. */
  accuracy: number;
  /** Placeholder sight range in tiles. Unused until line of sight. */
  sightRange: number;
}

export const ROLES: Record<RoleId, RoleDef> = {
  assault: { id: 'assault', maxHp: 100, moveSpeed: 3.2, accuracy: 0.6, sightRange: 9 },
  marksman: { id: 'marksman', maxHp: 80, moveSpeed: 2.8, accuracy: 0.85, sightRange: 14 },
  medic: { id: 'medic', maxHp: 90, moveSpeed: 3.0, accuracy: 0.5, sightRange: 8 },
};

export function getRole(id: RoleId): RoleDef {
  return ROLES[id];
}
