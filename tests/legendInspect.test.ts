import { describe, expect, it } from 'vitest';
import { ART_KIND_IDS, artKind } from '../src/data/art/kinds';
import { MARKERS } from '../src/data/visuals';
import { t } from '../src/i18n/en';
import { MARKER_SHAPES_WITH_ART } from '../src/render/art/draw/markers';
import { pointsOfInterest } from '../src/render/lodPoi';
import { legendGroups } from '../src/ui/viewmodels/legendVM';
import { inspectTile } from '../src/ui/viewmodels/inspectVM';
import { TILE } from '../src/sim/map';
import { makeSoldier, makeZombie, testWorld } from './helpers';

describe('legend', () => {
  it('has a row with a name and rule for every marker and every legend kind', () => {
    const rows = legendGroups().flatMap((g) => g.rows);
    for (const m of MARKERS) {
      const row = rows.find((r) => r.id === m.id);
      expect(row?.name, m.id).toBeTruthy();
      expect(row?.rule, m.id).toBeTruthy();
    }
    for (const k of ART_KIND_IDS.filter((id) => artKind(id).legend)) {
      expect(t.art.legend.kinds[k], k).toBeDefined();
      expect(rows.some((r) => r.id === k)).toBe(true);
    }
  });

  it('shows one swatch per state for kinds whose states must look different', () => {
    const rows = legendGroups().flatMap((g) => g.rows);
    expect(rows.find((r) => r.id === 'door')?.swatches.length).toBe(2);
    expect(rows.find((r) => r.id === 'container.crate')?.swatches.length).toBe(2);
  });

  it('has canvas art for every marker shape', () => {
    for (const m of MARKERS) expect(MARKER_SHAPES_WITH_ART).toContain(m.shape);
  });
});

describe('inspect card', () => {
  const rows = ['#######', '#.....#', '#..D..#', '#.....#', '#######'];

  function view(world: ReturnType<typeof testWorld>, seenAll = true) {
    return { seen: new Uint8Array(world.map.width * world.map.height).fill(seenAll ? 1 : 0), doors: world.map.doorOpen, visibleZombies: new Set(world.zombies.map((z) => z.id)) };
  }

  it('says unexplored for tiles the squad has not seen', () => {
    const w = testWorld(rows, [makeSoldier(1, { x: 1.5, y: 1.5 })]);
    expect(inspectTile(w, { x: 2, y: 2 }, view(w, false)).name).toBe(t.art.inspect.unexplored[0]);
  });

  it('describes soldiers, visible zombies with their state, doors and walls', () => {
    const w = testWorld(rows, [makeSoldier(1, { x: 1.5, y: 1.5 })], [makeZombie(9, { x: 5.5, y: 3.5 }, { idle: 'sleeping' })]);
    expect(inspectTile(w, { x: 5, y: 3 }, view(w)).rule).toBe(t.art.inspect.states.sleeping);
    expect(inspectTile(w, { x: 0, y: 0 }, view(w)).name).toBe(t.art.legend.kinds.wall[0]);
    const door = { x: 3, y: 2 };
    expect(w.map.tiles[door.y * w.map.width + door.x]).toBe(TILE.Door);
    const di = door.y * w.map.width + door.x;
    w.map.doorOpen[di] = 0;
    expect(inspectTile(w, door, view(w)).name).toContain(t.art.inspect.doorClosed);
    w.map.doorOpen[di] = 1;
    expect(inspectTile(w, door, view(w)).name).toContain(t.art.inspect.doorOpen);
    const hidden = { ...view(w), visibleZombies: new Set<number>() };
    expect(inspectTile(w, { x: 5, y: 3 }, hidden).name).not.toBe(t.zombies.walker);
  });
});

describe('zoom LOD', () => {
  it('lists unsearched seen containers and the objective', () => {
    const w = testWorld(rows2(), [makeSoldier(1, { x: 1.5, y: 1.5 })]);
    w.containers.push({ id: 0, x: 2, y: 1, kind: 'crate', table: 'house', buildingId: -1, state: 'closed', contents: {}, intel: false, item: null });
    const seen = new Uint8Array(w.map.width * w.map.height).fill(1);
    expect(pointsOfInterest(w, seen).some((p) => p.key === 'poi.container')).toBe(true);
    w.containers[0].state = 'searched';
    expect(pointsOfInterest(w, seen).some((p) => p.key === 'poi.container')).toBe(false);
  });
});

function rows2() {
  return ['#####', '#...#', '#####'];
}
