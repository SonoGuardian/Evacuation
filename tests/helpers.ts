import { CARRY } from '../src/data/load';
import { baseStats } from '../src/sim/stats';
import { emptyResources } from '../src/data/resources';
import { createReport } from '../src/sim/report';
import { EMPTY_MISSION, FIRST_MISSION, type MissionConfig } from '../src/data/missions';
import { SIM_CONFIG } from '../src/data/sim';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { SimController } from '../src/sim/controller';
import { type GridMap, TILE, createMap, setDoorOpen, setTile } from '../src/sim/map';
import { getRole } from '../src/data/roles';
import { getWeapon } from '../src/data/weapons';
import { getZombieDef } from '../src/data/zombies';
import { CLEAR } from '../src/data/objectives';
import { createObjectiveState } from '../src/sim/objective';
import { Rng } from '../src/sim/rng';
import type { Vec2 } from '../src/sim/types';
import type { Unit, Zombie } from '../src/sim/unit';
import { type World, createWorld } from '../src/sim/world';

/** Controller on a generated map. No zombies unless a mission with zombies is passed. */
export function makeController(seed = 42, mission: MissionConfig = EMPTY_MISSION): SimController {
  return new SimController(createWorld(seed, mission, STARTING_SQUAD), SIM_CONFIG);
}

export { FIRST_MISSION };

/** Build a map from ASCII rows: '.' floor, '#' wall, 'D' open door, 'd' closed door, 'W' window, 'C' cover. */
export function asciiMap(rows: string[]): GridMap {
  const map = createMap(rows[0].length, rows.length);
  const codes: Record<string, (typeof TILE)[keyof typeof TILE]> = {
    '.': TILE.Floor,
    '#': TILE.Wall,
    D: TILE.Door,
    d: TILE.Door,
    W: TILE.Window,
    C: TILE.Cover,
  };
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      setTile(map, x, y, codes[ch]);
      if (ch === 'D') setDoorOpen(map, x, y, true);
    }),
  );
  return map;
}

export function runTicks(c: SimController, n: number): void {
  for (let i = 0; i < n; i++) c.tick();
}

/** A soldier at `pos` (tile units) with full HP and a loaded weapon. */
export function makeSoldier(id: number, pos: Vec2, over: Partial<Unit> = {}): Unit {
  const role = getRole(over.roleId ?? 'assault');
  return {
    id,
    soldierId: `s${id}`,
    roleId: role.id,
    hp: role.maxHp,
    maxHp: role.maxHp,
    diedAt: null,
    moveSpeed: 2,
    pos: { ...pos },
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
    fireMode: 'free',
    gait: 'walk',
    stepTimer: 0,
    orderSpeedFactor: 1,
    outOfAmmoReported: false,
    kills: 0,
    heal: null,
    search: null,
    facing: 0,
    lastHitTick: null,
    lastShotTick: null,
    look: STARTING_SQUAD[0].look,
    stats: baseStats(over.roleId ?? 'assault'),
    carry: { capacityKg: CARRY.capacityKg[role.id], kitKg: CARRY.baseKitKg + CARRY.weaponKg[role.weaponId], gear: [] },
    ...over,
  };
}

export function makeZombie(id: number, pos: Vec2, over: Partial<Zombie> = {}): Zombie {
  const def = getZombieDef('walker');
  return {
    id,
    type: 'walker',
    hp: def.maxHp,
    maxHp: def.maxHp,
    diedAt: null,
    moveSpeed: def.moveSpeed,
    pos: { ...pos },
    path: [],
    moveTarget: null,
    targetId: null,
    attackCooldown: 0,
    repathIn: 0,
    investigate: null,
    lastAttackTick: null,
    spotted: false,
    idle: 'standing',
    patrol: null,
    resumeIn: 0,
    facing: 0,
    lastHitTick: null,
    origin: 'street',
    ...over,
  };
}

/** A hand-built world on an ASCII map. */
export function testWorld(rows: string[], units: Unit[], zombies: Zombie[] = [], seed = 1): World {
  return {
    seed,
    tick: 0,
    map: asciiMap(rows),
    units,
    zombies,
    shots: [],
    noises: [],
    lastLoudNoise: null,
    pressure: null,
    report: createReport(units),
    stats: { shotsFired: 0, hits: 0, kills: 0, damageTaken: 0, roundsSpent: 0, objective: 'clear', itemRecovered: false, doorsOpened: 0, containersSearched: 0 },
    squad: [],
    medkits: null,
    objective: createObjectiveState(CLEAR),
    formation: 'free',
    containers: [],
    stash: emptyResources(),
    found: emptyResources(),
    foundGear: [],
    explored: [],
    exploredCount: 0,
    reveals: [],
    visitedBuildings: [],
    events: [],
    eventSeq: 0,
    outcome: null,
    missionId: 'test',
    carryWeight: false,
    packKg: 0,
    loadLevel: 'light',
    loadStats: { haulPeakKg: 0, lootRefusedKg: 0, ticks: [0, 0, 0, 0] },
    nextId: 1000,
    rng: new Rng(seed),
  };
}

export function testController(world: World): SimController {
  return new SimController(world, SIM_CONFIG);
}
