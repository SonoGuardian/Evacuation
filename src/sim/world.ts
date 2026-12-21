import type { MissionConfig } from '../data/missions';
import { getRole } from '../data/roles';
import type { SoldierDef } from '../data/soldiers';
import { getWeapon } from '../data/weapons';
import { type GridMap, nearestWalkableTiles } from './map';
import { generateCityMap } from './mapgen';
import { Rng } from './rng';
import type { NoiseEvent } from './noise';
import { spawnZombies } from './spawn';
import { type Vec2, tileCenter } from './types';
import type { Combatant, Unit, Zombie } from './unit';

/** One fired round, kept briefly so the renderer can draw a tracer. */
export interface ShotEvent {
  tick: number;
  shooterId: number;
  targetId: number;
  from: Vec2;
  to: Vec2;
  hit: boolean;
}

export type MissionOutcome = 'cleared' | 'failed';

/** Counters for the end-of-mission screen. */
export interface MissionStats {
  shotsFired: number;
  hits: number;
  kills: number;
}

/** Complete simulation state. Plain data plus the RNG, so it can be compared and saved. */
export interface World {
  seed: number;
  tick: number;
  map: GridMap;
  /** The squad. */
  units: Unit[];
  zombies: Zombie[];
  shots: ShotEvent[];
  noises: NoiseEvent[];
  stats: MissionStats;
  /** Set once when every zombie or every soldier is dead; the sim stops advancing. */
  outcome: MissionOutcome | null;
  missionId: string;
  nextId: number;
  rng: Rng;
}

export function createWorld(seed: number, mission: MissionConfig, squad: readonly SoldierDef[]): World {
  const rng = new Rng(seed);
  const map = generateCityMap(rng, mission.map);
  const spots = nearestWalkableTiles(map, map.spawn, squad.length);
  const units: Unit[] = squad.map((soldier, i) => {
    const role = getRole(soldier.roleId);
    return {
      id: i + 1,
      soldierId: soldier.id,
      roleId: soldier.roleId,
      hp: role.maxHp,
      maxHp: role.maxHp,
      diedAt: null,
      moveSpeed: role.moveSpeed,
      pos: tileCenter(spots[i] ?? map.spawn),
      path: [],
      moveTarget: null,
      stance: 'normal',
      weaponId: role.weaponId,
      ammo: getWeapon(role.weaponId).magazine,
      spareMags: getWeapon(role.weaponId).spareMagazines,
      reloadLeft: 0,
      cooldown: 0,
      targetId: null,
      focusTargetId: null,
    };
  });
  const world: World = {
    seed,
    tick: 0,
    map,
    units,
    zombies: [],
    shots: [],
    noises: [],
    stats: { shotsFired: 0, hits: 0, kills: 0 },
    outcome: null,
    missionId: mission.id,
    nextId: units.length + 1,
    rng,
  };
  spawnZombies(world, mission);
  return world;
}

export function findUnit(world: World, id: number): Unit | undefined {
  return world.units.find((u) => u.id === id);
}

export function findZombie(world: World, id: number): Zombie | undefined {
  return world.zombies.find((z) => z.id === id);
}

export function findCombatant(world: World, id: number): Combatant | undefined {
  return findUnit(world, id) ?? findZombie(world, id);
}

/** Deterministic snapshot of everything that matters, for tests and debugging. */
export function snapshot(world: World): string {
  return JSON.stringify({
    tick: world.tick,
    rng: world.rng.state,
    units: world.units,
    zombies: world.zombies,
    shots: world.shots,
    noises: world.noises,
    stats: world.stats,
    outcome: world.outcome,
    tiles: world.map.tiles,
  });
}
