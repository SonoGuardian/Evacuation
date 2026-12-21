import type { FireMode } from '../data/fireModes';
import type { FormationId } from '../data/formations';
import type { Gait } from '../data/noise';
import type { SimController } from './controller';
import type { Unit } from './unit';

// Settings as they will be once queued orders apply. Read-only helpers for input, HUD and render.

/**
 * A soldier's fire mode / gait as it will be once queued orders apply, so pressing a button
 * twice during pause keeps cycling (and the HUD shows the queued choice).
 */
export function effectiveFireMode(controller: SimController, unit: Unit): FireMode {
  let mode = unit.fireMode;
  for (const cmd of controller.pendingCommands) if (cmd.type === 'SetFireMode' && cmd.unitIds.includes(unit.id)) mode = cmd.mode;
  return mode;
}

export function effectiveGait(controller: SimController, unit: Unit): Gait {
  let gait = unit.gait;
  for (const cmd of controller.pendingCommands) if (cmd.type === 'SetGait' && cmd.unitIds.includes(unit.id)) gait = cmd.gait;
  return gait;
}

/** Squad formation as it will be once queued orders apply (the last queued SetFormation wins). */
export function effectiveFormation(controller: SimController): FormationId {
  let formation = controller.world.formation;
  for (const cmd of controller.pendingCommands) if (cmd.type === 'SetFormation') formation = cmd.formation;
  return formation;
}
