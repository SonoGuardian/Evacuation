/** Zombie types as plain data. Distances in tiles, times in seconds. Walker: slow, tough. Runner: fast, fragile. */
export type ZombieTypeId = 'walker' | 'runner';

export interface ZombieDef {
  id: ZombieTypeId;
  maxHp: number;
  moveSpeed: number;
  /** Range at which an alerted (chasing or investigating) zombie sees a soldier. */
  sightRange: number;
  /** Range at which an IDLE zombie notices a soldier; scaled by the soldier's gait. */
  idleSight: number;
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
    idleSight: 4,
    attackRange: 1.5,
    attackDamage: 12,
    attackInterval: 1.4,
  },
  runner: {
    id: 'runner',
    maxHp: 45,
    moveSpeed: 3.6,
    sightRange: 10,
    idleSight: 5,
    attackRange: 1.5,
    attackDamage: 8,
    attackInterval: 0.8,
  },
};

export function getZombieDef(id: ZombieTypeId): ZombieDef {
  return ZOMBIES[id];
}
