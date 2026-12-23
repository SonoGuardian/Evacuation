import type { MissionSetupDefaults } from './deploy';
import { itemKg } from '../../data/load';
import { resourcesWeight } from '../../data/resources';
import type { MissionConfig } from '../../data/missions';
import { currentNode } from './reducer';
import { missionConfigFor } from './runMap';
import type { RunState, SoldierState } from './types';

export interface RunMission {
  mission: MissionConfig;
  seed: number;
  roster: SoldierState[];
  medkits: number;
  /** Shelter run (TASK 13): banked materials in loot and carry weight. */
  shelter: boolean;
  /** Weight of the pack brought along, medkits excluded (they are counted live). */
  packKg: number;
  /** Formation and gait chosen on the briefing (15b). */
  setup?: MissionSetupDefaults;
  /** Watchpost effect fixed at the expedition start (13d). */
  watchpost?: { delaySec: number; firstSmaller: number };
}

/**
 * What to load for the run's current mission (phase 'mission'). The same run state always gives the
 * same mission, so reloading the page mid-mission restarts it from the start with the same roster.
 */
export function runMission(run: RunState): RunMission | null {
  const node = currentNode(run);
  if (run.phase !== 'mission' || !node?.mission) return null;
  return {
    mission: missionConfigFor(node.mission),
    seed: node.mission.seed,
    roster: run.roster.map((s) => ({ ...s, ammo: { ...s.ammo } })),
    medkits: run.pack.resources.medkit,
    shelter: run.provisioned !== undefined,
    packKg: packKgOf(run),
    ...(run.missionSetup ? { setup: { ...run.missionSetup } } : {}),
    ...(run.provisioned?.effects ? { watchpost: { delaySec: run.provisioned.effects.reinforcementDelaySec, firstSmaller: run.provisioned.effects.firstGroupSmaller } } : {}),
  };
}

/** Spare ammo and items in the run pack (medkits are counted by the mission as they are used). */
export function packKgOf(run: RunState): number {
  const { medkit: _medkit, ...rest } = run.pack.resources;
  return resourcesWeight(rest) + run.pack.items.reduce((a, id) => a + itemKg(id), 0);
}
