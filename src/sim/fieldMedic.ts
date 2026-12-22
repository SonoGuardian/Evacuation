import { MEDKIT } from '../data/medkit';
import { getRole } from '../data/roles';
import { distance, tickDown } from './combat';
import type { UseMedkitCommand } from './commands';
import { pushEvent } from './events';
import { nearestWalkableTiles } from './map';
import { findPath } from './pathfinding';
import { tileOf } from './types';
import { type Unit, isAlive } from './unit';
import { type World, findUnit } from './world';

/** Medkits available: the reserve brought along, then any found this mission (stash). */
export function hasMedkit(world: World): boolean {
  return world.medkits === null || world.medkits > 0 || world.stash.medkit > 0;
}

/** Can this medic treat this ally right now (ignoring distance)? */
export function canTreat(world: World, medic: Unit, target: Unit): boolean {
  return (
    getRole(medic.roleId).fieldMedic &&
    isAlive(medic) &&
    isAlive(target) &&
    medic.id !== target.id &&
    target.hp < target.maxHp &&
    hasMedkit(world)
  );
}

/** Start a heal: walk next to the patient if needed, then channel (see stepFieldMedic). */
export function applyUseMedkit(world: World, cmd: UseMedkitCommand): void {
  const medic = findUnit(world, cmd.medicId);
  const target = findUnit(world, cmd.targetId);
  if (!medic || !target || !canTreat(world, medic, target)) return;
  medic.heal = { targetId: target.id, approaching: true, left: medic.stats.medkitSeconds, hpAtStart: medic.hp };
  medic.stance = 'normal';
  approach(world, medic, target);
}

/** Once per tick after movement. */
export function stepFieldMedic(world: World, medic: Unit, dt: number): void {
  const h = medic.heal;
  if (!h) return;
  const target = findUnit(world, h.targetId);
  if (!target || !canTreat(world, medic, target)) {
    medic.heal = null;
    return;
  }
  const near = distance(medic, target) <= MEDKIT.range + 1e-9;
  if (h.approaching) {
    if (near && medic.path.length > 1) {
      medic.path = medic.path.slice(0, 1); // finish the step into the current tile, then stand
      medic.moveTarget = medic.path[0];
    } else if (near && medic.path.length === 0) {
      h.approaching = false;
      h.hpAtStart = medic.hp;
    } else if (!near && medic.path.length === 0) {
      approach(world, medic, target); // patient moved: follow
    }
    return;
  }
  // Channeling: moving, getting hit or losing the patient interrupts (no medkit used).
  if (medic.path.length > 0 || medic.hp < h.hpAtStart || !near) {
    medic.heal = null;
    return;
  }
  h.left = tickDown(h.left, dt);
  if (h.left > 0) return;
  target.hp = Math.min(target.maxHp, target.hp + Math.round(target.maxHp * MEDKIT.healPct));
  if (world.medkits !== null && world.medkits > 0) world.medkits--;
  else if (world.medkits !== null) world.stash.medkit--;
  medic.heal = null;
  pushEvent(world, 'Healed', { unitId: target.id });
}

function approach(world: World, medic: Unit, target: Unit): void {
  if (distance(medic, target) <= MEDKIT.range) {
    medic.path = medic.path.slice(0, 1);
    medic.moveTarget = medic.path[0] ?? null;
    return;
  }
  const goal = nearestWalkableTiles(world.map, tileOf(target.pos), 2, (t) => {
    const tt = tileOf(target.pos);
    return t.x !== tt.x || t.y !== tt.y;
  })[0];
  const path = goal ? findPath(world.map, tileOf(medic.pos), goal) : null;
  if (!path) {
    medic.heal = null;
    return;
  }
  medic.path = path;
  medic.moveTarget = goal;
}
