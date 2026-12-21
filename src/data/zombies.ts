/** Zombie types as plain data. Distances in tiles, times in seconds. */
export type ZombieTypeId = 'walker';

export interface ZombieDef {
  id: ZombieTypeId;
  maxHp: number;
  moveSpeed: number;
  sightRange: number;
  /** Center-to-center distance at which it can hit (1.5 covers diagonal neighbours). */
  attackRange: number;
  attackDamage: number;
  attackInterval: number;
}

export const ZOMBIES: Record<ZombieTypeId, ZombieDef> = {
  walker: {
    id: 'walker',
    maxHp: 110,
    moveSpeed: 1.1,
    sightRange: 8,
    attackRange: 1.5,
    attackDamage: 12,
    attackInterval: 1.4,
  },
};

export function getZombieDef(id: ZombieTypeId): ZombieDef {
  return ZOMBIES[id];
}
