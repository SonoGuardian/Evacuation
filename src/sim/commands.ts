import type { TilePos } from './types';

/**
 * Every player action is a Command. Input code builds these and hands them to the
 * SimController; only the sim applies them. Future: UseAbility, Retreat.
 */
export type Command = MoveToCommand | HoldPositionCommand | FocusFireCommand;

export interface MoveToCommand {
  type: 'MoveTo';
  unitIds: number[];
  target: TilePos;
}

/** Stub: stops movement and marks the units as holding. */
export interface HoldPositionCommand {
  type: 'HoldPosition';
  unitIds: number[];
}

/** Make the units prefer this enemy whenever they can see it and it is in range. */
export interface FocusFireCommand {
  type: 'FocusFire';
  unitIds: number[];
  targetId: number;
}

export function moveTo(unitIds: readonly number[], target: TilePos): MoveToCommand {
  return { type: 'MoveTo', unitIds: [...unitIds], target: { x: target.x, y: target.y } };
}

export function holdPosition(unitIds: readonly number[]): HoldPositionCommand {
  return { type: 'HoldPosition', unitIds: [...unitIds] };
}

export function focusFire(unitIds: readonly number[], targetId: number): FocusFireCommand {
  return { type: 'FocusFire', unitIds: [...unitIds], targetId };
}
