import type { MissionConfig } from '../../src/data/missions';
import { SIM_CONFIG } from '../../src/data/sim';
import { STARTING_SQUAD } from '../../src/data/soldiers';
import { endRewardAmount } from '../../src/sim/run/rewards';
import { moveTo, search, setFireMode, setGait } from '../../src/sim/commands';
import type { Container } from '../../src/sim/containers';
import { SimController } from '../../src/sim/controller';
import { carriedCount } from '../../src/sim/objective';
import { findPath } from '../../src/sim/pathfinding';
import { type TilePos, type Vec2, tileOf } from '../../src/sim/types';
import { isAlive } from '../../src/sim/unit';
import { createWorld, type World } from '../../src/sim/world';

/**
 * Single-mission bots for the TASK 8 playtest protocol (README "Playtesting maps").
 * Both know where the objective items really are (a player has hint circles), so they are a best case.
 * - rush: walk, fire mode Free, straight to the objective by the shortest path, never search.
 * - explore: sneak with fire mode Hold (Free once something chases), search the nearest known
 *   containers until the exploration budget is spent, then do the objective.
 */
export type BotStyle = 'rush' | 'explore';

const TPS = SIM_CONFIG.ticksPerSecond;
const TICK_LIMIT = TPS * 60 * 10;
/** Explore bot: seconds spent looting before it turns to the objective, per map. */
const EXPLORE_BUDGET: Record<string, number> = { block: 120, district: 200 };
/** Reward tier used to value a mission's end reward in the income share. */
const INCOME_TIER = 2;

export interface MissionMetrics {
  seed: number;
  mission: string;
  style: BotStyle;
  success: boolean;
  minutes: number;
  deaths: number;
  shots: number;
  rounds: number;
  silent: boolean;
  exploredPct: number;
  buildingsPct: number;
  /** Items found in containers (only brought home on success). */
  found: number;
  /** Found items + end reward (tier 2 ammo), success only. */
  income: number;
  /** Found items / income, success only. */
  lootShare: number;
  reinforcementGroups: number;
}

export function playBot(seed: number, mission: MissionConfig, style: BotStyle): MissionMetrics {
  const ctl = new SimController(createWorld(seed, mission, STARTING_SQUAD), SIM_CONFIG);
  const w = ctl.world;
  const ids = () => w.units.filter(isAlive).map((u) => u.id);
  const quiet = style === 'explore';
  ctl.issue(setGait(ids(), quiet ? 'sneak' : 'walk'));
  ctl.issue(setFireMode(ids(), quiet ? 'hold' : 'free'));
  const budget = quiet ? (EXPLORE_BUDGET[mission.id.startsWith('district') ? 'district' : 'block'] ?? 150) * TPS : 0;
  let loud = !quiet;
  const unreachable = new Set<number>();
  for (let t = 0; t < TICK_LIMIT && !w.outcome; t++) {
    if (t % 10 === 0) {
      if (!loud && w.zombies.some((z) => isAlive(z) && z.targetId !== null)) {
        loud = true;
        ctl.issue(setFireMode(ids(), 'free'));
      }
      const busy = w.units.some((u) => isAlive(u) && (u.path.length > 0 || u.search));
      if (!busy && ctl.pendingCommands.length === 0) {
        const c = t < budget ? nextContainer(w, unreachable) : null;
        if (c) {
          const nearest = closest(w, { x: c.x + 0.5, y: c.y + 0.5 });
          if (nearest !== null) {
            ctl.issue(search(nearest, c.id));
            const others = ids().filter((id) => id !== nearest);
            if (others.length) ctl.issue(moveTo(others, { x: c.x, y: c.y }));
          }
        } else {
          const goal = objectiveGoal(w);
          if (goal) ctl.issue(moveTo(ids(), goal));
        }
      }
    }
    ctl.tick();
  }
  return metrics(w, seed, mission, style);
}

/** Nearest closed container that is outdoors or in a building the squad has entered or can see. */
export function nextContainer(w: World, unreachable: Set<number>): Container | null {
  const c0 = centroid(w);
  if (!c0) return null;
  const from = tileOf(c0);
  const open = w.containers
    .filter((c) => c.state === 'closed' && !unreachable.has(c.id))
    .sort((a, b) => Math.hypot(a.x - c0.x, a.y - c0.y) - Math.hypot(b.x - c0.x, b.y - c0.y));
  for (const c of open.slice(0, 4)) {
    if (findPath(w.map, from, { x: c.x, y: c.y }) || neighbourReachable(w, from, c)) return c;
    unreachable.add(c.id);
  }
  return open.length > 4 ? nextContainer(w, unreachable) : null;
}

function neighbourReachable(w: World, from: TilePos, c: Container): boolean {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (findPath(w.map, from, { x: c.x + dx, y: c.y + dy })) return true;
  return false;
}

/** Next objective step: an uncarried item while more are needed, else the zone; nearest zombie for clear. */
export function objectiveGoal(w: World): TilePos | null {
  const o = w.objective;
  if (o.type === 'clear') {
    const z = w.zombies.find(isAlive);
    return z ? tileOf(z.pos) : null;
  }
  if (o.type === 'hold') return o.zone;
  if (o.need > 0 && carriedCount(o) < o.need) {
    const c0 = centroid(w) ?? { x: 0, y: 0 };
    const item = o.items
      .filter((i) => i.carriedBy === null)
      .sort((a, b) => Math.hypot(a.pos.x - c0.x, a.pos.y - c0.y) - Math.hypot(b.pos.x - c0.x, b.pos.y - c0.y))[0];
    if (item) return tileOf(item.pos);
  }
  return o.zone;
}

function centroid(w: World): Vec2 | null {
  const alive = w.units.filter(isAlive);
  if (!alive.length) return null;
  return { x: alive.reduce((s, u) => s + u.pos.x, 0) / alive.length, y: alive.reduce((s, u) => s + u.pos.y, 0) / alive.length };
}

export function closest(w: World, p: Vec2): number | null {
  const alive = w.units.filter(isAlive).sort((a, b) => Math.hypot(a.pos.x - p.x, a.pos.y - p.y) - Math.hypot(b.pos.x - p.x, b.pos.y - p.y));
  return alive[0]?.id ?? null;
}

function metrics(w: World, seed: number, mission: MissionConfig, style: BotStyle): MissionMetrics {
  const e = w.report.explore;
  const success = w.outcome !== null && w.outcome !== 'failed';
  const found = Object.values(w.found).reduce((a, b) => a + b, 0);
  const o = w.objective;
  const reward = endRewardAmount('ammo', INCOME_TIER) + (o.need > 0 ? 1 : 0);
  return {
    seed,
    mission: mission.id,
    style,
    success,
    minutes: w.tick / TPS / 60,
    deaths: w.units.filter((u) => !isAlive(u)).length,
    shots: w.stats.shotsFired,
    rounds: w.stats.roundsSpent,
    silent: success && w.stats.shotsFired <= 2,
    exploredPct: e.exploredPct,
    buildingsPct: e.buildingsTotal ? Math.round((100 * e.buildingsEntered) / e.buildingsTotal) : 0,
    found,
    income: success ? found + reward : 0,
    lootShare: success && found + reward > 0 ? found / (found + reward) : 0,
    reinforcementGroups: e.reinforcementGroups,
  };
}
