import type { SoldierDef } from '../../data/soldiers';
import { validateCallsign } from './naming';
import type { RunState } from './types';

/** Run phases where a callsign may change (TASK 12d): not while a mission or its result is up. */
const RENAME_BLOCKED: readonly RunState['phase'][] = ['mission', 'result'];

/** Everyone's callsign but this soldier's, the fallen included (callsigns stay unique for good). */
export function otherCallsigns(run: RunState, soldierId: number): string[] {
  return [...run.roster, ...run.fallen.map((f) => f.soldier)].filter((s) => s.id !== soldierId).map((s) => s.callsign);
}

/** RenameSoldier: living soldiers only, valid name only; logs that a rename happened, not the name. */
export function renameSoldier(run: RunState, soldierId: number, input: string): RunState {
  if (RENAME_BLOCKED.includes(run.phase)) return run;
  const s = run.roster.find((x) => x.id === soldierId);
  if (!s) return run;
  const check = validateCallsign(input, otherCallsigns(run, soldierId));
  if (!check.ok || check.value === s.callsign) return run;
  const defaultCallsign = s.defaultCallsign ?? s.callsign;
  const renamed = { ...s, callsign: check.value, defaultCallsign };
  return { ...run, roster: run.roster.map((x) => (x.id === soldierId ? renamed : x)), log: [...run.log, { type: 'rename' }] };
}

/**
 * Callsign overrides by soldier def id (single-mission squad prefs, TASK 12d). Invalid or duplicate
 * overrides are ignored, so a bad stored value can never break the squad.
 */
export function applyCallsigns(squad: readonly SoldierDef[], callsigns: Readonly<Record<string, string>>): SoldierDef[] {
  const out = squad.map((d) => ({ ...d }));
  for (const d of out) {
    const want = callsigns[d.id];
    if (typeof want !== 'string') continue;
    const check = validateCallsign(want, out.filter((o) => o !== d).map((o) => o.callsign));
    if (check.ok) d.callsign = check.value;
  }
  return out;
}
