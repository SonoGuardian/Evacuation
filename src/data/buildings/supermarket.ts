import type { Blueprint } from './types';

/** Supermarket: open hall with shelf rows (cover), storeroom behind, two front entrances. */
export const SUPERMARKET: Blueprint = {
  id: 'supermarket',
  size: { w: 16, h: 11 },
  floors: [
    [
      '################',
      '#L.S...L..S...L#',
      '#..............#',
      '#######D########',
      '#..............#',
      '#.cccc..cccc..L#',
      '#..............#',
      '#.cccc..cccc.Z.#',
      '#Z.............#',
      '#.......L......#',
      '#W#D########D#W#',
    ],
  ],
  tags: ['commerce'],
  sizeClass: 'large',
  rotations: true,
  mirror: true,
  entrances: 2,
  populations: [
    { zombie: 'walker', slot: 'zombie', count: [2, 3] },
    { zombie: 'walker', slot: 'sleeper', count: [1, 3] },
  ],
  lootTable: 'supermarket',
  roof: true,
};
