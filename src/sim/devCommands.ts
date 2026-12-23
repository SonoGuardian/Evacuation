import { getWeapon } from '../data/weapons';
import type { DevCommand } from './commands';
import { isDoorClosed, nearestWalkableTiles, setDoorOpen } from './map';
import { capacityTotal, haulCapacity, loadTotal, weightOf } from './load';
import { sendReinforcementsNow } from './pressure';
import { addZombie } from './spawn';
import { tileCenter } from './types';
import { type Unit, isAlive } from './unit';
import { type World, findUnit } from './world';

/** Debug commands from the dev menu. They go through the sim like any order, so replays stay exact. */
export function applyDevCommand(world: World, cmd: DevCommand): void {
  switch (cmd.type) {
    case 'DevSpawnZombie':
      addZombie(world, cmd.zombieType, cmd.tile);
      break;
    case 'DevRefillAmmo':
      for (const unit of living(world, cmd.unitIds)) {
        const weapon = getWeapon(unit.weaponId);
        unit.ammo = unit.stats.magazine;
        unit.spareMags = weapon.spareMagazines;
        unit.reloadLeft = 0;
        unit.outOfAmmoReported = false;
      }
      break;
    case 'DevTeleport': {
      const units = living(world, cmd.unitIds);
      const spots = nearestWalkableTiles(world.map, cmd.tile, units.length);
      units.forEach((unit, i) => {
        const spot = spots[i];
        if (!spot) return;
        unit.pos = tileCenter(spot);
        unit.path = [];
        unit.moveTarget = null;
      });
      break;
    }
    case 'DevCompleteObjective': {
      const o = world.objective;
      const carrier = world.units.find(isAlive);
      for (const item of o.items.filter((i) => i.carriedBy === null).slice(0, Math.max(0, o.need - o.items.filter((i) => i.carriedBy !== null).length))) {
        if (!carrier) break;
        item.carriedBy = carrier.id;
        item.pos = { ...carrier.pos };
        item.hint = null;
      }
      o.complete = true;
      break;
    }
    case 'DevOpenDoors':
      for (let y = 0; y < world.map.height; y++) for (let x = 0; x < world.map.width; x++) if (isDoorClosed(world.map, x, y)) setDoorOpen(world.map, x, y, true);
      break;
    case 'DevGiveResource':
      world.stash[cmd.resource] += cmd.amount;
      world.found[cmd.resource] += cmd.amount;
      break;
    case 'DevReinforcements':
      sendReinforcementsNow(world);
      break;
    case 'DevFillHaul': {
      const n = Math.floor(haulCapacity(world) / weightOf({ scrap: 1 }));
      world.stash.scrap += n;
      world.found.scrap += n;
      break;
    }
    case 'DevSetLoad': {
      const cap = capacityTotal(world);
      world.packKg = Math.max(0, world.packKg + cmd.fraction * cap - loadTotal(world));
      break;
    }
  }
}

function living(world: World, ids: readonly number[]): Unit[] {
  const units: Unit[] = [];
  for (const id of ids) {
    const u = findUnit(world, id);
    if (u && isAlive(u) && !units.includes(u)) units.push(u);
  }
  return units;
}
