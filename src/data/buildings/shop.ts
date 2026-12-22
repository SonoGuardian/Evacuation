import type { Blueprint } from './types';

/** Corner shop: counter (cover) across the sales floor, back room with a back door. */
export const SHOP: Blueprint = {
  id: 'shop',
  size: { w: 7, h: 6 },
  floors: [
    [
      '###D###',
      '#L...S#',
      '#D#####',
      '#.ccc.#',
      '#Z...L#',
      '#W#D#W#',
    ],
  ],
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
