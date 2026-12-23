import { RESOURCE_IDS, type Resources, getResource } from '../../data/resources';
import { haulWeight } from '../../sim/load';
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
      items: o.items.map((i) => ({ x: Math.floor(i.pos.x), y: Math.floor(i.pos.y) })),
    },
    ...(world.carryWeight ? { haul: haulOf(world) } : {}),
    run: run ? { before: run, after: applyRunAction(run, { type: 'CompleteMission', result: extractMissionResult(world) }) } : null,
  };
}

/** Haul line (13g): what the squad carries out and what it left behind as too heavy. */
function haulOf(world: World): NonNullable<MissionEndInput['haul']> {
  const success = world.outcome === 'cleared' || world.outcome === 'extracted';
  const banked: Partial<Resources> = {};
  for (const id of RESOURCE_IDS) if (success && getResource(id).banked && world.stash[id] > 0) banked[id] = world.stash[id];
  return { carriedKg: Math.round(haulWeight(world) * 10) / 10, leftKg: Math.round(world.loadStats.lootRefusedKg * 10) / 10, banked };
}
