import { t } from '../../i18n/en';
import { shouldAnimate } from '../../render/shelter/ambientMath';
import { shelterArt } from '../../render/shelter/shelterArt';
import { DISPLAY_PREFS } from '../../render/displayPrefs';
import type { ModuleId } from '../../data/modules';
import type { RunState } from '../../sim/run/types';
import { loadUiSettings } from '../settings';
import { loadBase } from './baseStore';
import { departureParams, returnParams } from './shelterFxPlan';
import type { ShelterSceneControl } from './shelterScreen';
import { buildShelterView } from './shelterView';
import { SHELTER_DEV, viewCtx } from './shelterViewPrefs';

/**
 * Departure and return (TASK 14e): the shelter scene alone (no chrome), one short skippable moment,
 * then `done`. With animations off `done` runs at once. Nothing here changes the base or the run.
 */
function moment(control: ShelterSceneControl, root: HTMLElement, play: (fx: import('../../render/shelter/fx').ShelterFx, view: ReturnType<typeof buildShelterView>, finish: () => void) => void, done: () => void): void {
  const view = buildShelterView(loadBase().base, viewCtx());
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    // Leave the scene's own update first, then hand over.
    window.setTimeout(() => {
      control.stop();
      done();
    }, 0);
  };
  root.replaceChildren();
  control.start({
    view: () => view,
    version: () => 1,
    selected: () => null,
    insets: () => ({ top: 0, bottom: 0 }),
    names: (id) => t.base.modules[id as ModuleId]?.name ?? id,
    animate: () => shouldAnimate({ shelterAnimations: loadUiSettings().shelterAnimations, reduceMotion: DISPLAY_PREFS.reduceMotion }),
    art: () => shelterArt(SHELTER_DEV.fallbackArt),
    onCell: () => undefined,
    onHatch: () => undefined,
    onBadge: () => undefined,
    ready: (fx) => play(fx, view, finish),
  });
}

/** The squad climbs the shaft and leaves through the hatch, then the run screen opens. */
export function playDeparture(control: ShelterSceneControl, root: HTMLElement, run: RunState, done: () => void): void {
  moment(control, root, (fx, _view, finish) => fx.departure(departureParams(run), finish), done);
}

/** Winners come home with crates, a retreat is a smaller group, a loss is an empty hatch. */
export function playReturn(control: ShelterSceneControl, root: HTMLElement, run: RunState, done: () => void): void {
  const summary = run.settlement;
  if (!summary) return done();
  const survivors = run.roster.filter((s) => s.hp > 0).length;
  const params = returnParams(summary, survivors);
  moment(control, root, (fx, view, finish) => fx.arrival(params, params.glowNextCell ? (view.expansion?.cellId ?? null) : null, finish), done);
}
