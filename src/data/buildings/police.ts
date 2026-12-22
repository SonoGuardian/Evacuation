import type { Blueprint } from './types';

/** Police station: armory (ammo), cells, lobby with desks; a pack lives here. */
export const POLICE: Blueprint = {
  id: 'police',
  size: { w: 13, h: 10 },
  floors: [
    [
      '#############',
      '#LL.L#S.#S..#',
      '#...L#..#.Z.#',
      '##D###D##D###',
      '#...........#',
      '#.cc.....cc.#',
      '#Z.........S#',
      '#...........#',
      '#S..Z...L..Z#',
      '##W###D###W##',
    ],
  ],
  tags: ['military'],
  sizeClass: 'large',
  rotations: true,
  mirror: true,
  entrances: 1,
  populations: [
    { zombie: 'walker', slot: 'sleeper', count: [3, 4] },
    { zombie: 'walker', slot: 'zombie', count: [3, 4] },
  ],
  lootTable: 'police',
  roof: true,
};
