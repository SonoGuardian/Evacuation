/** Firearms as plain data. Distances in tiles, times in seconds. */
export type WeaponId = 'rifle' | 'dmr' | 'pdw';

export interface WeaponDef {
  id: WeaponId;
  /** Max shooting distance. */
  range: number;
  /** Damage per hit up to `falloffStart`. */
  damage: number;
  /** Beyond this distance damage drops linearly to `damage * minDamageFactor` at `range`. */
  falloffStart: number;
  minDamageFactor: number;
  /** Seconds between shots. */
  fireInterval: number;
  /** Base hit chance (0..1) up to `falloffStart`; drops toward `range` (see data/combat.ts). */
  accuracy: number;
  magazine: number;
  reloadTime: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  rifle: {
    id: 'rifle',
    range: 10,
    damage: 30,
    falloffStart: 6,
    minDamageFactor: 0.7,
    fireInterval: 0.4,
    accuracy: 0.7,
    magazine: 30,
    reloadTime: 2.5,
  },
  dmr: {
    id: 'dmr',
    range: 14,
    damage: 65,
    falloffStart: 10,
    minDamageFactor: 0.85,
    fireInterval: 1.3,
    accuracy: 0.88,
    magazine: 10,
    reloadTime: 3,
  },
  pdw: {
    id: 'pdw',
    range: 7,
    damage: 18,
    falloffStart: 4,
    minDamageFactor: 0.6,
    fireInterval: 0.3,
    accuracy: 0.6,
    magazine: 25,
    reloadTime: 2,
  },
};

export function getWeapon(id: WeaponId): WeaponDef {
  return WEAPONS[id];
}
