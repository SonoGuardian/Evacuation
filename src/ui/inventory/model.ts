import type { DollSlotId } from '../../data/equipmentSlots';
import type { ItemId } from '../../data/items';
import type { LoadLevel } from '../../data/load';
import type { ResourceId, Resources } from '../../data/resources';
import type { SoldierState } from '../../sim/run/types';

/**
 * Inventory model for the gear and storage editors (TASK 15c). Two implementations: Prepare
 * expedition (an ExpeditionPlan against the base stock) and a run between missions (the run
 * state). Every check only mirrors the sim's rules (TASK 11/13); applying a move goes through the
 * sim's own functions (planEquip, checkPlan, the run reducer).
 */
export type Loc = { kind: 'base' } | { kind: 'squad' } | { kind: 'soldier'; index: number } | { kind: 'slot'; index: number; slot: DollSlotId };
export type Entry = { kind: 'res'; id: ResourceId } | { kind: 'item'; id: ItemId };

export interface Move {
  entry: Entry;
  from: Loc;
  to: Loc;
  amount: number;
}

export interface MoveCheck {
  ok: boolean;
  reason?: string;
  /** Change of the squad's carried weight if the move happens (kg, + = heavier). */
  deltaKg: number;
}

export interface SquadLoad {
  kg: number;
  cap: number;
  fraction: number;
  level: LoadLevel;
  soldiers: { kg: number; cap: number }[];
}

export interface InvModel {
  readonly context: 'prepare' | 'run';
  soldiers(): readonly SoldierState[];
  /** Spare magazines a soldier carries. */
  spare(index: number): number;
  squadResources(): Partial<Resources>;
  squadItems(): readonly ItemId[];
  /** What is left in the base (stock minus the plan); null during a run. */
  baseResources(): Resources | null;
  baseItems(): readonly ItemId[] | null;
  load(): SquadLoad;
  check(move: Move): MoveCheck;
  /** The model after the move, or this model when the move is refused. */
  apply(move: Move): InvModel;
}

export function sameLoc(a: Loc, b: Loc): boolean {
  return a.kind === b.kind && (a.kind !== 'soldier' || a.index === (b as typeof a).index) && (a.kind !== 'slot' || (a.index === (b as typeof a).index && a.slot === (b as typeof a).slot));
}

export const kgText = (kg: number): string => (Math.round(kg * 10) / 10).toFixed(1);
