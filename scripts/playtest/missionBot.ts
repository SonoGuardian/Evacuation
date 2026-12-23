import { STARTING_SQUAD } from '../../src/data/soldiers';
import { SIM_CONFIG } from '../../src/data/sim';
import { moveTo, setFireMode, setGait, useMedkit } from '../../src/sim/commands';
import { SimController } from '../../src/sim/controller';
import { quietRouteLegs, routeStops } from '../../src/sim/quietRoute';
import { extractMissionResult } from '../../src/sim/run/result';
import type { RunMission } from '../../src/sim/run/missionSetup';
import type { MissionResult } from '../../src/sim/run/types';
import { tileOf } from '../../src/sim/types';
import { isAlive } from '../../src/sim/unit';
import { createWorld, type World } from '../../src/sim/world';

/**
 * A scripted "careful player" for automated playtests. Not a human: it reacts instantly, never
 * misclicks and never pauses, but it also never improvises.
 * - reach / retrieve: sneak with fire mode Hold along the quiet route in short legs; on contact
 *   (a zombie chasing) the squad switches to Free fire and keeps moving.
 * - clear: walk with Free fire towards the nearest living zombie.
 * - hold (final): stay in the zone with Free fire.
 * - Medic heals the most wounded ally below 50% HP when medkits remain.
 */
const LEG = 6;
const TICK_LIMIT = SIM_CONFIG.ticksPerSecond * 60 * 10;
const HEAL_BELOW = 0.5;

export function playMission(m: RunMission): MissionResult {
  const ctl = new SimController(
    createWorld(m.seed, m.mission, STARTING_SQUAD, { roster: m.roster, medkits: m.medkits, shelter: m.shelter, packKg: m.packKg, watchpost: m.watchpost }),
    SIM_CONFIG,
  );
  const w = ctl.world;
  const ids = () => w.units.filter(isAlive).map((u) => u.id);
  const type = m.mission.objective.type;
  const stealth = type === 'reach' || type === 'retrieve' || type === 'collect';
  ctl.issue(setGait(ids(), stealth ? 'sneak' : 'walk'));
  ctl.issue(setFireMode(ids(), stealth ? 'hold' : 'free'));
  const waypoints = stealth
    ? quietRouteLegs(w, routeStops(w)).flatMap((leg) => leg.filter((_, j) => (j + 1) % LEG === 0 || j === leg.length - 1))
    : [];
  const items = w.objective.items.map((i) => ({ item: i, tile: tileOf(i.pos) }));
  let next = 0;
  let loud = false;
  for (let t = 0; t < TICK_LIMIT && !w.outcome; t++) {
    if (t % 10 === 0) {
      if (stealth && !loud && w.zombies.some((z) => isAlive(z) && z.targetId !== null)) {
        loud = true;
        ctl.issue(setFireMode(ids(), 'free'));
      }
      tryHeal(ctl, w);
      const idle = w.units.every((u) => !isAlive(u) || u.path.length === 0);
      if (idle && ctl.pendingCommands.length === 0) {
        if (stealth) {
          const prev = waypoints[next - 1];
          const waitForCase = items.some((it) => prev?.x === it.tile.x && prev?.y === it.tile.y && it.item.carriedBy == null);
          if (!waitForCase && next < waypoints.length) ctl.issue(moveTo(ids(), waypoints[next++]));
        } else if (type === 'clear') {
          const target = nearestZombie(w);
          if (target) ctl.issue(moveTo(ids(), target));
        }
      }
    }
    ctl.tick();
  }
  return extractMissionResult(w);
}

function tryHeal(ctl: SimController, w: World): void {
  if (w.medkits !== null && w.medkits <= 0) return;
  const medic = w.units.find((u) => isAlive(u) && u.roleId === 'medic' && !u.heal);
  if (!medic) return;
  const wounded = w.units
    .filter((u) => isAlive(u) && u.hp < u.maxHp * HEAL_BELOW)
    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  if (wounded && !w.units.some((u) => u.heal?.targetId === wounded.id)) ctl.issue(useMedkit(medic.id, wounded.id));
}

function nearestZombie(w: World) {
  const anchor = w.units.find(isAlive);
  if (!anchor) return null;
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (const z of w.zombies) {
    if (!isAlive(z)) continue;
    const d = Math.hypot(z.pos.x - anchor.pos.x, z.pos.y - anchor.pos.y);
    if (d < bestD) { bestD = d; best = tileOf(z.pos); }
  }
  return best;
}
