import type { RoleId } from '../data/roles';
import type { TilePos, Vec2 } from './types';

/** How a unit behaves when it has no move order. HoldPosition is a stub until combat exists. */
export type Stance = 'normal' | 'hold';

/**
 * A soldier in the simulation. Plain data only (JSON-serializable).
 * Selection is NOT stored here: it is UI state owned by src/input/.
 */
export interface Unit {
  id: number;
  /** Reference to the SoldierDef in src/data/soldiers.ts (name, callsign). */
  soldierId: string;
  roleId: RoleId;
  hp: number;
  /** Tiles per second, copied from the role when the unit is created. */
  moveSpeed: number;
  pos: Vec2;
  /** Remaining tiles to walk through, next one first. Empty when idle. */
  path: TilePos[];
  /** Final destination of the current move order, or null when idle. */
  moveTarget: TilePos | null;
  stance: Stance;
}
