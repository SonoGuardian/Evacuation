import { bankMissionLoot } from '../../sim/base/bank';
import { settleRun } from '../../sim/base/settle';
import type { RunState } from '../../sim/run/types';
import { loadBase, saveBase } from './baseStore';

/**
 * Keeps the shelter in step with a shelter run (TASK 13f), after every run action: banked materials
 * of a successful mission go to the stock at once (BankMissionLoot), and a finished run is settled
 * (SettleRun). Both are idempotent, so calling this again changes nothing. Runs without a base pass.
 */
export function syncShelter(run: RunState): RunState {
  if (!run.provisioned) return run;
  let next = run;
  const banked = bankMissionLoot(loadBase().base, next);
  if (banked) {
    saveBase(banked.base);
    next = banked.run;
  }
  const settled = settleRun(loadBase().base, next);
  if (settled) {
    saveBase(settled.base);
    next = settled.run;
  }
  return next;
}
