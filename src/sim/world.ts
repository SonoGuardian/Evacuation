import type { GearId } from '../data/items';
import { createExploreReport } from './reportExplore';
import { type PressureState, createPressure } from './pressure';
import { DEFAULT_FIRE_MODE } from '../data/fireModes';
import { type Resources, emptyResources } from '../data/resources';
import { createReport, type MissionReport } from './report';
import type { FormationId } from '../data/formations';
import { MEDKIT } from '../data/medkit';
import type { MissionConfig } from '../data/missions';
import type { ObjectiveType } from '../data/objectives';
import { getRole } from '../data/roles';
import { CARRY, type LoadLevel } from '../data/load';
import { carryOf } from './load';
import type { SoldierDef } from '../data/soldiers';
import { baseStats, computeEffectiveStats } from './stats';
import type { SoldierState } from './run/types';
import { getWeapon } from '../data/weapons';
import { type GridMap, nearestWalkableTiles } from './map';
import { generateCityMap } from './mapgen';
import { Rng } from './rng';
import { type Container, createContainers } from './containers';
import type { RevealArea } from './explore';
import type { GameEvent } from './events';
import type { NoiseEvent } from './noise';
import { type ObjectiveState, createObjectiveState } from './objective';
import { placeObjective } from './objectivePlacement';
import { enforceQuietRoute } from './quietRoute';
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

/** 'cleared' = clear objective done, 'extracted' = reach/retrieve done, 'failed' = squad dead. */
export type MissionOutcome = 'cleared' | 'extracted' | 'failed';

/** Counters for the end-of-mission screen. */
export interface MissionStats {
  shotsFired: number;
  hits: number;
  kills: number;
  /** HP lost by soldiers. */
  damageTaken: number;
  /** Rounds fired (one per shot). */
  roundsSpent: number;
  /** Which objective the mission had. */
  objective: ObjectiveType;
  /** Retrieve missions: the case was carried out. */
  itemRecovered: boolean;
  /** Closed doors opened by anyone (soldiers or zombies). */
  doorsOpened: number;
  containersSearched: number;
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
  /** Where the last gunshot was fired (reinforcements head there, TASK 8g). */
  lastLoudNoise: Vec2 | null;
  /** Reinforcement timer (TASK 8g); null when the mission has none. */
  pressure: PressureState | null;
  /** Recent events, oldest first (ring buffer, see EVENT_LOG). */
  events: GameEvent[];
  eventSeq: number;
  stats: MissionStats;
  /** Detailed mission report for the end screens (TASK 7b). */
  report: MissionReport;
  /** Names of the soldiers in this mission (for UI). Unit.soldierId refers to SoldierDef.id here. */
  squad: SoldierDef[];
  /** Field medkits left (6f); null = unlimited. */
  medkits: number | null;
  objective: ObjectiveState;
  /** Squad formation used by group move orders. */
  formation: FormationId;
  /** Searchable containers (TASK 8c); index = id. */
  containers: Container[];
  /** Mission stash: loot not taken straight into magazines. Added to the run reserve on success only. */
  stash: Resources;
  /** Everything found this mission (stash + magazines taken by searchers), for the report. */
  found: Resources;
  /** Gear picked up this mission (TASK 11c). Goes to the run armory on success only. */
  foundGear: GearId[];
  /** Tiles the squad has ever seen (1) or not (0), row-major; sampled (TASK 8d). */
  explored: number[];
  /** Walkable tiles in `explored`. */
  exploredCount: number;
  /** Areas revealed by intel, oldest first (render adds them to its fog memory). */
  reveals: RevealArea[];
  /** Buildings a living soldier has stood inside, ascending ids (roofs stay off, exploration stats). */
  visitedBuildings: number[];
  /** Set once when every zombie or every soldier is dead; the sim stops advancing. */
  outcome: MissionOutcome | null;
  missionId: string;
  /** Shelter runs (TASK 13c): carry weight and encumbrance apply. Off = TASK 1-12 behaviour. */
  carryWeight: boolean;
  /** Fixed weight of the run pack brought along (medkits are counted from `medkits`). */
  packKg: number;
  /** Load level last reported (LoadChanged event). */
  loadLevel: LoadLevel;
  /** Run log numbers (13f): heaviest haul, loot left behind as too heavy, ticks per load level. */
  loadStats: { haulPeakKg: number; lootRefusedKg: number; ticks: [number, number, number, number] };
  nextId: number;
  rng: Rng;
}

/** Optional run-mode setup. Without it a mission starts exactly as in single-mission mode. */
export interface MissionSetup {
  /** Persistent soldiers (ids, HP and ammo carry over). Replaces `squad`. */
  roster?: readonly SoldierState[];
  /** Field medkits the medic can use (null = unlimited, single-mission mode). */
  medkits?: number | null;
  /** Shelter run (TASK 13): containers also roll banked materials. */
  shelter?: boolean;
  /** Shelter runs: weight of the pack (spare ammo, items) brought along, without medkits. */
  packKg?: number;
  /** Watchpost effect (TASK 13d): first reinforcement later / smaller. */
  watchpost?: { delaySec: number; firstSmaller: number };
}

export function createWorld(
  seed: number,
  mission: MissionConfig,
  squadDefs: readonly SoldierDef[],
  setup: MissionSetup = {},
): World {
  const rng = new Rng(seed);
  const map = generateCityMap(rng, mission.map);
  const roster = setup.roster;
  const squad = roster ? roster.map(rosterDef) : squadDefs;
  const spots = nearestWalkableTiles(map, map.spawn, squad.length);
  const units: Unit[] = squad.map((soldier, i) => {
    const role = getRole(soldier.roleId);
    const state = roster?.[i];
    const stats = state ? computeEffectiveStats(state).stats : baseStats(soldier.roleId);
    return {
      id: state ? state.id : i + 1,
      soldierId: soldier.id,
      roleId: soldier.roleId,
      hp: state ? Math.min(state.hp, stats.maxHp) : stats.maxHp,
      maxHp: stats.maxHp,
      diedAt: null,
      moveSpeed: stats.moveSpeed,
      pos: tileCenter(spots[i] ?? map.spawn),
      path: [],
      moveTarget: null,
      stance: 'normal',
      weaponId: role.weaponId,
      ammo: state ? Math.min(state.ammo.loaded, stats.magazine) : stats.magazine,
      spareMags: state ? state.ammo.spare : getWeapon(role.weaponId).spareMagazines,
      kills: 0,
      reloadLeft: 0,
      cooldown: 0,
      targetId: null,
      focusTargetId: null,
      fireMode: state?.fireMode ?? DEFAULT_FIRE_MODE,
      gait: 'walk',
      stepTimer: 0,
      orderSpeedFactor: 1,
      outOfAmmoReported: false,
      heal: null,
      search: null,
      facing: 0,
      lastHitTick: null,
      lastShotTick: null,
      look: soldier.look,
      stats,
      carry: state ? carryOf(state, role.weaponId) : { capacityKg: CARRY.capacityKg[soldier.roleId], kitKg: CARRY.baseKitKg + CARRY.weaponKg[role.weaponId], gear: [] },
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
    lastLoudNoise: null,
    pressure: createPressure(mission.pressure, setup.watchpost?.delaySec ?? 0, setup.watchpost?.firstSmaller ?? 0),
    events: [],
    eventSeq: 0,
    stats: {
      shotsFired: 0,
      hits: 0,
      kills: 0,
      damageTaken: 0,
      roundsSpent: 0,
      objective: mission.objective.type,
      itemRecovered: false,
      doorsOpened: 0,
      containersSearched: 0,
    },
    report: createReport(units),
    squad: [...squad],
    medkits: setup.medkits !== undefined ? setup.medkits : MEDKIT.unlimitedInSingleMission ? null : 0,
    objective: createObjectiveState(mission.objective),
    formation: 'free',
    containers: createContainers(map, rng, units.map((u) => u.weaponId), mission.lootFill, setup.shelter ?? false),
    stash: emptyResources(),
    found: emptyResources(),
    foundGear: [],
    explored: new Array<number>(map.width * map.height).fill(0),
    exploredCount: 0,
    reveals: [],
    visitedBuildings: [],
    outcome: null,
    missionId: mission.id,
    carryWeight: setup.shelter ?? false,
    packKg: setup.packKg ?? 0,
    loadLevel: 'light',
    loadStats: { haulPeakKg: 0, lootRefusedKg: 0, ticks: [0, 0, 0, 0] },
    nextId: Math.max(0, ...units.map((u) => u.id)) + 1,
    rng,
  };
  world.report.explore = createExploreReport(map.buildings.length, world.containers.length);
  placeObjective(map, rng, world.objective, mission.objective.type === 'collect' ? mission.objective.of : 0);
  spawnZombies(world, mission);
  enforceQuietRoute(world, mission.minSpawnDistance);
  return world;
}

/** A run soldier as a named SoldierDef (id = the run soldier id as a string). */
function rosterDef(s: SoldierState): SoldierDef {
  return { id: String(s.id), firstName: s.name, lastName: '', callsign: s.callsign, roleId: s.role, look: s.look };
}

/** Name data for a unit (from the mission's squad list). */
export function soldierOf(world: World, unit: Unit): SoldierDef | undefined {
  return world.squad.find((s) => s.id === unit.soldierId);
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
    lastLoudNoise: world.lastLoudNoise,
    pressure: world.pressure,
    events: world.events,
    stats: world.stats,
    report: world.report,
    medkits: world.medkits,
    objective: world.objective,
    formation: world.formation,
    outcome: world.outcome,
    tiles: world.map.tiles,
    doorOpen: world.map.doorOpen,
    visitedBuildings: world.visitedBuildings,
    containers: world.containers,
    stash: world.stash,
    foundGear: world.foundGear,
    loadLevel: world.loadLevel,
    loadStats: world.loadStats,
    explored: world.explored,
    reveals: world.reveals,
  });
}
