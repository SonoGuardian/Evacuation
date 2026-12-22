import { pushEvent } from './events';
import { createExploreReport, type ExploreReport } from './reportExplore';
import { REPORT } from '../data/report';
import { SIM_CONFIG } from '../data/sim';
import type { ZombieTypeId } from '../data/zombies';
import type { Unit, Zombie } from './unit';
import { isAlive } from './unit';
import type { World } from './world';

/**
 * Mission report (TASK 7b): per-soldier stats, per-second history and positions, milestones and
 * kills. Plain JSON, bounded by REPORT caps, written only from inside the sim (deterministic).
 */
export interface UnitStats {
  shots: number;
  hits: number;
  kills: number;
  damageDealt: number;
  damageTaken: number;
  roundsSpent: number;
  distanceMoved: number;
  /** Seconds alive in this mission. */
  timeAlive: number;
  /** Mission second of death, or null. */
  diedAt: number | null;
  killedBy: { type: ZombieTypeId; id: number } | null;
  /** Damage taken per zombie type (for "most damage came from ..."). */
  damageByType: Partial<Record<ZombieTypeId, number>>;
  hpAtStart: number;
  hpAtEnd: number;
  maxHp: number;
  /** Containers this soldier searched (TASK 11d XP). */
  searched?: number;
  /** Objective items this soldier carried out at extraction (TASK 11d XP). */
  carried?: number;
}

export interface HistorySample {
  t: number;
  /** Shots fired during this second. */
  shots: number;
  zombiesAlive: number;
  /** 0..1 of the squad's starting HP. */
  squadHp: number;
  /** 0..1 of the squad's starting rounds (loaded + spare magazines). */
  squadAmmo: number;
  /** Zombies chasing or walking to a noise. */
  alertedZombies: number;
}

export interface TraceSample {
  t: number;
  id: number;
  x: number;
  y: number;
}

export type TimelineKind =
  | 'Contact'
  | 'FirstShot'
  | 'NoiseBurst'
  | 'Casualty'
  | 'Reload'
  | 'OutOfAmmo'
  | 'ItemPickedUp'
  | 'ObjectiveReady'
  | 'Extraction'
  | 'AreaClear'
  | 'SquadLost'
  | 'WaveSpawned'
  | 'Loot'
  | 'BuildingEntered'
  | 'Reinforcements';

export interface TimelineEntry {
  t: number;
  kind: TimelineKind;
  unitId?: number;
  /** Count (contacts, shots in a burst, wave size) or zombie id for casualties. */
  value?: number;
  zombieType?: ZombieTypeId;
}

export interface KillEntry {
  t: number;
  killerId: number;
  victimId: number;
  victimType: ZombieTypeId;
}

export interface MissionReport {
  unitStats: Record<number, UnitStats>;
  history: HistorySample[];
  trace: TraceSample[];
  timeline: TimelineEntry[];
  killLog: KillEntry[];
  /** Starting rounds of the squad (denominator of squadAmmo). */
  startRounds: number;
  startHp: number;
  /** Exploration, loot and pressure (TASK 8h). */
  explore: ExploreReport;
  /** Internal: previous positions for distanceMoved, shot ticks for noise bursts. */
  lastPos: Record<number, { x: number; y: number }>;
  recentShotTicks: number[];
  lastBurstTick: number | null;
}

/** The report without the sim's bookkeeping fields: what the UI and results carry. */
export type PublicReport = Omit<MissionReport, 'lastPos' | 'recentShotTicks' | 'lastBurstTick'>;

export function publicReport(r: MissionReport): PublicReport {
  const { lastPos: _p, recentShotTicks: _s, lastBurstTick: _b, ...rest } = r;
  return structuredCloneJson(rest);
}

function structuredCloneJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

const seconds = (tick: number) => Math.round((tick / SIM_CONFIG.ticksPerSecond) * 10) / 10;

export function roundsOf(u: Unit): number {
  return u.ammo + u.spareMags * u.stats.magazine;
}

export function createReport(units: readonly Unit[]): MissionReport {
  const unitStats: Record<number, UnitStats> = {};
  const lastPos: Record<number, { x: number; y: number }> = {};
  for (const u of units) {
    unitStats[u.id] = {
      shots: 0, hits: 0, kills: 0, damageDealt: 0, damageTaken: 0, roundsSpent: 0, distanceMoved: 0,
      timeAlive: 0, diedAt: null, killedBy: null, damageByType: {}, hpAtStart: u.hp, hpAtEnd: u.hp, maxHp: u.maxHp,
      searched: 0, carried: 0,
    };
    lastPos[u.id] = { ...u.pos };
  }
  return {
    unitStats, history: [], trace: [], timeline: [], killLog: [],
    startRounds: units.reduce((s, u) => s + roundsOf(u), 0),
    startHp: units.reduce((s, u) => s + u.hp, 0),
    explore: createExploreReport(0, 0),
    lastPos, recentShotTicks: [], lastBurstTick: null,
  };
}

export function addTimeline(world: World, entry: Omit<TimelineEntry, 't'>): void {
  const tl = world.report.timeline;
  if (tl.length >= REPORT.timelineCap) return;
  const t = seconds(world.tick);
  if (entry.kind === 'Contact') {
    const last = [...tl].reverse().find((e) => e.kind === 'Contact');
    if (last && t - last.t < REPORT.contactGroupSeconds) {
      last.value = (last.value ?? 1) + 1;
      return;
    }
    tl.push({ t, ...entry, value: 1 });
    return;
  }
  tl.push({ t, ...entry });
}

/** A soldier fired. `damage` is what the hit took off; `killed` when it finished the target. */
export function reportShot(world: World, unit: Unit, target: Zombie, damage: number, killed: boolean): void {
  const r = world.report;
  const s = r.unitStats[unit.id];
  if (!s) return;
  const firstShot = Object.values(r.unitStats).every((x) => x.shots === 0);
  s.shots++;
  s.roundsSpent++;
  if (damage > 0) {
    s.hits++;
    s.damageDealt += damage;
  }
  if (killed) {
    s.kills++;
    if (r.killLog.length < REPORT.killLogCap) {
      r.killLog.push({ t: seconds(world.tick), killerId: unit.id, victimId: target.id, victimType: target.type });
    }
  }
  if (firstShot) addTimeline(world, { kind: 'FirstShot', unitId: unit.id });
  r.recentShotTicks.push(world.tick);
}

/** A zombie struck a soldier. */
export function reportSoldierDamage(world: World, target: Unit, zombie: Zombie, damage: number): void {
  const s = world.report.unitStats[target.id];
  if (!s) return;
  s.damageTaken += damage;
  s.damageByType[zombie.type] = (s.damageByType[zombie.type] ?? 0) + damage;
  if (!isAlive(target)) {
    s.diedAt = seconds(world.tick);
    s.killedBy = { type: zombie.type, id: zombie.id };
    addTimeline(world, { kind: 'Casualty', unitId: target.id, value: zombie.id, zombieType: zombie.type });
  }
}

/** Once per tick, after everything else moved (see stepWorld). */
export function stepReport(world: World): void {
  const r = world.report;
  const tps = SIM_CONFIG.ticksPerSecond;
  for (const u of world.units) {
    const s = r.unitStats[u.id];
    if (!s) continue;
    const last = r.lastPos[u.id];
    if (last) s.distanceMoved += Math.hypot(u.pos.x - last.x, u.pos.y - last.y);
    r.lastPos[u.id] = { x: u.pos.x, y: u.pos.y };
    s.hpAtEnd = u.hp;
    if (isAlive(u)) s.timeAlive = seconds(world.tick + 1);
  }
  const window = REPORT.noiseBurstWindow * tps;
  r.recentShotTicks = r.recentShotTicks.filter((t) => world.tick - t < window);
  if (r.recentShotTicks.length >= REPORT.noiseBurstShots && (r.lastBurstTick === null || world.tick - r.lastBurstTick >= window)) {
    r.lastBurstTick = world.tick;
    addTimeline(world, { kind: 'NoiseBurst', value: r.recentShotTicks.length });
    // The soldier who fired last answers for it (TASK 12a barks).
    let shooter: (typeof world.units)[number] | undefined;
    for (const u of world.units) if (isAlive(u) && u.lastShotTick !== null && (!shooter || u.lastShotTick > (shooter.lastShotTick ?? -1))) shooter = u;
    pushEvent(world, 'NoiseBurst', shooter ? { unitId: shooter.id } : {});
  }
  if ((world.tick + 1) % tps === 0) sample(world);
}

function sample(world: World): void {
  const r = world.report;
  const t = seconds(world.tick + 1);
  if (r.history.length < REPORT.historyCap) {
    const shotsThisSecond = r.recentShotTicks.filter((tk) => world.tick - tk < SIM_CONFIG.ticksPerSecond).length;
    const alive = world.units.filter(isAlive);
    r.history.push({
      t,
      shots: shotsThisSecond,
      zombiesAlive: world.zombies.filter(isAlive).length,
      squadHp: r.startHp > 0 ? alive.reduce((s, u) => s + u.hp, 0) / r.startHp : 0,
      squadAmmo: r.startRounds > 0 ? alive.reduce((s, u) => s + roundsOf(u), 0) / r.startRounds : 0,
      alertedZombies: world.zombies.filter((z) => isAlive(z) && (z.targetId !== null || z.investigate !== null)).length,
    });
  }
  for (const u of world.units) {
    if (!isAlive(u)) continue;
    if (r.trace.filter((p) => p.id === u.id).length >= REPORT.traceCapPerUnit) continue;
    r.trace.push({ t, id: u.id, x: Math.round(u.pos.x * 10) / 10, y: Math.round(u.pos.y * 10) / 10 });
  }
}
