/** Firearms as plain data. Distances in tiles, times in seconds. */
export type WeaponId = 'rifle' | 'dmr' | 'pdw';

/**
 * Accuracy curve (see src/sim/combat.ts `rangeAccuracyFactor`):
 *  - inside `optimalRange` the weapon hits with its full `accuracy`;
 *  - closer than optimal it is slightly worse, rising linearly from `closeFactor` at 0 tiles;
 *  - farther than optimal it gets much worse, and faster the farther it goes:
 *    factor = 1 - (1 - farFactor) * t^farExponent, t = 0 at optimal max, 1 at `range`.
 */
export interface WeaponDef {
  id: WeaponId;
  /** Max shooting distance. */
  range: number;
  /** Best hit chance (0..1), reached inside the optimal range. */
  accuracy: number;
  /** [min, max] distance band where accuracy is best. */
  optimalRange: [number, number];
  /** Accuracy multiplier at point blank (0 tiles). */
  closeFactor: number;
  /** Accuracy multiplier at max range. */
  farFactor: number;
  /** >1 makes the drop past the optimal range accelerate with distance. */
  farExponent: number;
  /** Damage per hit up to `falloffStart`. */
  damage: number;
  /** Beyond this distance damage drops linearly to `damage * minDamageFactor` at `range`. */
  falloffStart: number;
  minDamageFactor: number;
  /** Seconds between shots. */
  fireInterval: number;
  /** Rounds per magazine. */
  magazine: number;
  /** Full magazines carried besides the loaded one at mission start. */
  spareMagazines: number;
  reloadTime: number;
  /** Zombies within this many tiles of a shot hear it and come to investigate. */
  noiseRadius: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  rifle: {
    id: 'rifle',
    range: 12,
    accuracy: 0.75,
    optimalRange: [3, 7],
    closeFactor: 0.85,
    farFactor: 0.2,
    farExponent: 2,
    damage: 30,
    falloffStart: 7,
    minDamageFactor: 0.7,
    fireInterval: 0.4,
    magazine: 30,
    spareMagazines: 4,
    reloadTime: 2.5,
    noiseRadius: 14,
  },
  dmr: {
    id: 'dmr',
    range: 16,
    accuracy: 0.9,
    optimalRange: [6, 12],
    closeFactor: 0.6,
    farFactor: 0.4,
    farExponent: 2,
    damage: 65,
    falloffStart: 12,
    minDamageFactor: 0.85,
    fireInterval: 1.3,
    magazine: 10,
    spareMagazines: 5,
    reloadTime: 3,
    noiseRadius: 18,
  },
  pdw: {
    id: 'pdw',
    range: 9,
    accuracy: 0.65,
    optimalRange: [1, 4],
    closeFactor: 1,
    farFactor: 0.15,
    farExponent: 1.6,
    damage: 18,
    falloffStart: 4,
    minDamageFactor: 0.6,
    fireInterval: 0.3,
    magazine: 25,
    spareMagazines: 3,
    reloadTime: 2,
    noiseRadius: 10,
  },
};

export function getWeapon(id: WeaponId): WeaponDef {
  return WEAPONS[id];
}
