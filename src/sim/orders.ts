import { getWeapon } from '../data/weapons';
import type { Command, FocusFireCommand, HoldPositionCommand, MoveToCommand } from './commands';
import { addZombie } from './spawn';
import { nearestWalkableTiles } from './map';
import { findPath } from './pathfinding';
import { type TilePos, tileOf } from './types';
import { type Unit, isAlive } from './unit';
import { type World, findUnit, findZombie } from './world';

/** Apply one command to the world. Called by the SimController at a tick boundary. */
export function applyCommand(world: World, cmd: Command): void {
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
    case 'DevSpawnZombie':
      addZombie(world, cmd.zombieType, cmd.tile);
      break;
    case 'DevRefillAmmo':
      for (const unit of commandedUnits(world, cmd.unitIds)) {
        const weapon = getWeapon(unit.weaponId);
        unit.ammo = weapon.magazine;
        unit.spareMags = weapon.spareMagazines;
        unit.reloadLeft = 0;
      }
      break;
  }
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
 * Move a group: spread units over the nearest free walkable tiles around the target
 * (so they don't stack), then give each unit the closest remaining destination.
 */
function applyMoveTo(world: World, cmd: MoveToCommand): void {
  const units = commandedUnits(world, cmd.unitIds);
  if (units.length === 0) return;
  const reserved = reservedTiles(world, units);
  const spots = nearestWalkableTiles(world.map, cmd.target, units.length, (t) => !reserved.has(key(t)));
  const remaining = [...units];
  for (const spot of spots) {
    remaining.sort((a, b) => dist2(a, spot) - dist2(b, spot) || a.id - b.id);
    const unit = remaining.shift();
    if (!unit) break;
    const path = findPath(world.map, tileOf(unit.pos), spot);
    if (path === null) continue;
    unit.path = path;
    unit.moveTarget = spot;
    unit.stance = 'normal';
  }
}

function applyHold(world: World, cmd: HoldPositionCommand): void {
  for (const unit of commandedUnits(world, cmd.unitIds)) {
    // Finish stepping into the tile we are entering so units always rest on tile centers.
    unit.path = unit.path.slice(0, 1);
    unit.moveTarget = unit.path[0] ?? null;
    unit.stance = 'hold';
  }
}

function applyFocus(world: World, cmd: FocusFireCommand): void {
  const target = findZombie(world, cmd.targetId);
  if (!target || !isAlive(target)) return;
  for (const unit of commandedUnits(world, cmd.unitIds)) unit.focusTargetId = target.id;
}

/** Tiles other (non-commanded) units stand on or are heading to. */
function reservedTiles(world: World, commanded: readonly Unit[]): Set<string> {
  const set = new Set<string>();
  for (const u of world.units) {
    if (commanded.includes(u) || !isAlive(u)) continue;
    set.add(key(u.moveTarget ?? tileOf(u.pos)));
  }
  return set;
}

function key(t: TilePos): string {
  return `${t.x},${t.y}`;
}

function dist2(u: Unit, t: TilePos): number {
  const dx = u.pos.x - (t.x + 0.5);
  const dy = u.pos.y - (t.y + 0.5);
  return dx * dx + dy * dy;
}
