import { applyDropLoot } from './haul';
import type { CommandKind } from '../data/events';
import { pushEvent } from './events';
import type { Command, FocusFireCommand, HoldPositionCommand, MoveToCommand } from './commands';
import { FORMATION_CONFIG } from '../data/formations';
import { planGroupMove } from './formation';
import { applyDevCommand } from './devCommands';
import { applyUseMedkit } from './fieldMedic';
import { findPath } from './pathfinding';
import { applySearch } from './search';
import { unitSpeed } from './soldierMove';
import { type TilePos, type Vec2, tileCenter, tileOf } from './types';
import { type Unit, isAlive } from './unit';
import { type World, findUnit, findZombie } from './world';

/** Apply one command to the world. Called by the SimController at a tick boundary. */
export function applyCommand(world: World, cmd: Command): void {
  announce(world, cmd);
  switch (cmd.type) {
    case 'MoveTo':
      applyMoveTo(world, cmd);
      break;
    case 'HoldPosition':
      applyHold(world, cmd);
      break;
    case 'FocusFire':
      applyFocus(world, cmd);
      break;
    case 'SetFireMode':
      for (const unit of commandedUnits(world, cmd.unitIds)) unit.fireMode = cmd.mode;
      break;
    case 'SetGait':
      for (const unit of commandedUnits(world, cmd.unitIds)) unit.gait = cmd.gait;
      break;
    case 'UseMedkit':
      for (const unit of commandedUnits(world, [cmd.medicId])) unit.search = null;
      applyUseMedkit(world, cmd);
      break;
    case 'Search':
      applySearch(world, cmd);
      break;
    case 'DropLoot':
      applyDropLoot(world, cmd);
      break;
    case 'SetFormation':
      world.formation = cmd.formation;
      break;
    case 'DevSpawnZombie':
    case 'DevRefillAmmo':
    case 'DevTeleport':
    case 'DevCompleteObjective':
    case 'DevOpenDoors':
    case 'DevGiveResource':
    case 'DevReinforcements':
    case 'DevFillHaul':
    case 'DevSetLoad':
      applyDevCommand(world, cmd);
      break;
  }
}

const ANNOUNCED: Partial<Record<Command['type'], CommandKind>> = { MoveTo: 'move', HoldPosition: 'hold', FocusFire: 'focus', Search: 'search' };

/**
 * CommandApplied (TASK 12a): one event per order, for its first living soldier (the one who answers),
 * at the tick the order takes effect (so orders given while paused answer on resume).
 */
function announce(world: World, cmd: Command): void {
  const kind = cmd.type === 'SetGait' ? (cmd.gait === 'sneak' ? 'sneak' : undefined) : ANNOUNCED[cmd.type];
  if (!kind) return;
  const ids = cmd.type === 'Search' ? [cmd.unitId] : cmd.unitIds;
  const unit = commandedUnits(world, ids)[0];
  if (unit) pushEvent(world, 'CommandApplied', { unitId: unit.id, params: { kind } });
}

function commandedUnits(world: World, ids: readonly number[]): Unit[] {
  const units: Unit[] = [];
  for (const id of ids) {
    const u = findUnit(world, id);
    if (u && isAlive(u) && !units.includes(u)) units.push(u);
  }
  return units;
}

/**
 * Move a group: destinations come from planGroupMove (spread or formation slots). Formation moves
 * scale each unit's speed so the group arrives together (FORMATION_CONFIG.syncArrival).
 */
function applyMoveTo(world: World, cmd: MoveToCommand): void {
  const plan = planGroupMove(world, cmd.unitIds, cmd.target);
  const moved: { unit: Unit; length: number }[] = [];
  for (const [id, spot] of plan) {
    const unit = findUnit(world, id);
    if (!unit) continue;
    const path = findPath(world.map, tileOf(unit.pos), spot);
    if (path === null) continue;
    unit.path = path;
    unit.moveTarget = spot;
    unit.stance = 'normal';
    unit.orderSpeedFactor = 1;
    unit.heal = null; // a new move order cancels a heal or a search
    unit.search = null;
    moved.push({ unit, length: pathLength(unit.pos, path) });
  }
  const formation = world.formation !== 'free' && moved.length >= 2;
  if (formation && FORMATION_CONFIG.syncArrival) syncArrival(moved);
}

/** Slow the faster / closer units so everyone needs the same time (clamped to minSpeedFactor). */
function syncArrival(moved: readonly { unit: Unit; length: number }[]): void {
  const time = (m: { unit: Unit; length: number }) => m.length / unitSpeed(m.unit);
  const longest = Math.max(...moved.map(time));
  if (longest <= 0) return;
  for (const m of moved) {
    const f = time(m) / longest;
    m.unit.orderSpeedFactor = Math.min(1, Math.max(FORMATION_CONFIG.minSpeedFactor, f));
  }
}

function pathLength(from: Vec2, path: readonly TilePos[]): number {
  let len = 0;
  let prev = from;
  for (const t of path) {
    const c = tileCenter(t);
    len += Math.hypot(c.x - prev.x, c.y - prev.y);
    prev = c;
  }
  return len;
}

function applyHold(world: World, cmd: HoldPositionCommand): void {
  for (const unit of commandedUnits(world, cmd.unitIds)) {
    // Finish stepping into the tile we are entering so units always rest on tile centers.
    unit.path = unit.path.slice(0, 1);
    unit.moveTarget = unit.path[0] ?? null;
    unit.stance = 'hold';
    unit.search = null;
  }
}

function applyFocus(world: World, cmd: FocusFireCommand): void {
  const target = findZombie(world, cmd.targetId);
  if (!target || !isAlive(target)) return;
  for (const unit of commandedUnits(world, cmd.unitIds)) unit.focusTargetId = target.id;
}
