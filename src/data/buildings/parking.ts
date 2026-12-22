import type { Blueprint } from './types';

/** Parking structure: no roof, parked cars as cover, open on two sides. */
export const PARKING: Blueprint = {
  id: 'parking',
  size: { w: 14, h: 8 },
  floors: [
    [
      '##############',
      '#cc.cc..cc.cc#',
      '#.....Z......#',
      '..............',
      '..............',
      '#............#',
      '#cc.cc..cc.cc#',
      '##############',
    ],
  ],
  tags: ['parking'],
  sizeClass: 'medium',
  rotations: true,
  mirror: true,
  entrances: 4,
  populations: [
    { zombie: 'walker', slot: 'zombie', count: [0, 2] },
  ],
  lootTable: 'outdoor',
  roof: false,
};
