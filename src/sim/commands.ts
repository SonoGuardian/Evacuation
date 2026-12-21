import type { TilePos } from './types';

/**
 * Every player action is a Command. Input code builds these and hands them to the
 * SimController; only the sim applies them. Future: FocusFire, UseAbility, Retreat.
 */
export type Command = MoveToCommand | HoldPositionCommand;

export interface MoveToCommand {
  type: 'MoveTo';
  unitIds: number[];
  target: TilePos;
}

/** Stub: stops movement and marks the units as holding. Real behaviour arrives with combat. */
export interface HoldPositionCommand {
  type: 'HoldPosition';
  unitIds: number[];
}

export function moveTo(unitIds: readonly number[], target: TilePos): MoveToCommand {
  return { type: 'MoveTo', unitIds: [...unitIds], target: { x: target.x, y: target.y } };
}

export function holdPosition(unitIds: readonly number[]): HoldPositionCommand {
  return { type: 'HoldPosition', unitIds: [...unitIds] };
}
