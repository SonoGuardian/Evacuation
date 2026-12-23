import type { ItemId } from '../../data/items';
import type { ModuleId } from '../../data/modules';
import type { Resources } from '../../data/resources';
import type { RunState } from '../run/types';

export type { ModuleId };

export interface ModuleState {
  id: ModuleId;
  level: number;
  /** Core modules use no slot. */
  slot: number | 'core';
  /** Runs left until built (buildDelayRuns, 0 = ready). */
  readyIn?: number;
  /** Scrap and parts spent on it so far (for the demolish refund). */
  spent?: Partial<Resources>;
}

/** Per-soldier spare magazines and items, plus the squad pack, as last provisioned (13e). */
export interface LoadoutPreset {
  /** By roster index: spare magazines and equipped item ids. */
  soldiers: { spareMags: number; items: ItemId[] }[];
  pack: Partial<Resources>;
}

export type PresetId = 'A' | 'B' | 'C';

export interface NamedPreset {
  id: PresetId;
  /** Optional player name; empty shows the letter only. */
  name: string;
  preset: LoadoutPreset;
}

export type RunOutcome = 'won' | 'retreated' | 'lost';

export interface BaseState {
  version: 2;
  /** Created once by the UI at first launch (outside the sim). */
  seed: string;
  stock: Resources;
  /** Unequipped items stored at the base (TASK 11 items). */
  armory: ItemId[];
  /** Optional-module slots (initial 3, max 7). */
  slots: number;
  modules: ModuleState[];
  expansionPoints: number;
  stats: { runsStarted: number; runsWon: number; runsRetreated: number; runsLost: number };
  lastLoadout?: LoadoutPreset;
  /** Saved loadouts A, B, C (TASK 15e). */
  loadoutPresets: NamedPreset[];
  /** Per-run counters reset at StartExpedition (Workshop ammo bench, Infirmary medkits, CP reroll). */
  runCounters: { ammoCrafted: number; medkitsCrafted: number };
}

/** What the base got from or lost with a run (13f), shown on the debrief. */
export interface Settlement {
  outcome: RunOutcome;
  /** Banked materials over the run's missions (already in stock before settlement). */
  banked: Partial<Resources>;
  returned: Partial<Resources>;
  returnedItems: ItemId[];
  lost: Partial<Resources>;
  lostItems: ItemId[];
  /** Storage full: lost to the caps while returning or producing. */
  overflow: Partial<Resources>;
  rationsSpent: number;
  epEarned: number;
  produced: Partial<Resources>;
}

export interface SettleResult {
  base: BaseState;
  run: RunState;
  summary: Settlement;
}
