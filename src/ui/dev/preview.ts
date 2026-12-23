import type { RunAction, RunState } from '../../sim/run/types';
import { createMainMenu } from '../mainMenu';
import { toast } from '../components/toast';
import { campScreen, cacheScreen, resultScreen } from '../run/phaseScreens';
import { runEndScreen } from '../run/runEndScreen';
import { runMapScreen } from '../run/runMapScreen';
import { briefingScreen } from '../briefing/briefingScreen';
import { openRunSheet } from '../run/runSheet';
import { veteranRun } from './runFixtures';
import { RUN_FIXTURES } from './runFixtures';
import { MISSION_FIXTURES, type MissionFixture } from './missionFixtures';
import { missionEndScreen } from '../missionEnd/missionEndScreen';
import { artBoard } from './artBoard';
import { unitBoard } from './unitBoard';
import { shelterBoard } from './shelterBoard';
import { debriefFixture, shelterFixture } from './shelterFixtures';
import { showShelter } from '../base/shelterHub';
import { openStorage } from '../base/storageScreen';
import { useSandboxBase } from '../base/baseStore';
import { storageFixture } from './storageFixtures';
import { gearFixture } from './gearFixtures';
import { openPrepGear } from '../gear/prepGear';
import { showProvision } from '../base/provisionScreen';

/**
 * Dev preview route: `?screen=<name>&fixture=<name>` renders one screen with fixture data, no game.
 * Buttons only show a toast with the action they would dispatch.
 */
type Render = (root: HTMLElement, fixture: string | null) => boolean;

const noop = (what: string) => () => toast(`Preview: ${what}`);
const dispatch = (a: RunAction | RunAction[]) => toast(`Preview: ${(Array.isArray(a) ? a : [a]).map((x) => x.type).join(' + ')}`);

function runScreen(build: (run: RunState) => HTMLElement, fallback: keyof typeof RUN_FIXTURES): Render {
  return (root, fixture) => {
    const key = (fixture && fixture in RUN_FIXTURES ? fixture : fallback) as keyof typeof RUN_FIXTURES;
    root.replaceChildren(build(RUN_FIXTURES[key]()));
    return true;
  };
}

export const PREVIEW_SCREENS: Record<string, Render> = {
  artboard: (root) => {
    artBoard(root);
    return true;
  },
  unitboard: (root) => {
    unitBoard(root);
    return true;
  },
  shelterboard: (root) => {
    shelterBoard(root);
    return true;
  },
  missionEnd: (root, fixture) => {
    const key = (fixture && fixture in MISSION_FIXTURES ? fixture : 'success') as MissionFixture;
    const input = MISSION_FIXTURES[key]();
    const run = input.run !== null;
    root.replaceChildren(
      missionEndScreen(input, {
        primary: { label: run ? 'Continue' : 'Main menu', onPress: noop('primary') },
        secondary: run ? [] : [{ label: 'Retry', onPress: noop('retry') }],
      }),
    );
    return true;
  },
  menu: (root) => {
    root.replaceChildren(
      createMainMenu(12345, {
        single: noop('single mission'),
        shelter: noop('shelter'),
        continueRun: noop('continue run'),
        savedRun: RUN_FIXTURES.runMap(),
        discarded: false,
      }),
    );
    return true;
  },
  runMap: runScreen((run) => runMapScreen(run, RUN_FIXTURES.briefing(), dispatch, noop('menu')), 'runMap'),
  briefing: runScreen((run) => briefingScreen(run, dispatch), 'briefing'),
  result: runScreen((run) => resultScreen(run, null, dispatch), 'result'),
  camp: runScreen((run) => campScreen(run, null, dispatch), 'camp'),
  cache: runScreen((run) => cacheScreen(run, null, dispatch), 'cache'),
  /** Character sheet over the run map: `fixture=veteran` (rank 3, gear, armory) or `memorial`. */
  sheet: (root, fixture) => {
    const base = fixture === 'memorial' ? RUN_FIXTURES['runEnd-won']() : RUN_FIXTURES.runMap();
    const run = fixture === 'veteran' ? veteranRun(base) : base;
    root.replaceChildren(runMapScreen(run, null, dispatch, noop('menu')));
    const id = fixture === 'memorial' ? run.fallen[0]?.soldier.id : run.roster[0].id;
    if (id !== undefined) openRunSheet(run, (a) => dispatch(a), id, fixture === 'memorial');
    return true;
  },
  /** Shelter hub (TASK 13g): `fixture=start` or `built`. Read-only. */
  storage: (root, fixture) => {
    const base = storageFixture(fixture);
    useSandboxBase(base);
    showShelter({ root, menu: noop('menu'), prepare: noop('prepare'), runActive: false, preview: base });
    openStorage({ base: () => base, dispatch: () => false });
    return true;
  },
  gear: (root, fixture) => {
    const fx = gearFixture(fixture);
    let base = fx.base;
    let plan = fx.plan;
    useSandboxBase(base);
    showShelter({ root, menu: noop('menu'), prepare: noop('prepare'), runActive: false, preview: base });
    openPrepGear({ base: () => base, setBase: (b) => (base = b), plan: () => plan, setPlan: (p) => (plan = p) }, 0);
    return true;
  },
  shelter: (root, fixture) => {
    showShelter({ root, menu: noop('menu'), prepare: noop('prepare'), runActive: false, preview: shelterFixture(fixture) });
    return true;
  },
  provision: (root, fixture) => {
    showProvision({ root, cancel: noop('cancel'), started: noop('start'), runSeed: () => 'preview-run', preview: shelterFixture(fixture) });
    return true;
  },
  debrief: (root, fixture) => {
    root.replaceChildren(runEndScreen(debriefFixture(fixture), { newRun: noop('new run'), sameSeed: noop('same seed'), menu: noop('menu'), shelter: noop('shelter') }));
    return true;
  },
  runEnd: (root, fixture) => {
    const run = fixture === 'lost' ? RUN_FIXTURES['runEnd-lost']() : RUN_FIXTURES['runEnd-won']();
    root.replaceChildren(runEndScreen(run, { newRun: noop('new run'), sameSeed: noop('same seed'), menu: noop('menu') }));
    return true;
  },
};

/** Renders the preview if the URL asks for one; returns false otherwise. */
export function renderPreview(root: HTMLElement, params: URLSearchParams): boolean {
  const screen = params.get('screen');
  const render = screen ? PREVIEW_SCREENS[screen] : undefined;
  if (!render) return false;
  document.documentElement.classList.add('preview');
  return render(root, params.get('fixture'));
}
