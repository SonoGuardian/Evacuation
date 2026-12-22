import { RUN } from './run';

/**
 * Data for the mission end screen (TASK 7c): metrics are computed from the mission report
 * (src/ui/viewmodels/metrics.ts); awards and insights are conditions on those metrics.
 * Text lives in src/i18n/en.ts under `report.awards` / `report.insights` with the same ids.
 */
export const METRIC_IDS = [
  'success',
  'durationSeconds',
  'targetSeconds',
  'shots',
  'hits',
  'kills',
  'accuracyPct',
  'roundsPerKill',
  'casualties',
  'squadSize',
  'minSurvivorHpPct',
  'damageTaken',
  'runnerDamagePct',
  'walkerDamagePct',
  'outOfAmmoSeconds',
  'peakAlerted',
  'firstCasualtyAt',
  'silentThreshold',
  'exploredPct',
  'lootItems',
  'topLootSource',
  'topLootSharePct',
  'reinforcementAt',
] as const;
export type MetricId = (typeof METRIC_IDS)[number];

export type Op = '<=' | '>=' | '<' | '>' | '=';
export interface Condition {
  metric: MetricId;
  op: Op;
  /** A number, or another metric to compare with. */
  value: number | MetricId;
}

export interface AwardRule {
  id: 'silent' | 'noCasualties' | 'precise' | 'economical' | 'againstOdds' | 'quick';
  when: Condition[];
}

export interface InsightRule {
  id: 'outOfAmmo' | 'noiseDrew' | 'runnersHurt' | 'walkersHurt' | 'quietRoute' | 'firstCasualty' | 'missedMost' | 'mostLoot' | 'lowExplore' | 'reinforcements';
  when: Condition[];
  /** Higher shows first; the screen shows the top 3. */
  priority: number;
}

/** Shots at or below this count as silent: the run's silent bonus threshold. */
export const SILENT_SHOTS = RUN.silentShotsThreshold;

/** "Quick" award: finished under this many seconds, per objective type. */
export const TARGET_SECONDS: Record<string, number> = { reach: 150, retrieve: 240, clear: 240, hold: 0 };

export const AWARDS: readonly AwardRule[] = [
  { id: 'silent', when: [{ metric: 'success', op: '=', value: 1 }, { metric: 'shots', op: '<=', value: 'silentThreshold' }] },
  { id: 'noCasualties', when: [{ metric: 'success', op: '=', value: 1 }, { metric: 'casualties', op: '=', value: 0 }] },
  { id: 'precise', when: [{ metric: 'shots', op: '>=', value: 15 }, { metric: 'accuracyPct', op: '>=', value: 70 }] },
  { id: 'economical', when: [{ metric: 'kills', op: '>=', value: 3 }, { metric: 'roundsPerKill', op: '<=', value: 3 }] },
  { id: 'againstOdds', when: [{ metric: 'success', op: '=', value: 1 }, { metric: 'minSurvivorHpPct', op: '<=', value: 10 }] },
  {
    id: 'quick',
    when: [{ metric: 'success', op: '=', value: 1 }, { metric: 'targetSeconds', op: '>', value: 0 }, { metric: 'durationSeconds', op: '<', value: 'targetSeconds' }],
  },
];

/** At most this many awards are shown (in the order above). */
export const MAX_AWARDS = 3;

export const INSIGHTS: readonly InsightRule[] = [
  { id: 'outOfAmmo', when: [{ metric: 'outOfAmmoSeconds', op: '>=', value: 10 }], priority: 90 },
  { id: 'firstCasualty', when: [{ metric: 'success', op: '=', value: 0 }, { metric: 'casualties', op: '>=', value: 1 }], priority: 80 },
  { id: 'runnersHurt', when: [{ metric: 'damageTaken', op: '>=', value: 20 }, { metric: 'runnerDamagePct', op: '>=', value: 50 }], priority: 70 },
  { id: 'walkersHurt', when: [{ metric: 'damageTaken', op: '>=', value: 20 }, { metric: 'walkerDamagePct', op: '>', value: 50 }], priority: 65 },
  { id: 'noiseDrew', when: [{ metric: 'shots', op: '>=', value: 10 }, { metric: 'peakAlerted', op: '>=', value: 3 }], priority: 60 },
  { id: 'missedMost', when: [{ metric: 'shots', op: '>=', value: 15 }, { metric: 'accuracyPct', op: '<', value: 35 }], priority: 50 },
  { id: 'reinforcements', when: [{ metric: 'reinforcementAt', op: '>', value: 0 }], priority: 55 },
  { id: 'lowExplore', when: [{ metric: 'success', op: '=', value: 1 }, { metric: 'exploredPct', op: '<', value: 30 }], priority: 45 },
  { id: 'mostLoot', when: [{ metric: 'lootItems', op: '>=', value: 3 }, { metric: 'topLootSharePct', op: '>=', value: 50 }], priority: 35 },
  { id: 'quietRoute', when: [{ metric: 'success', op: '=', value: 1 }, { metric: 'shots', op: '=', value: 0 }], priority: 40 },
];

export const MAX_INSIGHTS = 3;
