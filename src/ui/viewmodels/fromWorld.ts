import { SIM_CONFIG } from '../../data/sim';
import { publicReport } from '../../sim/report';
import { applyRunAction } from '../../sim/run/reducer';
import { extractMissionResult } from '../../sim/run/result';
import type { RunState } from '../../sim/run/types';
import { isAlive } from '../../sim/unit';
import { soldierOf, type World } from '../../sim/world';
import type { MissionEndInput } from './missionInput';

/** Reads a finished world into the mission end input. Run mode previews the result with the reducer. */
export function missionEndInputFromWorld(world: World, missionName: string, run: RunState | null): MissionEndInput {
  const o = world.objective;
  return {
    outcome: world.outcome ?? 'failed',
    objective: o.type,
    missionName,
    seed: world.seed,
    durationSeconds: Math.round((world.tick / SIM_CONFIG.ticksPerSecond) * 10) / 10,
    zombiesTotal: world.zombies.length,
    itemRecovered: world.stats.itemRecovered,
    spareMagsLeft: world.units.reduce((s, u) => s + u.spareMags, 0),
    soldiers: world.units.map((u) => ({
      id: u.id,
      callsign: soldierOf(world, u)?.callsign ?? String(u.id),
      role: u.roleId,
      weapon: u.weaponId,
      alive: isAlive(u),
    })),
    report: publicReport(world.report),
    map: {
      width: world.map.width,
      height: world.map.height,
      tiles: world.map.tiles,
      zone: o.zone,
      zoneRadius: o.radius,
      item: o.item ? { x: Math.floor(o.item.pos.x), y: Math.floor(o.item.pos.y) } : null,
    },
    run: run ? { before: run, after: applyRunAction(run, { type: 'CompleteMission', result: extractMissionResult(world) }) } : null,
  };
}
