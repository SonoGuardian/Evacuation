import { CONTAINER_KINDS } from '../../data/containers';
import { type Condition, type MetricId, SILENT_SHOTS, TARGET_SECONDS } from '../../data/reportRules';
import type { MissionEndInput } from './missionInput';

export type Metrics = Record<MetricId, number>;

/** Numbers the award and insight rules are evaluated on. Pure. */
export function computeMetrics(input: MissionEndInput): Metrics {
  const r = input.report;
  const stats = Object.values(r.unitStats);
  const sum = (f: (s: (typeof stats)[number]) => number) => stats.reduce((a, s) => a + f(s), 0);
  const shots = sum((s) => s.shots);
  const hits = sum((s) => s.hits);
  const kills = sum((s) => s.kills);
  const damageTaken = sum((s) => s.damageTaken);
  const runner = sum((s) => s.damageByType.runner ?? 0);
  const walker = sum((s) => s.damageByType.walker ?? 0);
  const survivors = stats.filter((s) => s.diedAt === null);
  const deaths = stats.map((s) => s.diedAt).filter((d): d is number => d !== null);
  return {
    success: input.outcome === 'failed' ? 0 : 1,
    durationSeconds: input.durationSeconds,
    targetSeconds: TARGET_SECONDS[input.objective] ?? 0,
    shots,
    hits,
    kills,
    accuracyPct: shots > 0 ? Math.round((100 * hits) / shots) : 0,
    roundsPerKill: kills > 0 ? Math.round((10 * sum((s) => s.roundsSpent)) / kills) / 10 : 0,
    casualties: deaths.length,
    squadSize: stats.length,
    minSurvivorHpPct: survivors.length ? Math.min(...survivors.map((s) => Math.round((100 * s.hpAtEnd) / s.maxHp))) : 0,
    damageTaken,
    runnerDamagePct: damageTaken > 0 ? Math.round((100 * runner) / damageTaken) : 0,
    walkerDamagePct: damageTaken > 0 ? Math.round((100 * walker) / damageTaken) : 0,
    outOfAmmoSeconds: outOfAmmoSeconds(input),
    peakAlerted: r.history.reduce((m, h) => Math.max(m, h.alertedZombies), 0),
    firstCasualtyAt: deaths.length ? Math.min(...deaths) : 0,
    silentThreshold: SILENT_SHOTS,
    ...exploreMetrics(input),
  };
}

/** Exploration metrics (TASK 8h). Old reports without `explore` read as zeros. */
function exploreMetrics(input: MissionEndInput): Pick<Metrics, 'exploredPct' | 'lootItems' | 'topLootSource' | 'topLootSharePct' | 'reinforcementAt'> {
  const e = input.report.explore;
  const bySource = CONTAINER_KINDS.map((k) => e?.lootBySource[k] ?? 0);
  const lootItems = bySource.reduce((a, b) => a + b, 0);
  const top = bySource.indexOf(Math.max(...bySource));
  const reinforcement = input.report.timeline.find((x) => x.kind === 'Reinforcements');
  return {
    exploredPct: e?.exploredPct ?? 0,
    lootItems,
    topLootSource: top,
    topLootSharePct: lootItems > 0 ? Math.round((100 * bySource[top]) / lootItems) : 0,
    reinforcementAt: reinforcement ? Math.max(1, reinforcement.t) : 0,
  };
}

/** Seconds at the end of the mission during which the living squad had no rounds left. */
function outOfAmmoSeconds(input: MissionEndInput): number {
  const h = input.report.history;
  let end = h.length;
  while (end > 0 && h[end - 1].squadHp <= 0) end--; // ignore the samples after the squad fell
  let i = end;
  while (i > 0 && h[i - 1].squadAmmo <= 0) i--;
  if (i === end) return 0;
  const from = i === 0 ? 0 : h[i - 1].t;
  return Math.max(0, Math.round(input.durationSeconds - from));
}

export function holds(m: Metrics, c: Condition): boolean {
  const a = m[c.metric];
  const b = typeof c.value === 'number' ? c.value : m[c.value];
  switch (c.op) {
    case '<=':
      return a <= b;
    case '>=':
      return a >= b;
    case '<':
      return a < b;
    case '>':
      return a > b;
    case '=':
      return a === b;
  }
}

export function allHold(m: Metrics, when: readonly Condition[]): boolean {
  return when.every((c) => holds(m, c));
}
