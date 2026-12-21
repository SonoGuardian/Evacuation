import { describe, expect, it } from 'vitest';
import { DISTRICT_MISSION, FIRST_MISSION, type MissionConfig } from '../src/data/missions';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { SIM_CONFIG } from '../src/data/sim';
import { moveTo, setFireMode, setGait } from '../src/sim/commands';
import { SimController } from '../src/sim/controller';
import { tileOf } from '../src/sim/types';
import { referenceRoute, routeStops } from '../src/sim/quietRoute';
import { createWorld } from '../src/sim/world';

/**
 * Acceptance: a mission can be finished without firing a shot (quiet-route guarantee + sneak).
 * Played like a careful player: the squad sneaks with fire mode Hold and moves as one group in
 * short legs along the shortest route (spawn -> case -> extraction), waiting for everyone each leg.
 */
const LEG = 6;

function quietRun(mission: MissionConfig, seed: number) {
  const ctl = new SimController(createWorld(seed, mission, STARTING_SQUAD), SIM_CONFIG);
  const w = ctl.world;
  const ids = w.units.map((u) => u.id);
  ctl.issue(setGait(ids, 'sneak'));
  ctl.issue(setFireMode(ids, 'hold'));
  const stops = routeStops(w);
  const waypoints = stops.slice(1).flatMap((stop, i) => {
    const leg = referenceRoute(w, [stops[i], stop]).slice(1);
    return leg.filter((_, j) => (j + 1) % LEG === 0 || j === leg.length - 1);
  });
  const itemTile = w.objective.item ? tileOf(w.objective.item.pos) : null;
  let next = 0;
  for (let t = 0; t < 20 * 60 * 8 && !w.outcome; t++) {
    const idle = w.units.every((u) => u.diedAt !== null || u.path.length === 0);
    const atItem = itemTile && waypoints[next - 1]?.x === itemTile.x && waypoints[next - 1]?.y === itemTile.y;
    const waitForCase = atItem && w.objective.item?.carriedBy == null;
    if (idle && !waitForCase && next < waypoints.length && ctl.pendingCommands.length === 0) {
      ctl.issue(moveTo(ids, waypoints[next++]));
    }
    ctl.tick();
  }
  return w;
}

describe('quiet run (no shots)', () => {
  for (const mission of [FIRST_MISSION, DISTRICT_MISSION]) {
    it(`${mission.id}: sneak + hold reaches extraction on 20 seeds without a shot`, () => {
      const results = [];
      for (let seed = 1; seed <= 20; seed++) {
        const w = quietRun(mission, seed);
        results.push([seed, w.outcome, w.stats.shotsFired]);
      }
      expect(results.filter((r) => r[1] !== 'extracted' || r[2] !== 0)).toEqual([]);
    });
  }
});
