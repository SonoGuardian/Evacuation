import type { GearId } from './items';
import type { ObjectiveType } from './objectives';

/** Run layer (roguelike loop) tuning. Initial values from the TASK 6 spec; tune with playtest numbers. */
export type RunNodeKind = 'mission' | 'cache' | 'camp' | 'final';
/** `item` (TASK 11c): one piece of gear into the armory; offered by caches, not by missions. */
export type RewardKind = 'ammo' | 'medkits' | 'survivor' | 'item';

export interface LayerConfig {
  tier: number;
  nodes: readonly RunNodeKind[];
}

/** One node is chosen per layer; no edges between layers. */
export const RUN_LAYOUT: readonly LayerConfig[] = [
  { tier: 1, nodes: ['mission'] },
  { tier: 2, nodes: ['mission', 'mission', 'cache'] },
  { tier: 3, nodes: ['mission', 'mission', 'camp'] },
  { tier: 3, nodes: ['mission', 'mission', 'cache'] },
  { tier: 4, nodes: ['mission', 'camp'] },
  { tier: 5, nodes: ['final'] },
];

export interface TierConfig {
  zombieCountFactor: number;
  /** Fraction of the zombies that are Runners. */
  runnerShare: number;
  /** Map template weights: chance of the small `block` map (else `district`). */
  blockChance: number;
  reward: { ammo: number; medkits: number; survivor: number };
  // (No `item` amount: caches give one piece of gear, missions none.)
}

/** Index = tier - 1 (tiers 1-4; the final has its own config). */
export const RUN_TIERS: readonly TierConfig[] = [
  // Reward amounts are before RUN.endRewardFactor (8c): paid ammo 1/2/2/3, medkits 1/1/1/2.
  { zombieCountFactor: 0.7, runnerShare: 0.12, blockChance: 1, reward: { ammo: 3, medkits: 2, survivor: 1 } },
  { zombieCountFactor: 0.9, runnerShare: 0.18, blockChance: 0.7, reward: { ammo: 4, medkits: 2, survivor: 1 } },
  { zombieCountFactor: 1.1, runnerShare: 0.24, blockChance: 0.3, reward: { ammo: 6, medkits: 3, survivor: 1 } },
  { zombieCountFactor: 1.3, runnerShare: 0.3, blockChance: 0.2, reward: { ammo: 7, medkits: 4, survivor: 1 } },
];

/** Objectives a run mission can roll, by map template (8d). The opener is always `reach`. */
export const RUN_OBJECTIVES: Record<'block' | 'district', readonly ObjectiveType[]> = {
  block: ['reach', 'retrieve'],
  district: ['collect', 'retrieve'],
};

export const RUN = {
  startMedkits: 2,
  /** Reserve magazines per weapon class present in the starting squad. */
  startReserveMagsPerClass: 2,
  /** Survivors heal this fraction of max HP after every mission. */
  postMissionHealPct: 0.1,
  campRestHealPct: 0.3,
  /** One medkit at camp heals this fraction of max HP. */
  campMedkitHealPct: 0.5,
  maxRoster: 6,
  /** A successful mission with at most this many shots is "silent": reward x silentMultiplier. */
  silentShotsThreshold: 2,
  silentMultiplier: 1.5,
  /** Retrieve objective: +1 of the reward. */
  retrieveBonus: 1,
  /** Rescued survivors join with this fraction of max HP and no ammo (reserve top-up arms them). */
  survivorHpPct: 0.7,
  /** If the roster is full when a survivor reward is paid, it becomes this many medkits. */
  survivorFallbackMedkits: 1,
  /** Gear a cache's `item` bundle and a camp's quartermaster can hand out (TASK 11c). */
  cacheGear: ['vest-light', 'vest-heavy', 'suppressor', 'scope', 'ext-mag', 'boots-quiet', 'field-bandage'] as readonly GearId[],
  /** A camp hands out one piece of gear when the squad arrives. */
  campGivesItem: true,
  /**
   * Mission end rewards are the tier amounts x this (min 1), rounded; survivors are not scaled. Loot found
   * in containers makes up the rest (TASK 8c).
   */
  endRewardFactor: 0.4,
  /** Briefing loot band by the map's expected loot (items): below `medium` = low, from `high` = high. */
  lootBands: { medium: 4, high: 8 },
  /** Saved run format version (8c: reserve became a resource registry record). Other versions are discarded. */
  saveVersion: 3,
  saveKey: 'evacuation.run.v1',
  logKey: 'evacuation.runlog.v1',
  /** Completed runs kept in the run log. */
  logRuns: 10,
} as const;

/** Name pools for rescued survivors (content data, not UI strings). */
export const SURVIVOR_NAMES = {
  first: ['Ana', 'Victor', 'Jonas', 'Mira', 'Teodor', 'Iris', 'Pavel', 'Nadia', 'Samuel', 'Klara', 'Hugo', 'Elena'],
  last: ['Novak', 'Brandt', 'Keller', 'Duarte', 'Lindqvist', 'Moreau', 'Kowal', 'Reyes', 'Vance', 'Holm', 'Sato', 'Weiss'],
  callsigns: ['Ember', 'Tally', 'Drift', 'Moth', 'Cinder', 'Ledger', 'Halyard', 'Quill', 'Rivet', 'Thistle', 'Sable', 'Wren'],
} as const;
