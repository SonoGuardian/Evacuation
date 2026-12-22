import { defineConfig } from 'vitest/config';

/** Sim benchmark (`npm run bench`, TASK 8f). Not part of `npm test` or CI. */
export default defineConfig({
  test: { environment: 'node', include: ['scripts/bench-sim.ts'] },
});
