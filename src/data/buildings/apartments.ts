import type { Blueprint } from './types';

/** Apartment block: central corridor (doors at both ends, a shortcut) and six flats. */
export const APARTMENTS: Blueprint = {
  id: 'apartments',
  size: { w: 14, h: 9 },
  floors: [
    [
      '##W###W###W###',
      '#S.L#S..L#L.S#',
      '#...#....#...#',
      '##D###D####D##',
      'D.Z..........D',
      '##D####D###D##',
      '#...#....#...#',
      '#S.L#L..S#S.L#',
      '##W###W###W###',
    ],
  ],
  tags: ['residential'],
  sizeClass: 'medium',
  rotations: true,
  mirror: true,
  entrances: 2,
  populations: [
    { zombie: 'walker', slot: 'sleeper', count: [2, 4] },
    { zombie: 'walker', slot: 'zombie', count: [0, 1] },
  ],
  lootTable: 'house',
  roof: true,
};
