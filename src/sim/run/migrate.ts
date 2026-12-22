import { RUN } from '../../data/run';
import { MAX_UTILITY_SLOTS } from '../../data/ranks';
import { generateLook } from '../look';
import { emptyRecord } from './record';
import { refreshMaxHp } from './roster';
import { defaultEquipment, rollAttributes, rollBackground } from './soldierGen';
import type { RunState, SoldierState } from './types';

/**
 * Bring a saved run up to the current save version instead of discarding it. Deterministic and
 * idempotent: migrating a current save returns an equal run. Unknown shapes return null.
 * - TASK 10d (v2): a missing `look` is derived from the run seed and soldier id.
 * - TASK 11a (v2 -> v3): rolled attributes, seeded background, rank 0, no XP, no traits (they were not
 *   rolled when the soldier joined, so none are invented), default equipment, a record seeded with the
 *   old kill and mission counts; the run gets an empty armory.
 */
export function migrateRun(raw: unknown): RunState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Omit<Partial<RunState>, 'version'> & { version?: number };
  if (!Array.isArray(r.roster) || !Array.isArray(r.map) || typeof r.seed !== 'string') return null;
  if (r.version !== 2 && r.version !== RUN.saveVersion) return null;
  const seed = r.seed;
  return {
    ...(r as RunState),
    version: RUN.saveVersion,
    armory: Array.isArray(r.armory) ? r.armory : [],
    roster: r.roster.map((s) => migrateSoldier(s, seed)),
    fallen: (r.fallen ?? []).map((f) => ({ ...f, soldier: migrateSoldier(f.soldier, seed) })),
  };
}

function migrateSoldier(s: Partial<SoldierState> & Pick<SoldierState, 'id' | 'role'>, seed: string): SoldierState {
  const equipment = s.equipment ?? defaultEquipment(s.role);
  const utility = [...equipment.utility];
  while (utility.length < MAX_UTILITY_SLOTS) utility.push(null);
  const out: SoldierState = {
    ...(s as SoldierState),
    look: s.look ?? generateLook(seed, s.id),
    attributes: s.attributes ?? rollAttributes(seed, s.id, s.role),
    rank: s.rank ?? 0,
    xp: s.xp ?? 0,
    traits: s.traits ?? [],
    equipment: { ...equipment, utility },
    record: s.record ?? { ...emptyRecord(), missions: s.missions ?? 0, kills: s.kills ?? 0 },
    background: s.background ?? rollBackground(seed, s.id, s.role),
  };
  return s.attributes ? out : refreshMaxHp(out);
}
