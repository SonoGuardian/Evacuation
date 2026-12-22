import { describe, expect, it } from 'vitest';
import { DISTRICT_MISSION, FIRST_MISSION, type MissionConfig } from '../src/data/missions';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { SIM_CONFIG } from '../src/data/sim';
import { moveTo, setFireMode, setGait } from '../src/sim/commands';
import { SimController } from '../src/sim/controller';
import { tileOf } from '../src/sim/types';
import { OBJECTIVE_PLACEMENT } from '../src/data/objectives';
import { quietRouteLegs, referenceRoute, routeStops } from '../src/sim/quietRoute';
import { createWorld } from '../src/sim/world';

/**
 * Acceptance: a mission can be finished without firing a shot (quiet-route guarantee + sneak).
 * Played like a careful player: the squad sneaks with fire mode Hold and moves as one group in
 * short legs along the quiet route (the detour; the shortest route is guarded) (spawn -> case -> extraction), waiting for everyone each leg.
 */
const LEG = 6;

function quietRun(mission: MissionConfig, seed: number) {
  const ctl = new SimController(createWorld(seed, mission, STARTING_SQUAD), SIM_CONFIG);
  const w = ctl.world;
  const ids = w.units.map((u) => u.id);
  ctl.issue(setGait(ids, 'sneak'));
  ctl.issue(setFireMode(ids, 'hold'));
  const stops = routeStops(w);
  const waypoints = quietRouteLegs(w, stops).flatMap((leg) =>
    leg.filter((_, j) => (j + 1) % LEG === 0 || j === leg.length - 1),
  );
  const items = w.objective.items.map((i) => ({ item: i, tile: tileOf(i.pos) }));
  let next = 0;
  for (let t = 0; t < 20 * 60 * 8 && !w.outcome; t++) {
    const idle = w.units.every((u) => u.diedAt !== null || u.path.length === 0);
    const prev = waypoints[next - 1];
    const waitForCase = items.some((it) => prev?.x === it.tile.x && prev?.y === it.tile.y && it.item.carriedBy == null);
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
    }, 30_000); // 20 full missions on the large map
  }
});

describe('loud route', () => {
  for (const mission of [FIRST_MISSION, DISTRICT_MISSION]) {
    it(`${mission.id}: the shortest route is guarded by zombies on 20 seeds`, () => {
      const P = OBJECTIVE_PLACEMENT;
      const bare = [];
      for (let seed = 1; seed <= 20; seed++) {
        const w = createWorld(seed, mission, STARTING_SQUAD);
        const loud = referenceRoute(w, routeStops(w));
        const near = w.zombies.filter((z) => loud.some((t) => Math.hypot(t.x + 0.5 - z.pos.x, t.y + 0.5 - z.pos.y) < P.loudRouteGuard));
        if (near.length === 0) bare.push(seed);
      }
      expect(bare).toEqual([]);
    });
  }
});
