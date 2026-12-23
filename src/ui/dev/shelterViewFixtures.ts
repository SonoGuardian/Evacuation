import { BASE } from '../../data/base';
import { MODULE_IDS, MODULES, type ModuleId } from '../../data/modules';
import { applyBaseAction } from '../../sim/base/actions';
import { createBase } from '../../sim/base/base';
import { applyDevBaseAction } from '../../sim/base/dev';
import { stockCaps } from '../../sim/base/effects';
import type { BaseState } from '../../sim/base/types';
import { useSandboxBase } from '../base/baseStore';
import type { TimeOfDay, Weather } from '../base/shelterView';
import { SHELTER_DEV } from '../base/shelterViewPrefs';

/**
 * Cross-section view fixtures (TASK 14h): `?screen=shelter&fixture=fresh|mid|full|nearcap|locked|night|rain`.
 * Each one is a base plus a fixed surface, shown in the real shelter scene with an in-memory base
 * (nothing is written to the player's save).
 */
export interface ShelterViewFixture {
  base: BaseState;
  time: TimeOfDay;
  weather: Weather;
}

const rich = (b: BaseState): BaseState => ({ ...b, stock: { ...b.stock, scrap: 200, parts: 200, rations: 40, intel: 40 } });

function build(b: BaseState, plan: [ModuleId, number][]): BaseState {
  for (const [moduleId, level] of plan) {
    const slot = b.modules.filter((m) => typeof m.slot === 'number').length + 1;
    if (!MODULES[moduleId].core) b = applyBaseAction(rich(b), { type: 'Build', moduleId, slot });
    for (let l = 1; l < level; l++) b = applyBaseAction(rich(b), { type: 'Upgrade', moduleId });
  }
  return b;
}

function mid(): BaseState {
  const b = build(createBase('fixture-shelter'), [['workshop', 2], ['barracks', 1], ['pantry', 1], ['storage', 2]]);
  return { ...b, stock: { ...b.stock, scrap: 14, parts: 5, rations: 9, intel: 3 }, expansionPoints: 0 };
}

function full(): BaseState {
  let b = applyDevBaseAction(createBase('fixture-shelter'), { type: 'DevSetSlots', slots: BASE.maxSlots });
  const plan = MODULE_IDS.map((id) => [id, 3] as [ModuleId, number]);
  b = build(b, plan);
  return applyDevBaseAction(b, { type: 'DevSetStock', fill: 'full' });
}

function nearCap(): BaseState {
  const b = mid();
  const caps = stockCaps(b);
  return { ...b, stock: { ...b.stock, scrap: caps.scrap, parts: Math.floor(caps.parts * 0.9), rations: caps.rations } };
}

function locked(): BaseState {
  return { ...createBase('fixture-shelter'), expansionPoints: 1 };
}

const make = (base: () => BaseState, time: TimeOfDay = 'day', weather: Weather = 'clear') => () => ({ base: base(), time, weather });

export const SHELTER_VIEW_FIXTURES: Record<string, () => ShelterViewFixture> = {
  fresh: make(() => createBase('fixture-shelter')),
  mid: make(mid, 'dusk'),
  full: make(full),
  nearcap: make(nearCap),
  locked: make(locked),
  night: make(mid, 'night'),
  rain: make(mid, 'day', 'rain'),
};

/** Apply a view fixture by name: in-memory base + fixed surface. False if the name is not one. */
export function applyShelterViewFixture(name: string | null): boolean {
  const make = name ? SHELTER_VIEW_FIXTURES[name] : undefined;
  if (!make) return false;
  const f = make();
  useSandboxBase(f.base);
  SHELTER_DEV.time = f.time;
  SHELTER_DEV.weather = f.weather;
  return true;
}
