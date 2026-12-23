import { loadSquadPrefs } from '../squadPrefs';
import { applySquadTheme } from '../squadTheme';
import { squadIdentity } from '../../sim/run/squadIdentity';
import { runMission, type RunMission } from '../../sim/run/missionSetup';
import { createRun } from '../../sim/run/reducer';
import type { RunAction, RunState } from '../../sim/run/types';
import { campScreen, cacheScreen, resultScreen } from './phaseScreens';
import { runEndScreen } from './runEndScreen';
import { runMapScreen } from './runMapScreen';
import { RunStore } from './runStore';
import { type BriefingHooks, briefingScreen } from '../briefing/briefingScreen';

export interface RunFlowHost {
  /** Where run screens are drawn (full-screen DOM layer). */
  root: HTMLElement;
  /** Load a mission for the run; call `done` with nothing when the mission ends (see App). */
  playMission: (m: RunMission, store: RunStore, back: () => void) => void;
  showMenu: () => void;
  newRunSeed: () => string;
  /** The shelter hub (TASK 13g). */
  showShelter?: () => void;
  /** Gear screen and readiness for the Briefing (TASK 15e/15f). */
  briefing?: BriefingHooks;
  /** Shelter return animation before the debrief (TASK 14e); calls `done` when finished or skipped. */
  playReturn?: (run: RunState, done: () => void) => void;
}

/** Shows the screen for the run's phase and starts missions. Only dispatches actions. */
export class RunFlow {
  private readonly store: RunStore;
  /** The run as the previous screen showed it (for "changes since last screen"). */
  private shown: RunState | null = null;
  /** The return animation plays once per debrief on this page. */
  private returnPlayed = false;

  constructor(
    private readonly host: RunFlowHost,
    run: RunState,
  ) {
    this.store = new RunStore(run);
  }

  static start(host: RunFlowHost, seed: string): RunFlow {
    return new RunFlow(host, createRun(seed, loadSquadPrefs().callsigns, loadSquadPrefs().squad));
  }

  show(): void {
    const run = this.store.run;
    applySquadTheme(squadIdentity(run).colorId);
    const prev = this.shown;
    this.shown = run;
    const dispatch = (a: RunAction | RunAction[]) => {
      for (const action of Array.isArray(a) ? a : [a]) this.store.dispatch(action);
      this.show();
    };
    const root = this.host.root;
    root.scrollTop = 0;
    switch (run.phase) {
      case 'map':
        root.replaceChildren(runMapScreen(run, prev, dispatch, this.host.showMenu));
        break;
      case 'briefing':
        root.replaceChildren(briefingScreen(run, dispatch, this.host.briefing));
        break;
      case 'result':
        root.replaceChildren(resultScreen(run, prev, dispatch));
        break;
      case 'camp':
        root.replaceChildren(campScreen(run, prev, dispatch));
        break;
      case 'cache':
        root.replaceChildren(cacheScreen(run, prev, dispatch));
        break;
      case 'won':
      case 'lost':
        if (run.settlement && this.host.playReturn && !this.returnPlayed) {
          this.returnPlayed = true;
          this.shown = prev;
          this.host.playReturn(run, () => this.show());
          return;
        }
        root.replaceChildren(
          runEndScreen(run, {
            newRun: () => RunFlow.start(this.host, this.host.newRunSeed()).show(),
            sameSeed: () => RunFlow.start(this.host, run.seed).show(),
            menu: this.host.showMenu,
            shelter: this.host.showShelter,
          }),
        );
        break;
      case 'mission': {
        // Also the resume path: a saved run in 'mission' restarts that mission from the start.
        const m = runMission(run);
        if (!m) return;
        root.replaceChildren();
        this.host.playMission(m, this.store, () => this.show());
        break;
      }
    }
  }
}
