import type { Blueprint } from './types';

/** Small house: two rooms, one entrance. */
export const HOUSE: Blueprint = {
  id: 'house',
  size: { w: 8, h: 6 },
  floors: [
    [
      '###W####',
      '#L..#.S#',
      '#...D..#',
      'W...#..#',
      '#Z..#.L#',
      '###D####',
    ],
  ],
  tags: ['residential'],
  sizeClass: 'small',
  rotations: true,
  mirror: true,
  entrances: 1,
  populations: [
    { zombie: 'walker', slot: 'sleeper', count: [0, 1] },
    { zombie: 'walker', slot: 'zombie', count: [0, 1] },
  ],
  lootTable: 'house',
  roof: true,
};
