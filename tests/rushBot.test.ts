import { expect, it } from 'vitest';
import { DISTRICT_MISSION } from '../src/data/missions';
import { playBot } from '../scripts/playtest/missionBots';

/**
 * Straight-rush bot over 20 district seeds (TASK 8i). Soft: the numbers are logged for tracking and
 * compared with the explore bot; only sanity is asserted so balance changes don't fail CI.
 * Target: rush loses a soldier on >= 50% of seeds and earns < 30% of a full explore's income.
 */
it('logs straight rush vs explore on 20 district seeds', { timeout: 120_000 }, () => {
  const seeds = Array.from({ length: 20 }, (_, i) => i + 1);
  const rush = seeds.map((s) => playBot(s, DISTRICT_MISSION, 'rush'));
  const explore = seeds.map((s) => playBot(s, DISTRICT_MISSION, 'explore'));
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const soft = {
    rushLostSoldierShare: rush.filter((r) => r.deaths > 0).length / rush.length,
    rushIncomeVsExplore: Math.round((100 * sum(rush.map((r) => r.income))) / Math.max(1, sum(explore.map((r) => r.income)))) / 100,
    rushMinutes: Math.round(sum(rush.map((r) => r.minutes)) / rush.length * 10) / 10,
    exploreMinutes: Math.round(sum(explore.map((r) => r.minutes)) / explore.length * 10) / 10,
  };
  console.info('[rush vs explore, district x20]', JSON.stringify(soft));
  expect(rush).toHaveLength(20);
  expect(rush.every((r) => r.found === 0)).toBe(true);
});
