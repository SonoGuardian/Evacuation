import { describe, expect, it } from 'vitest';
import { COLLECT, HINTS, REACH, RETRIEVE } from '../src/data/objectives';
import { DISTRICT_MISSION, DISTRICT_RETRIEVE_MISSION, FIRST_MISSION } from '../src/data/missions';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { SIM_CONFIG } from '../src/data/sim';
import { applyDamage } from '../src/sim/combat';
import { applyIntel, exploredShare } from '../src/sim/explore';
import { carriedCount, createObjectiveState, hintCenter } from '../src/sim/objective';
import { makeHint } from '../src/sim/objectivePlacement';
import { Rng } from '../src/sim/rng';
import { type Vec2, tileCenter } from '../src/sim/types';
import { createWorld } from '../src/sim/world';
import { makeSoldier, runTicks, testController, testWorld } from './helpers';

const TPS = SIM_CONFIG.ticksPerSecond;
const c = (x: number, y: number): Vec2 => ({ x: x + 0.5, y: y + 0.5 });
const OPEN = Array.from({ length: 5 }, () => '..............');

describe('hint circles', () => {
  it('are deterministic and always contain the target', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const a = makeHint(new Rng(seed));
      expect(makeHint(new Rng(seed))).toEqual(a);
      expect(Math.hypot(a.offset.x, a.offset.y)).toBeLessThan(a.radius);
      expect(Math.hypot(a.offset.x, a.offset.y)).toBeGreaterThan(0);
    }
    for (const m of [FIRST_MISSION, DISTRICT_MISSION, DISTRICT_RETRIEVE_MISSION]) {
      const w = createWorld(5, m, STARTING_SQUAD);
      const again = createWorld(5, m, STARTING_SQUAD);
      expect(again.objective.items).toEqual(w.objective.items);
      for (const item of w.objective.items) {
        expect(item.hint).not.toBeNull();
        const h = item.hint!;
        const centre = hintCenter(item.pos, h);
        expect(Math.hypot(centre.x - item.pos.x, centre.y - item.pos.y)).toBeLessThan(h.radius);
      }
    }
    expect(createWorld(5, FIRST_MISSION, STARTING_SQUAD).objective.zoneHint).not.toBeNull();
  });

  it('disappear once a soldier sees the target', () => {
    const w = testWorld(OPEN, [makeSoldier(1, c(1, 2))]);
    w.objective = createObjectiveState(RETRIEVE);
    w.objective.zone = { x: 13, y: 2 };
    w.objective.items = [{ pos: c(6, 2), carriedBy: null, searchTimer: 0, hint: { offset: { x: 2, y: 0 }, radius: 7 } }];
    runTicks(testController(w), 1);
    expect(w.objective.items[0].hint).toBeNull();
  });
});

describe('intel', () => {
  it('reveals an area around the hint and tightens it (target stays inside)', () => {
    const w = createWorld(3, DISTRICT_MISSION, STARTING_SQUAD);
    const item = w.objective.items[0];
    const before = { ...item.hint!, offset: { ...item.hint!.offset } };
    const share = exploredShare(w);
    applyIntel(w, w.units[0].id);
    expect(item.hint!.radius).toBeCloseTo(before.radius * HINTS.intelTighten);
    expect(Math.hypot(item.hint!.offset.x, item.hint!.offset.y)).toBeLessThan(item.hint!.radius);
    expect(w.reveals.length).toBe(1);
    expect(exploredShare(w)).toBeGreaterThan(share);
    const centre = hintCenter(item.pos, before);
    expect(w.reveals[0]).toMatchObject({ x: centre.x, y: centre.y, radius: HINTS.intelRevealRadius });
    expect(w.events.some((e) => e.type === 'IntelFound')).toBe(true);
  });

  it('comes from a searched container', () => {
    const w = createWorld(3, DISTRICT_MISSION, STARTING_SQUAD);
    const u = w.units[0];
    w.containers = [{ id: 0, x: Math.floor(u.pos.x) + 1, y: Math.floor(u.pos.y), kind: 'locker', table: 'police', buildingId: -1, state: 'closed', contents: {}, intel: true, item: null }];
    const ctl = testController(w);
    ctl.issue({ type: 'Search', unitIds: [u.id], unitId: u.id, containerId: 0 });
    runTicks(ctl, 5 * TPS);
    expect(w.reveals.length).toBe(1);
  });
});

describe('exploration counter', () => {
  it('grows as the squad looks around and is deterministic', () => {
    const run = () => {
      const w = createWorld(9, FIRST_MISSION, STARTING_SQUAD);
      runTicks(testController(w), 2);
      return w;
    };
    const w = run();
    expect(w.exploredCount).toBeGreaterThan(0);
    expect(run().explored).toEqual(w.explored);
    expect(exploredShare(w)).toBeLessThan(1);
  });
});

describe('collect objective', () => {
  function collectWorld(): ReturnType<typeof testWorld> {
    const w = testWorld(OPEN, [makeSoldier(1, c(1, 0)), makeSoldier(2, c(1, 4))]);
    w.objective = createObjectiveState(COLLECT);
    w.objective.zone = { x: 12, y: 2 };
    w.objective.items = [c(1, 0), c(1, 4), c(9, 2)].map((pos) => ({ pos, carriedBy: null, searchTimer: 0, hint: null }));
    return w;
  }
  const search = COLLECT.type === 'collect' ? COLLECT.searchSeconds : 0;

  it('needs 2 of 3 items (two carriers), then extraction', () => {
    const w = collectWorld();
    const ctl = testController(w);
    runTicks(ctl, (search + 0.5) * TPS);
    expect(carriedCount(w.objective)).toBe(2);
    expect(w.objective.items[2].carriedBy).toBeNull();
    for (const u of w.units) {
      u.pos = c(12, 2);
      u.path = [];
    }
    runTicks(ctl, 2 * TPS);
    expect(w.objective.complete).toBe(true);
  });

  it('one item is not enough to extract', () => {
    const w = collectWorld();
    w.units[1].pos = c(5, 4); // out of reach of every site
    const ctl = testController(w);
    runTicks(ctl, (search + 0.5) * TPS);
    expect(carriedCount(w.objective)).toBe(1);
    for (const u of w.units) u.pos = c(12, 2);
    runTicks(ctl, 3 * TPS);
    expect(w.objective.complete).toBe(false);
  });

  it("a carrier's death drops the item where they fell; another soldier can pick it up", () => {
    const w = collectWorld();
    const ctl = testController(w);
    runTicks(ctl, (search + 0.5) * TPS);
    const second = w.units[1];
    second.pos = c(5, 3);
    applyDamage(w, second, 10_000);
    runTicks(ctl, 1);
    const dropped = w.objective.items.find((i) => i.carriedBy === null && Math.abs(i.pos.x - 5.5) < 1e-6);
    expect(dropped).toBeDefined();
    expect(carriedCount(w.objective)).toBe(1);
    w.units[0].pos = c(5, 2);
    runTicks(ctl, (search + 0.5) * TPS);
    expect(carriedCount(w.objective)).toBe(2);
    expect(w.objective.items.filter((i) => i.carriedBy === 1).length).toBe(2);
  });

  it('places its sites in distinct buildings, deterministically', () => {
    const w = createWorld(11, DISTRICT_MISSION, STARTING_SQUAD);
    expect(w.objective.type).toBe('collect');
    expect(w.objective.items.length).toBe(3);
    const ids = w.objective.items.map((i) => w.map.buildingId[Math.floor(i.pos.y) * w.map.width + Math.floor(i.pos.x)]);
    expect(new Set(ids).size).toBe(3);
    expect(ids.every((id) => id >= 0)).toBe(true);
  });
});

describe('reach zone hint', () => {
  it('goes away when the zone is seen', () => {
    const w = testWorld(OPEN, [makeSoldier(1, c(1, 2))]);
    w.objective = createObjectiveState(REACH);
    w.objective.zone = { x: 10, y: 2 };
    w.objective.zoneHint = { offset: { x: 1, y: 1 }, radius: 7 };
    runTicks(testController(w), 1);
    expect(w.objective.zoneHint).toBeNull();
    expect(tileCenter(w.objective.zone!)).toEqual(c(10, 2));
  });
});
