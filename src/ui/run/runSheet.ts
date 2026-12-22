import { t } from '../../i18n/en';
import { EQUIP_PHASES } from '../../sim/run/equip';
import { applyRunAction } from '../../sim/run/reducer';
import type { RunAction, RunState } from '../../sim/run/types';
import { type SheetData, openSoldierSheet } from '../sheets/soldierSheet';
import { nodeName } from '../viewmodels/runVM';

export type SheetDispatch = (a: RunAction | RunAction[]) => void;

/** Sheet data for a run: the roster (or the fallen, for the memorial). */
export function runSheetData(run: RunState, memorial: boolean): SheetData {
  const over = run.phase === 'won' || run.phase === 'lost';
  return {
    entries: memorial ? run.fallen.map((f) => ({ soldier: f.soldier, fallenAt: nodeName(run, f.nodeId) })) : run.roster.map((soldier) => ({ soldier })),
    armory: run.armory,
    reserve: run.reserve,
    equipBlocked: memorial || over ? t.soldier.sheet.locks.phase : EQUIP_PHASES.includes(run.phase) ? null : t.soldier.sheet.locks.phase,
  };
}

/**
 * Open the sheet over a run screen. The sheet keeps its own copy of the run, advanced with the same
 * pure reducer, and forwards every action to the run so the screen behind stays in step.
 */
export function openRunSheet(run: RunState, dispatch: SheetDispatch | null, soldierId: number, memorial = false): void {
  let local = run;
  const over = run.phase === 'won' || run.phase === 'lost';
  openSoldierSheet({
    mode: memorial ? 'memorial' : 'run',
    startId: soldierId,
    data: () => runSheetData(local, memorial),
    act:
      memorial || over || !dispatch
        ? undefined
        : (a) => {
            local = applyRunAction(local, a);
            dispatch(a);
          },
  });
}
