import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { mapTable, playMaps } from './mapTable';

/**
 * TASK 8 playtest protocol (`npm run playtest`): explore and rush bots on single missions, block and
 * district. Set PLAYTEST_SEEDS to change the number of seeds per mission (default 10).
 */
const SEEDS = Number(process.env.PLAYTEST_SEEDS ?? 10);

it('plays the map protocol and prints its table', { timeout: 30 * 60_000 }, () => {
  const out = mapTable(playMaps(SEEDS));
  console.log(out);
  writeFileSync('playtest-maps.txt', out + '\n');
});
