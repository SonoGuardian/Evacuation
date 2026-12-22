import type { Blueprint } from './types';

/** Warehouse: open floor with crate stacks (cover), long sight lines, big doors on two sides. */
export const WAREHOUSE: Blueprint = {
  id: 'warehouse',
  size: { w: 16, h: 11 },
  floors: [
    [
      '######DD########',
      '#L.............#',
      '#.cc..cc..cc...#',
      '#.cc..cc..cc.L.#',
      '#..............#',
      'W..S.......Z...W',
      '#..............#',
      '#.cc..cc..cc...#',
      '#.cc..cc..cc.L.#',
      '#L........S....#',
      '########DD######',
    ],
  ],
  tags: ['industrial'],
  sizeClass: 'large',
  rotations: true,
  mirror: true,
  entrances: 4,
  populations: [
    { zombie: 'walker', slot: 'zombie', count: [1, 1] },
    { zombie: 'walker', slot: 'sleeper', count: [1, 2] },
  ],
  lootTable: 'warehouse',
  roof: true,
};
