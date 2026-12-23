import { DISTRICT_MISSION, FIRST_MISSION, type MissionConfig } from '../../data/missions';
import { STARTING_SQUAD } from '../../data/soldiers';
import type { ZombieTypeId } from '../../data/zombies';
import { findPath } from '../../sim/pathfinding';
import type { PublicReport, TimelineEntry, UnitStats } from '../../sim/report';
import { applyRunAction } from '../../sim/run/reducer';
import type { MissionResult } from '../../sim/run/types';
import { createWorld } from '../../sim/world';
import type { MissionEndInput } from '../viewmodels/missionInput';
import { RUN_FIXTURES } from './runFixtures';

/**
 * Mission end fixtures for the dev preview route and view-model tests. Maps and squads are real
 * (generated from a seed); the report numbers are scripted so every screen state can be shown.
 */
interface Script {
  mission: MissionConfig;
  seed: number;
  duration: number;
  outcome: MissionEndInput['outcome'];
  /** Shots per soldier per second while firing, and the seconds the squad was firing. */
  fire: { from: number; to: number; rate: number }[];
  accuracy: number;
  deaths: { index: number; at: number; by: ZombieTypeId }[];
  damage: { index: number; amount: number; by: ZombieTypeId }[];
  zombiesTotal: number;
  kills: number;
  squadSize?: number;
  ammoOutAt?: number;
  run?: boolean;
}

function build(s: Script): MissionEndInput {
  const world = createWorld(s.seed, s.mission, STARTING_SQUAD.slice(0, s.squadSize ?? 4));
  const units = world.units;
  const unitStats: Record<number, UnitStats> = {};
  const firingSeconds = (sec: number) => s.fire.find((f) => sec >= f.from && sec < f.to)?.rate ?? 0;
  units.forEach((u, i) => {
    const death = s.deaths.find((d) => d.index === i);
    const dmg = s.damage.filter((d) => d.index === i);
    const shots = Math.round(Array.from({ length: Math.ceil(s.duration) }, (_, sec) => (death && sec >= death.at ? 0 : firingSeconds(sec))).reduce((a, b) => a + b, 0));
    const hits = Math.round(shots * s.accuracy);
    const damageTaken = dmg.reduce((a, d) => a + d.amount, 0) + (death ? u.hp : 0);
    unitStats[u.id] = {
      shots, hits, kills: 0, damageDealt: hits * 30, damageTaken, roundsSpent: shots, distanceMoved: 40 + i * 3,
      timeAlive: death ? death.at : s.duration, diedAt: death ? death.at : null,
      killedBy: death ? { type: death.by, id: 900 + i } : null,
      damageByType: Object.fromEntries([...dmg.map((d) => [d.by, d.amount]), ...(death ? [[death.by, u.hp]] : [])]),
      hpAtStart: u.hp, hpAtEnd: death ? 0 : Math.max(1, u.hp - dmg.reduce((a, d) => a + d.amount, 0)), maxHp: u.maxHp,
    };
  });
  // Spread kills over the shooters.
  const shooters = units.filter((u) => unitStats[u.id].shots > 0);
  for (let k = 0; k < s.kills && shooters.length; k++) unitStats[shooters[k % shooters.length].id].kills++;

  const report: PublicReport = { unitStats, history: [], trace: [], timeline: [], killLog: [], startRounds: 400, startHp: 370, explore: fixtureExplore(s.outcome !== 'failed') };
  const timeline: TimelineEntry[] = [];
  const firstFire = s.fire[0]?.from;
  if (firstFire !== undefined) timeline.push({ t: Math.max(0, firstFire - 4), kind: 'Contact', value: 3 }, { t: firstFire, kind: 'FirstShot', unitId: units[0].id });
  for (const f of s.fire) if (f.rate * units.length >= 2) timeline.push({ t: f.from + 2, kind: 'NoiseBurst', value: Math.round(f.rate * units.length * 3) });
  for (const d of s.deaths) timeline.push({ t: d.at, kind: 'Casualty', unitId: units[d.index].id, zombieType: d.by });
  if (s.ammoOutAt !== undefined) timeline.push({ t: s.ammoOutAt, kind: 'OutOfAmmo', unitId: units[0].id });
  if ((s.mission.objective.type === 'retrieve' || s.mission.objective.type === 'collect') && s.outcome !== 'failed') timeline.push({ t: Math.round(s.duration * 0.55), kind: 'ItemPickedUp', unitId: units[1 % units.length].id });
  timeline.push({ t: s.duration, kind: s.outcome === 'failed' ? 'SquadLost' : s.outcome === 'cleared' ? 'AreaClear' : 'Extraction' });
  report.timeline = timeline.sort((a, b) => a.t - b.t);

  let alive = s.zombiesTotal;
  for (let sec = 1; sec <= Math.floor(s.duration); sec++) {
    const shots = Math.round(units.reduce((a, _u, i) => a + (s.deaths.some((d) => d.index === i && sec > d.at) ? 0 : firingSeconds(sec)), 0));
    if (shots > 0 && alive > s.zombiesTotal - s.kills) alive -= sec % 3 === 0 ? 1 : 0;
    const ammo = s.ammoOutAt !== undefined && sec >= s.ammoOutAt ? 0 : Math.max(0.05, 1 - sec / (s.duration * 1.6));
    const dead = s.deaths.filter((d) => sec >= d.at).length;
    report.history.push({ t: sec, shots, zombiesAlive: Math.max(alive, s.zombiesTotal - s.kills), squadHp: s.outcome === 'failed' && sec >= s.duration ? 0 : 1 - dead / units.length - 0.1, squadAmmo: ammo, alertedZombies: shots > 0 ? 6 : 0 });
  }
  const goal = world.objective.zone ?? { x: world.map.width - 2, y: world.map.spawn.y };
  const path = findPath(world.map, world.map.spawn, goal) ?? [];
  units.forEach((u, i) => {
    const death = s.deaths.find((d) => d.index === i);
    const end = death ? death.at : s.duration;
    for (let sec = 1; sec <= end; sec++) {
      const p = path[Math.min(path.length - 1, Math.floor((sec / s.duration) * path.length))] ?? world.map.spawn;
      report.trace.push({ t: sec, id: u.id, x: p.x + 0.5 + (i % 2) * 0.6, y: p.y + 0.5 + Math.floor(i / 2) * 0.6 });
    }
  });

  const input: MissionEndInput = {
    outcome: s.outcome,
    objective: s.mission.objective.type,
    missionName: s.mission.id,
    seed: s.seed,
    durationSeconds: s.duration,
    zombiesTotal: s.zombiesTotal,
    itemRecovered: s.outcome !== 'failed' && (s.mission.objective.type === 'retrieve' || s.mission.objective.type === 'collect'),
    spareMagsLeft: s.ammoOutAt !== undefined ? 0 : 6,
    soldiers: units.map((u, i) => ({ id: u.id, callsign: STARTING_SQUAD[i].callsign, role: u.roleId, weapon: u.weaponId, alive: !s.deaths.some((d) => d.index === i) })),
    report,
    map: { width: world.map.width, height: world.map.height, tiles: world.map.tiles, zone: world.objective.zone, zoneRadius: world.objective.radius, items: world.objective.items.map((i) => ({ x: Math.floor(i.pos.x), y: Math.floor(i.pos.y) })) },
    run: null,
  };
  if (s.run) input.run = runPreview(input);
  return input;
}

/** Plausible exploration numbers for the preview fixtures. */
function fixtureExplore(ok: boolean): PublicReport['explore'] {
  return {
    exploredPct: ok ? 46 : 22, buildingsEntered: ok ? 4 : 2, buildingsTotal: 9, containersSearched: ok ? 7 : 2, containersTotal: 21,
    lootByResource: ok ? { 'ammo.rifle': 2, medkit: 1 } : { 'ammo.pdw': 1 }, lootBySource: ok ? { trunk: 2, cabinet: 1 } : { crate: 1 },
    doorsOpened: ok ? 5 : 2, reinforcementGroups: 1, timeToFirstContact: 31, timePhases: { approach: 60, interior: 90, exfil: 40 },
  };
}

/** Run-mode preview: the briefing fixture's run, started, with this mission's result applied. */
function runPreview(input: MissionEndInput): MissionEndInput['run'] {
  const before = applyRunAction(RUN_FIXTURES.briefing(), { type: 'StartMission' });
  const stats = Object.values(input.report.unitStats);
  const result: MissionResult = {
    outcome: input.outcome === 'failed' ? 'failed' : 'success',
    durationSeconds: input.durationSeconds,
    stats: { shots: stats.reduce((a, s) => a + s.shots, 0), hits: stats.reduce((a, s) => a + s.hits, 0), kills: stats.reduce((a, s) => a + s.kills, 0), damageTaken: stats.reduce((a, s) => a + s.damageTaken, 0), roundsSpent: stats.reduce((a, s) => a + s.roundsSpent, 0) },
    survivors: before.roster.filter((_, i) => input.soldiers[i]?.alive).map((s) => ({ id: s.id, hp: Math.max(1, s.hp - 10), ammo: s.ammo, kills: s.kills })),
    itemRecovered: input.itemRecovered,
    medkitsLeft: before.pack.resources.medkit,
  };
  return { before, after: applyRunAction(before, { type: 'CompleteMission', result }) };
}

const LOUD = [{ from: 40, to: 70, rate: 0.6 }, { from: 120, to: 150, rate: 0.8 }];

export const MISSION_FIXTURES = {
  success: () => build({ mission: DISTRICT_MISSION, seed: 11, duration: 222, outcome: 'extracted', fire: LOUD, accuracy: 0.55, deaths: [{ index: 3, at: 141, by: 'runner' }], damage: [{ index: 0, amount: 30, by: 'runner' }], zombiesTotal: 21, kills: 12, run: true }),
  'success-silent': () => build({ mission: FIRST_MISSION, seed: 4, duration: 168, outcome: 'extracted', fire: [], accuracy: 0, deaths: [], damage: [], zombiesTotal: 9, kills: 0, run: true }),
  'success-noloss': () => build({ mission: FIRST_MISSION, seed: 8, duration: 131, outcome: 'cleared', fire: [{ from: 20, to: 60, rate: 0.5 }], accuracy: 0.74, deaths: [], damage: [{ index: 1, amount: 92, by: 'walker' }], zombiesTotal: 9, kills: 9 }),
  failed: () => build({ mission: DISTRICT_MISSION, seed: 2, duration: 161, outcome: 'failed', fire: [{ from: 30, to: 120, rate: 0.9 }], accuracy: 0.3, deaths: [{ index: 2, at: 96, by: 'walker' }, { index: 0, at: 131, by: 'runner' }, { index: 3, at: 150, by: 'walker' }, { index: 1, at: 161, by: 'walker' }], damage: [], zombiesTotal: 22, kills: 8, ammoOutAt: 118, run: true }),
  long: () => build({ mission: DISTRICT_MISSION, seed: 6, duration: 372, outcome: 'extracted', fire: [{ from: 60, to: 90, rate: 0.5 }, { from: 200, to: 260, rate: 0.7 }, { from: 320, to: 340, rate: 0.4 }], accuracy: 0.5, deaths: [], damage: [{ index: 2, amount: 20, by: 'walker' }], zombiesTotal: 20, kills: 10 }),
  short: () => build({ mission: FIRST_MISSION, seed: 3, duration: 58, outcome: 'extracted', fire: [], accuracy: 0, deaths: [], damage: [], zombiesTotal: 8, kills: 0 }),
  'one-soldier': () => build({ mission: FIRST_MISSION, seed: 5, duration: 140, outcome: 'extracted', fire: [{ from: 30, to: 50, rate: 0.7 }], accuracy: 0.6, deaths: [], damage: [{ index: 0, amount: 92, by: 'runner' }], zombiesTotal: 8, kills: 4, squadSize: 1 }),
} satisfies Record<string, () => MissionEndInput>;

export type MissionFixture = keyof typeof MISSION_FIXTURES;
