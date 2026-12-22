import { DEFAULT_SQUAD_COLOR, SQUAD_COLORS } from '../../data/squadColors';
import { DEFAULT_SQUAD_NAME } from '../../data/naming';
import { validateSquadName } from './naming';
import type { RunState, SquadIdentity } from './types';

/** The run's squad name and colour, with defaults for older saves (TASK 12e). */
export function squadIdentity(run: Pick<RunState, 'squad'>): SquadIdentity {
  return cleanIdentity(run.squad ?? {});
}

/** Valid name and known colour, else the defaults. */
export function cleanIdentity(s: Partial<SquadIdentity>): SquadIdentity {
  const name = s.name === undefined ? null : validateSquadName(s.name);
  return {
    name: name?.ok ? name.value : DEFAULT_SQUAD_NAME,
    colorId: SQUAD_COLORS.some((c) => c.id === s.colorId) ? (s.colorId as string) : DEFAULT_SQUAD_COLOR,
  };
}

/** SetSquadIdentity: invalid parts are ignored, the rest applies; allowed in every phase. */
export function setSquadIdentity(run: RunState, change: { name?: string; colorId?: string }): RunState {
  const cur = squadIdentity(run);
  const name = change.name === undefined ? null : validateSquadName(change.name);
  const next: SquadIdentity = {
    name: name?.ok ? name.value : cur.name,
    colorId: change.colorId !== undefined && SQUAD_COLORS.some((c) => c.id === change.colorId) ? change.colorId : cur.colorId,
  };
  return next.name === cur.name && next.colorId === cur.colorId && run.squad ? run : { ...run, squad: next };
}
