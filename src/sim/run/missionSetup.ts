import type { MissionConfig } from '../../data/missions';
import { currentNode } from './reducer';
import { missionConfigFor } from './runMap';
import type { RunState, SoldierState } from './types';

export interface RunMission {
  mission: MissionConfig;
  seed: number;
  roster: SoldierState[];
  medkits: number;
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
  };
}
