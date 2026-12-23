import { t } from '../../i18n/en';
import { EQUIP_PHASES } from '../../sim/run/equip';
import { applyRunAction } from '../../sim/run/reducer';
import { otherCallsigns } from '../../sim/run/rename';
import { openRenameSheet } from '../sheets/renameSheet';
import type { RunAction, RunState } from '../../sim/run/types';
import { type SheetData, openSoldierSheet } from '../sheets/soldierSheet';
import { nodeName } from '../viewmodels/runVM';

export type SheetDispatch = (a: RunAction | RunAction[]) => void;

/** Sheet data for a run: the roster (or the fallen, for the memorial). */
export function runSheetData(run: RunState, memorial: boolean): SheetData {
  const over = run.phase === 'won' || run.phase === 'lost';
  return {
    entries: memorial ? run.fallen.map((f) => ({ soldier: f.soldier, fallenAt: nodeName(run, f.nodeId) })) : run.roster.map((soldier) => ({ soldier })),
    armory: run.pack.items,
    reserve: run.pack.resources,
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
    rename:
      memorial || !dispatch || !canRename(run)
        ? undefined
        : (id, done) =>
            openRunRename(local, id, (a) => {
              local = applyRunAction(local, a);
              dispatch(a);
              done();
            }),
  });
}

/** Can callsigns change on this run screen (TASK 12d)? Not during a mission or its result. */
export function canRename(run: RunState): boolean {
  return run.phase !== 'mission' && run.phase !== 'result';
}

/** Open the rename sheet for a living soldier of the run; `send` gets the RenameSoldier action. */
export function openRunRename(run: RunState, soldierId: number, send: (a: RunAction) => void): void {
  const s = run.roster.find((x) => x.id === soldierId);
  if (!s) return;
  openRenameSheet({
    current: s.callsign,
    original: s.defaultCallsign ?? s.callsign,
    others: otherCallsigns(run, soldierId),
    onSave: (callsign) => send({ type: 'RenameSoldier', soldierId, callsign }),
  });
}
