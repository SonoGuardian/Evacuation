import type { ResourceId } from '../data/resources';
import type { FireMode } from '../data/fireModes';
import type { FormationId } from '../data/formations';
import type { Gait } from '../data/noise';
import type { ZombieTypeId } from '../data/zombies';
import type { TilePos } from './types';

/**
 * Every player action is a Command. Input code builds these and hands them to the
 * SimController; only the sim applies them. Future: UseAbility, Retreat.
 */
export type Command =
  | MoveToCommand
  | HoldPositionCommand
  | FocusFireCommand
  | SetFireModeCommand
  | SetGaitCommand
  | SetFormationCommand
  | UseMedkitCommand
  | SearchCommand
  | DropLootCommand
  | DevCommand;

/** Leave part of the haul as a pile at the lead selected soldier's feet (TASK 13c, shelter runs). */
export interface DropLootCommand {
  type: 'DropLoot';
  unitIds: number[];
  resourceId: ResourceId;
  amount: number;
}

/** A soldier searches a container (walks next to it first). Silent; interrupted by a hit or a new order. */
export interface SearchCommand {
  type: 'Search';
  unitIds: number[];
  unitId: number;
  containerId: number;
}

/** Medic heals an ally with a field medkit (walks next to them first if needed). */
export interface UseMedkitCommand {
  type: 'UseMedkit';
  unitIds: number[];
  medicId: number;
  targetId: number;
}

/** Squad-wide formation for group moves. Names no units (it is a squad setting). */
export interface SetFormationCommand {
  type: 'SetFormation';
  unitIds: number[];
  formation: FormationId;
}

/** Walk or sneak for the given soldiers. */
export interface SetGaitCommand {
  type: 'SetGait';
  unitIds: number[];
  gait: Gait;
}

/** Fire discipline for the given soldiers (free / return / hold). */
export interface SetFireModeCommand {
  type: 'SetFireMode';
  unitIds: number[];
  mode: FireMode;
}

/** Debug commands from the dev menu. They go through the sim like any order, so replays stay exact. */
export type DevCommand =
  | DevSpawnZombieCommand
  | DevRefillAmmoCommand
  | DevTeleportCommand
  | DevCompleteObjectiveCommand
  | DevOpenDoorsCommand
  | DevGiveResourceCommand
  | DevReinforcementsCommand
  | DevFillHaulCommand
  | DevSetLoadCommand;

/** Fill the free haul capacity with scrap (TASK 13h; shelter missions). */
export interface DevFillHaulCommand {
  type: 'DevFillHaul';
  unitIds: number[];
}

/** Set the squad's load fraction by adjusting the pack weight (TASK 13h). */
export interface DevSetLoadCommand {
  type: 'DevSetLoad';
  unitIds: number[];
  fraction: number;
}

/** Open every door on the map (TASK 8i). */
export interface DevOpenDoorsCommand {
  type: 'DevOpenDoors';
  unitIds: number[];
}

/** Put resources into the mission stash, as if found. */
export interface DevGiveResourceCommand {
  type: 'DevGiveResource';
  unitIds: number[];
  resource: ResourceId;
  amount: number;
}

/** Send the next reinforcement group now (missions with pressure only). */
export interface DevReinforcementsCommand {
  type: 'DevReinforcements';
  unitIds: number[];
}

/** Put the units on free walkable tiles around `tile` (they stop moving). */
export interface DevTeleportCommand {
  type: 'DevTeleport';
  unitIds: number[];
  tile: TilePos;
}

/** Mark the objective done (retrieve: the first living soldier gets the case). */
export interface DevCompleteObjectiveCommand {
  type: 'DevCompleteObjective';
  unitIds: number[];
}

export interface DevSpawnZombieCommand {
  type: 'DevSpawnZombie';
  /** Commands name their units; dev commands may name none. */
  unitIds: number[];
  zombieType: ZombieTypeId;
  tile: TilePos;
}

export interface DevRefillAmmoCommand {
  type: 'DevRefillAmmo';
  unitIds: number[];
}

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

export function devSpawnZombie(zombieType: ZombieTypeId, tile: TilePos): DevSpawnZombieCommand {
  return { type: 'DevSpawnZombie', unitIds: [], zombieType, tile: { x: tile.x, y: tile.y } };
}

export function devRefillAmmo(unitIds: readonly number[]): DevRefillAmmoCommand {
  return { type: 'DevRefillAmmo', unitIds: [...unitIds] };
}

export function setFireMode(unitIds: readonly number[], mode: FireMode): SetFireModeCommand {
  return { type: 'SetFireMode', unitIds: [...unitIds], mode };
}

export function setGait(unitIds: readonly number[], gait: Gait): SetGaitCommand {
  return { type: 'SetGait', unitIds: [...unitIds], gait };
}

export function setFormation(formation: FormationId): SetFormationCommand {
  return { type: 'SetFormation', unitIds: [], formation };
}

export function devTeleport(unitIds: readonly number[], tile: TilePos): DevTeleportCommand {
  return { type: 'DevTeleport', unitIds: [...unitIds], tile: { x: tile.x, y: tile.y } };
}

export function devOpenDoors(): DevOpenDoorsCommand {
  return { type: 'DevOpenDoors', unitIds: [] };
}

export function devGiveResource(resource: ResourceId, amount: number): DevGiveResourceCommand {
  return { type: 'DevGiveResource', unitIds: [], resource, amount };
}

export function devFillHaul(): DevFillHaulCommand {
  return { type: 'DevFillHaul', unitIds: [] };
}

export function devSetLoad(fraction: number): DevSetLoadCommand {
  return { type: 'DevSetLoad', unitIds: [], fraction };
}

export function devReinforcements(): DevReinforcementsCommand {
  return { type: 'DevReinforcements', unitIds: [] };
}

export function devCompleteObjective(): DevCompleteObjectiveCommand {
  return { type: 'DevCompleteObjective', unitIds: [] };
}

export function useMedkit(medicId: number, targetId: number): UseMedkitCommand {
  return { type: 'UseMedkit', unitIds: [medicId], medicId, targetId };
}

export function search(unitId: number, containerId: number): SearchCommand {
  return { type: 'Search', unitIds: [unitId], unitId, containerId };
}
