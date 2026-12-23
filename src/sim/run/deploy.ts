import type { FormationId } from '../../data/formations';
import type { Gait } from '../../data/noise';
import { ammoResource, type Resources } from '../../data/resources';
import { getWeapon } from '../../data/weapons';
import { EQUIP_PHASES } from './equip';
import { weaponOf } from './roster';
import type { RunAction, RunState } from './types';

/** Squad-level settings applied when a mission loads (TASK 15b); absent = the game defaults. */
export interface MissionSetupDefaults {
  formation: FormationId;
  gait: Gait;
}

/** Briefing edits that Deploy commits (TASK 15b). Only existing run actions: no new rules. */
export type DeployMove = Extract<RunAction, { type: 'SetFireMode' | 'ShiftMags' | 'Equip' | 'Unequip' | 'RenameSoldier' }>;

/**
 * Deploy (TASK 15b): the briefing draft in one reducer call. Every move goes through the normal
 * reducer (a move it refuses is skipped), then the squad-level defaults are stored for the mission
 * and StartMission runs. Only from the briefing phase.
 */
export function deploy(
  run: RunState,
  moves: readonly DeployMove[],
  setup: MissionSetupDefaults | undefined,
  apply: (run: RunState, action: RunAction) => RunState,
): RunState {
  if (run.phase !== 'briefing') return run;
  let next = run;
  for (const m of moves) next = apply(next, m);
  next = setup ? { ...next, missionSetup: { ...setup } } : next;
  return apply(next, { type: 'StartMission' });
}

/** Move spare magazines between a soldier and the pack (13e). delta > 0 = to the soldier. */
export function shiftMags(run: RunState, soldierId: number, delta: number): RunState {
  const s = run.roster.find((x) => x.id === soldierId);
  if (!s || !EQUIP_PHASES.includes(run.phase) || !Number.isInteger(delta) || delta === 0) return run;
  const id = ammoResource(weaponOf(s));
  const cap = getWeapon(weaponOf(s)).spareMagazines;
  const spare = s.ammo.spare + delta;
  const pack = run.pack.resources[id] - delta;
  if (spare < 0 || spare > cap || pack < 0) return run;
  const resources: Resources = { ...run.pack.resources, [id]: pack };
  return {
    ...run,
    roster: run.roster.map((x) => (x.id === soldierId ? { ...x, ammo: { ...x.ammo, spare } } : x)),
    pack: { ...run.pack, resources },
  };
}
