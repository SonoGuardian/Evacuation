import { runMission, type RunMission } from '../../sim/run/missionSetup';
import { createRun } from '../../sim/run/reducer';
import type { RunAction, RunState } from '../../sim/run/types';
import { campScreen, cacheScreen, briefingScreen, resultScreen } from './phaseScreens';
import { runEndScreen } from './runEndScreen';
import { runMapScreen } from './runMapScreen';
import { RunStore } from './runStore';

export interface RunFlowHost {
  /** Where run screens are drawn (full-screen DOM layer). */
  root: HTMLElement;
  /** Load a mission for the run; call `done` with nothing when the mission ends (see App). */
  playMission: (m: RunMission, store: RunStore, back: () => void) => void;
  showMenu: () => void;
  newRunSeed: () => string;
}

/** Shows the screen for the run's phase and starts missions. Only dispatches actions. */
export class RunFlow {
  private readonly store: RunStore;

  constructor(
    private readonly host: RunFlowHost,
    run: RunState,
  ) {
    this.store = new RunStore(run);
  }

  static start(host: RunFlowHost, seed: string): RunFlow {
    return new RunFlow(host, createRun(seed));
  }

  show(): void {
    const run = this.store.run;
    const dispatch = (a: RunAction) => {
      this.store.dispatch(a);
      this.show();
    };
    const root = this.host.root;
    root.scrollTop = 0;
    switch (run.phase) {
      case 'map':
        root.replaceChildren(runMapScreen(run, dispatch, this.host.showMenu));
        break;
      case 'briefing':
        root.replaceChildren(briefingScreen(run, dispatch));
        break;
      case 'result':
        root.replaceChildren(resultScreen(run, dispatch));
        break;
      case 'camp':
        root.replaceChildren(campScreen(run, dispatch));
        break;
      case 'cache':
        root.replaceChildren(cacheScreen(run, dispatch));
        break;
      case 'won':
      case 'lost':
        root.replaceChildren(
          runEndScreen(run, {
            newRun: () => RunFlow.start(this.host, this.host.newRunSeed()).show(),
            menu: this.host.showMenu,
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
