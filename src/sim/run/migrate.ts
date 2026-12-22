import { RUN } from '../../data/run';
import { generateLook } from '../look';
import type { RunState, SoldierState } from './types';

/**
 * Bring a saved run up to date instead of discarding it. TASK 10d: soldiers without a `look` get one
 * derived from the run seed and their id (rescued survivors, unknown here, get military looks; it only
 * changes their clothes). Deterministic and idempotent. Unknown shapes return null.
 */
export function migrateRun(raw: unknown): RunState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Omit<Partial<RunState>, 'version'> & { version?: number };
  if (r.version !== RUN.saveVersion || !Array.isArray(r.roster) || !Array.isArray(r.map) || typeof r.seed !== 'string') return null;
  const seed = r.seed;
  const fix = (s: SoldierState): SoldierState => (s.look ? s : { ...s, look: generateLook(seed, s.id) });
  return { ...(r as RunState), roster: r.roster.map(fix), fallen: (r.fallen ?? []).map((f) => ({ ...f, soldier: fix(f.soldier) })) };
}
