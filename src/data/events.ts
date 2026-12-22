/**
 * Sim events shown in the HUD log and used for auto-pause.
 * Contact: a zombie is seen by the squad for the first time. SoldierHit / SoldierDown: a soldier
 * is struck / killed. OutOfAmmo: first time a soldier has no rounds left. ItemPickedUp: the case
 * was found. ObjectiveReady: everyone is in the extraction zone and the hold countdown started.
 * Healed: a field medkit was used on a soldier. Looted: a soldier finished searching a container.
 * IntelFound: intel marked part of the map and narrowed a hint.
 * Reinforcements: a group of zombies arrived at the map edge (TASK 8g).
 */
export type GameEventType = 'Contact' | 'SoldierHit' | 'SoldierDown' | 'OutOfAmmo' | 'ItemPickedUp' | 'ObjectiveReady' | 'Healed' | 'Looted' | 'IntelFound' | 'Reinforcements';

export const EVENT_TYPES: readonly GameEventType[] = [
  'Contact',
  'SoldierHit',
  'SoldierDown',
  'OutOfAmmo',
  'ItemPickedUp',
  'ObjectiveReady',
  'Healed',
  'Looted',
  'IntelFound',
  'Reinforcements',
];

export const EVENT_LOG = {
  /** The sim keeps only the most recent events (ring buffer). */
  bufferSize: 32,
} as const;
