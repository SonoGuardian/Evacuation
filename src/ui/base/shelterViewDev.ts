import { BASE } from '../../data/base';
import { t } from '../../i18n/en';
import type { ShelterFx } from '../../render/shelter/fx';
import { applyDevBaseAction } from '../../sim/base/dev';
import type { BaseState } from '../../sim/base/types';
import { uiButton } from '../components/button';
import { el } from '../dom';
import { loadBase, saveBase } from './baseStore';
import type { TimeOfDay, Weather } from './shelterView';
import { SHELTER_DEV } from './shelterViewPrefs';

const TIMES: (TimeOfDay | undefined)[] = [undefined, 'day', 'dusk', 'night'];
const WEATHERS: (Weather | undefined)[] = [undefined, 'clear', 'rain', 'fog'];
const next = <T,>(list: T[], v: T): T => list[(list.indexOf(v) + 1) % list.length];

/**
 * Extra dev tools for the cross-section view (TASK 14h): slots, time of day, weather, the
 * departure and return moments, and the art fallback toggle. Cosmetic overrides are not saved.
 */
export function viewDevRow(base: BaseState, refresh: () => void, fx: () => ShelterFx | null): HTMLElement {
  const D = t.base.dev;
  const row = el('div', 'run-dev');
  const slots = next([...Array(BASE.maxSlots - BASE.startSlots + 1).keys()].map((i) => i + BASE.startSlots), base.slots);
  row.append(
    uiButton({
      label: D.setSlots(slots),
      onPress: () => {
        saveBase(applyDevBaseAction(loadBase().base, { type: 'DevSetSlots', slots }));
        refresh();
      },
    }).el,
    uiButton({
      label: D.time(SHELTER_DEV.time ?? D.auto),
      onPress: () => {
        SHELTER_DEV.time = next(TIMES, SHELTER_DEV.time);
        refresh();
      },
    }).el,
    uiButton({
      label: D.weather(SHELTER_DEV.weather ?? D.auto),
      onPress: () => {
        SHELTER_DEV.weather = next(WEATHERS, SHELTER_DEV.weather);
        refresh();
      },
    }).el,
    uiButton({ label: D.playDeparture, onPress: () => fx()?.departure({ figures: 4, heavy: true }, () => undefined) }).el,
    uiButton({
      label: D.playReturn,
      onPress: () => fx()?.arrival({ outcome: 'won', group: 3, crates: 3, outside: true, glowNextCell: true }, null, () => undefined),
    }).el,
    uiButton({
      label: D.fallbackArt(SHELTER_DEV.fallbackArt),
      onPress: () => {
        SHELTER_DEV.fallbackArt = !SHELTER_DEV.fallbackArt;
        refresh();
      },
    }).el,
  );
  return row;
}
