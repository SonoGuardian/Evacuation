import { describe, expect, it } from 'vitest';
import { FIRST_MISSION } from '../src/data/missions';
import { FORMATIONS, FORMATION_CYCLE, nextFormation } from '../src/data/formations';
import { moveTo, setFormation } from '../src/sim/commands';
import { facing8, formationSlots, planGroupMove } from '../src/sim/formation';
import { isWalkable } from '../src/sim/map';
import { snapshot } from '../src/sim/world';
import { makeController, makeSoldier, runTicks, testController, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });
const DIRS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => ({ x, y }))).filter((d) => d.x || d.y);
const OPEN = Array.from({ length: 24 }, () => '........................');
const quiet = { ammo: 0, spareMags: 0, fireMode: 'hold' as const };

/** Two assaults, a marksman and a medic in a 2x2 block at the left of an open map. */
function squad() {
  return [
    makeSoldier(1, c(2, 11), { ...quiet, roleId: 'assault' }),
    makeSoldier(2, c(3, 11), { ...quiet, roleId: 'marksman' }),
    makeSoldier(3, c(2, 12), { ...quiet, roleId: 'medic' }),
    makeSoldier(4, c(3, 12), { ...quiet, roleId: 'assault' }),
  ];
}

describe('formations', () => {
  it('cycles Free -> Column -> Line -> Wedge -> Free', () => {
    expect(FORMATION_CYCLE.map(nextFormation)).toEqual(['column', 'line', 'wedge', 'free']);
  });

  it('snaps facing to 8 directions', () => {
    expect(facing8({ x: 0, y: 0 }, { x: 10, y: 1 })).toEqual({ x: 1, y: 0 });
    expect(facing8({ x: 0, y: 0 }, { x: 5, y: 5 })).toEqual({ x: 1, y: 1 });
    expect(facing8({ x: 0, y: 0 }, { x: -1, y: -9 })).toEqual({ x: 0, y: -1 });
  });

  it('slots are distinct and deterministic for every formation and facing', () => {
    for (const id of FORMATION_CYCLE.filter((f) => f !== 'free')) {
      for (const dir of DIRS) {
        const a = formationSlots(FORMATIONS[id], { x: 10, y: 10 }, dir);
        const b = formationSlots(FORMATIONS[id], { x: 10, y: 10 }, dir);
        expect(a).toEqual(b);
        expect(a[0]).toEqual({ x: 10, y: 10 });
        expect(new Set(a.map((t) => `${t.x},${t.y}`)).size).toBe(a.length);
      }
    }
  });

  it('column facing east lines up behind the leader in role order', () => {
    const world = testWorld(OPEN, squad(), []);
    world.formation = 'column';
    const plan = planGroupMove(world, [1, 2, 3, 4], { x: 15, y: 11 });
    // Assault (lowest id) leads, then the other assault, then medic, marksman at the rear.
    expect(plan.get(1)).toEqual({ x: 15, y: 11 });
    expect(plan.get(4)).toEqual({ x: 14, y: 11 });
    expect(plan.get(3)).toEqual({ x: 13, y: 11 });
    expect(plan.get(2)).toEqual({ x: 12, y: 11 });
  });

  it('wedge puts an assault at the tip', () => {
    const world = testWorld(OPEN, squad(), []);
    world.formation = 'wedge';
    for (const dir of DIRS) {
      const target = { x: 12 + dir.x * 6, y: 12 + dir.y * 6 };
      world.units.forEach((u, i) => (u.pos = c(12 - dir.x * 4 + (i % 2), 12 - dir.y * 4 + Math.floor(i / 2))));
      const plan = planGroupMove(world, [1, 2, 3, 4], target);
      expect(plan.get(1)).toEqual(target);
    }
  });

  it('slots on walls snap to walkable tiles and no two units share a tile', () => {
    const map = ['............', '............', '#####.######', '............', '............'];
    for (const formation of ['line', 'wedge', 'column'] as const) {
      const world = testWorld(map, squad().map((u, i) => ({ ...u, pos: c(i, 4) })), []);
      world.formation = formation;
      const plan = planGroupMove(world, [1, 2, 3, 4], { x: 5, y: 2 });
      const tiles = [...plan.values()];
      expect(tiles).toHaveLength(4);
      for (const t of tiles) expect(isWalkable(world.map, t.x, t.y)).toBe(true);
      expect(new Set(tiles.map((t) => `${t.x},${t.y}`)).size).toBe(4);
    }
  });

  it('single-unit moves ignore the formation', () => {
    const world = testWorld(OPEN, squad(), []);
    world.formation = 'line';
    expect(planGroupMove(world, [2], { x: 15, y: 11 }).get(2)).toEqual({ x: 15, y: 11 });
  });

  it('synchronized arrival: the group arrives within 1 tick of each other', () => {
    for (const formation of ['line', 'wedge', 'column'] as const) {
      const world = testWorld(OPEN, squad(), []);
      const ctl = testController(world);
      ctl.issue(setFormation(formation));
      ctl.issue(moveTo([1, 2, 3, 4], { x: 16, y: 11 }));
      const arrived = new Map<number, number>();
      for (let t = 0; t < 400 && arrived.size < 4; t++) {
        ctl.tick();
        for (const u of world.units) if (!arrived.has(u.id) && u.path.length === 0 && world.tick > 1) arrived.set(u.id, world.tick);
      }
      const ticks = [...arrived.values()];
      expect([formation, Math.max(...ticks) - Math.min(...ticks)]).toEqual([formation, expect.any(Number)]);
      expect(Math.max(...ticks) - Math.min(...ticks)).toBeLessThanOrEqual(1);
      expect(world.units.every((u) => u.orderSpeedFactor === 1)).toBe(true);
    }
  });

  it('is deterministic with formation orders', () => {
    const run = () => {
      const ctl = makeController(9, FIRST_MISSION);
      ctl.issue(setFormation('wedge'));
      ctl.issue(moveTo([1, 2, 3, 4], { x: 20, y: 10 }));
      runTicks(ctl, 200);
      ctl.issue(setFormation('column'));
      ctl.issue(moveTo([1, 2, 3, 4], { x: 5, y: 15 }));
      runTicks(ctl, 300);
      return snapshot(ctl.world);
    };
    expect(run()).toBe(run());
  });
});
