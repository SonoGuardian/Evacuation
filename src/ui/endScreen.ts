import { t } from '../i18n/en';
import type { RunState } from '../sim/run/types';
import type { World } from '../sim/world';
import { type MissionEndActions, missionEndScreen } from './missionEnd/missionEndScreen';
import { missionEndInputFromWorld } from './viewmodels/fromWorld';

export interface EndScreenActions {
  /** Shown in the report and copied summary. */
  missionName: string;
  restart: () => void;
  menu: () => void;
  /** Run mode: the only way on (no restart, no quit). */
  continueRun?: () => void;
  /** Run mode: the run as it was when the mission started (rewards preview). */
  run?: RunState;
}

/**
 * The mission end screen for a finished world. Run mode: one primary action (Continue, or
 * "View run summary" after a wipe). Single mission: Main menu after a success, Retry after a loss.
 */
export function createEndScreen(world: World, a: EndScreenActions): HTMLElement {
  const failed = world.outcome === 'failed';
  const A = t.report.actions;
  const retry = { label: A.retry, onPress: a.restart };
  const menu = { label: A.menu, onPress: a.menu };
  const actions: MissionEndActions = a.continueRun
    ? { primary: { label: failed ? A.viewRunSummary : A.continue, onPress: a.continueRun }, secondary: [] }
    : { primary: failed ? retry : menu, secondary: [failed ? menu : retry] };
  return missionEndScreen(missionEndInputFromWorld(world, a.missionName, a.run ?? null), actions);
}
