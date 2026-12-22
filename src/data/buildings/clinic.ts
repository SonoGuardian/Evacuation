import type { Blueprint } from './types';

/** Clinic: six rooms off a corridor; medkits, many sleepers. */
export const CLINIC: Blueprint = {
  id: 'clinic',
  size: { w: 13, h: 9 },
  floors: [
    [
      '#############',
      '#S.L#S.L#L.S#',
      '#...#...#...#',
      '##D###D###D##',
      'D...........D',
      '##D###D###D##',
      '#...#...#...#',
      '#S.L#S.S#L.S#',
      '##W###W###W##',
    ],
  ],
  tags: ['medical'],
  sizeClass: 'medium',
  rotations: true,
  mirror: true,
  entrances: 2,
  populations: [
    { zombie: 'walker', slot: 'sleeper', count: [3, 6] },
  ],
  lootTable: 'clinic',
  roof: true,
};
