import { defineConfig } from 'vitest/config';

// GitHub Pages serves the site from /<repo-name>/, so production builds need that base path.
const REPO_BASE = '/Evacuation/';

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? REPO_BASE : '/',
  build: {
    // Phaser alone is ~1.2 MB minified; it is expected to be one large chunk.
    chunkSizeWarningLimit: 1600,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Seed sweeps (50 maps, bot runs) take 3-4 s locally and can pass 5 s on shared CI runners.
    testTimeout: 30000,
  },
}));
