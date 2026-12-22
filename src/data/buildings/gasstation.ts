import type { Blueprint } from './types';

/** Gas station: small shop and an open forecourt with pumps (cover, outside the building). */
export const GASSTATION: Blueprint = {
  id: 'gasstation',
  size: { w: 11, h: 6 },
  floors: [
    [
      '######     ',
      '#L.S.#  p  ',
      '#.cc.D     ',
      '#Z...W  p  ',
      '#L...#     ',
      '###D##     ',
    ],
  ],
  legend: { p: { tile: 'cover', outside: true } },
  tags: ['commerce'],
  sizeClass: 'small',
  rotations: true,
  mirror: true,
  entrances: 2,
  populations: [
    { zombie: 'walker', slot: 'sleeper', count: [0, 1] },
    { zombie: 'walker', slot: 'zombie', count: [0, 1] },
  ],
  lootTable: 'shop',
  roof: true,
};
