import type { Blueprint } from './types';

/** School: long corridor (an ambush spot), classrooms on both sides, doors at both ends. */
export const SCHOOL: Blueprint = {
  id: 'school',
  size: { w: 18, h: 9 },
  floors: [
    [
      '##W###W###W###W###',
      '#S.L#S..#L..#S..L#',
      '#...#...#...#....#',
      '##D###D###D###D###',
      'D....Z......Z....D',
      '####D#####D#######',
      '#.......#........#',
      '#S..L..S#L..S...S#',
      '###W######W####W##',
    ],
  ],
  tags: ['public'],
  sizeClass: 'large',
  rotations: true,
  mirror: true,
  entrances: 2,
  populations: [
    { zombie: 'walker', slot: 'zombie', count: [2, 2] },
    { zombie: 'walker', slot: 'sleeper', count: [3, 6] },
  ],
  lootTable: 'school',
  roof: true,
};
