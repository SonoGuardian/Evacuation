import type { RunAction, RunState } from '../../sim/run/types';
import type { InvModel, Move } from '../inventory/model';
import { runModel } from '../inventory/runModel';
import { openGear } from './gearScreen';

/** A run model that remembers the reducer actions of every accepted move (undo drops them with the model). */
export interface LoggedModel extends InvModel {
  log(): readonly RunAction[];
}

export function loggedRunModel(run: RunState, log: readonly RunAction[] = []): LoggedModel {
  const m = runModel(run);
  const wrap = (inner: ReturnType<typeof runModel>, acts: readonly RunAction[]): LoggedModel => ({
    ...inner,
    log: () => acts,
    apply(move: Move): InvModel {
      if (!inner.check(move).ok) return wrap(inner, acts);
      return wrap(inner.apply(move) as ReturnType<typeof runModel>, [...acts, ...inner.actionsFor(move)]);
    },
  });
  return wrap(m, log);
}

/**
 * Gear screen in transfer mode during a run (TASK 15e): Briefing and the run map. No base storage.
 * On close the accepted moves are sent as run actions (the briefing adds them to its draft).
 */
export function openRunGear(run: RunState, soldierId: number, send: (a: RunAction) => void, readOnly = false): void {
  const index = Math.max(0, run.roster.findIndex((s) => s.id === soldierId));
  openGear({
    model: loggedRunModel(run),
    index,
    readOnly,
    done: (m) => {
      for (const a of (m as LoggedModel).log()) send(a);
    },
  });
}
