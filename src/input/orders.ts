import { holdPosition, moveTo } from '../sim/commands';
import type { SimController } from '../sim/controller';
import type { TilePos } from '../sim/types';
import type { Selection } from './selection';

/** The single place where player intent becomes Commands. Mouse, touch, keys and HUD all call these. */
export function orderMove(controller: SimController, selection: Selection, target: TilePos): boolean {
  const ids = selection.list;
  if (ids.length === 0) return false;
  controller.issue(moveTo(ids, target));
  return true;
}

export function orderHold(controller: SimController, selection: Selection): boolean {
  const ids = selection.list;
  if (ids.length === 0) return false;
  controller.issue(holdPosition(ids));
  return true;
}

export function selectAll(controller: SimController, selection: Selection): void {
  selection.set(controller.world.units.filter((u) => u.hp > 0).map((u) => u.id));
}
