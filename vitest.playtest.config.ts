import { defineConfig } from 'vitest/config';

/** Automated bot playtest (`npm run playtest`), kept out of `npm test` because it is slow. */
export default defineConfig({
  test: { environment: 'node', include: ['scripts/playtest/**/*.bot.ts'] },
});
