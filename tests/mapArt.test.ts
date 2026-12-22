import { describe, expect, it } from 'vitest';
import { GRADING } from '../src/data/visuals';
import { ART_KINDS } from '../src/data/art/kinds';
import { FIRST_MISSION, MISSIONS } from '../src/data/missions';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { TILE } from '../src/sim/map';
import { createWorld } from '../src/sim/world';
import { gradeRgb, gradingMatrix, isIdentity } from '../src/render/art/grading';
import { buildMapArt, carRotation } from '../src/render/art/mapArt';
import { trunkAngle } from '../src/render/containerView';
import { activeGrading } from '../src/render/gradingView';

function art(seed: number, mission = FIRST_MISSION) {
  const world = createWorld(seed, mission, STARTING_SQUAD);
  return { world, art: buildMapArt(world.map, world.seed) };
}

describe('map art', () => {
  it('is deterministic for a seed and changes with the seed', () => {
    expect(JSON.stringify(art(7).art)).toBe(JSON.stringify(art(7).art));
    expect(JSON.stringify(art(7).art.ground)).not.toBe(JSON.stringify(art(8).art.ground));
  });

  it('covers every tile with ground, floor or wall, and only uses known kinds', () => {
    for (const mission of MISSIONS) {
      const { world, art: a } = art(3, mission);
      const { width, height } = world.map;
      const covered = new Uint8Array(width * height);
      for (const s of [...a.ground, ...a.floors]) covered[s.y * width + s.x] = 1;
      for (const s of a.walls) if (s.kind === 'wall') covered[s.y * width + s.x] = 1;
      expect(covered.every((c) => c === 1), mission.id).toBe(true);
      for (const s of [...a.ground, ...a.decals, ...a.floors, ...a.props, ...a.walls]) expect(ART_KINDS[s.kind], s.kind).toBeDefined();
    }
  });

  it('draws a wall on every wall tile and a window on every window tile', () => {
    const { world, art: a } = art(5);
    const m = world.map;
    const at = (kind: string) => new Set(a.walls.filter((s) => s.kind === kind).map((s) => s.y * m.width + s.x));
    const walls = at('wall');
    const windows = at('window');
    m.tiles.forEach((t, i) => {
      expect(walls.has(i)).toBe(t === TILE.Wall);
      expect(windows.has(i)).toBe(t === TILE.Window);
    });
  });

  it('gives every prop tile art and a shadow towards the bottom-right', () => {
    const { world, art: a } = art(11);
    const propTiles = world.map.props.reduce((n, p) => n + (p.kind === 'car' ? 1 : p.w * p.h), 0);
    expect(a.props.length).toBe(propTiles);
    const cars = a.props.filter((s) => s.kind.startsWith('prop.') && (s.w > 1 || s.h > 1));
    for (const c of cars) expect(c.rot % 180 === 0 ? c.h > c.w : c.w > c.h, `${c.kind} rot ${c.rot}`).toBe(true);
    expect(a.props.some((s) => s.state === 'wrecked')).toBe(true);
  });

  it('marks roads with lanes or crosswalks and puts curbs on the pavement', () => {
    const { art: a } = art(4, MISSIONS.find((m) => m.id === 'district') ?? FIRST_MISSION);
    expect(a.decals.some((d) => d.kind === 'decal.lane')).toBe(true);
    expect(a.decals.some((d) => d.kind === 'decal.crosswalk')).toBe(true);
    expect(a.decals.some((d) => d.kind === 'decal.curb')).toBe(true);
  });
});

describe('car trunks', () => {
  it('puts the rear of the car on the trunk tile, and the trunk overlay faces it', () => {
    const W = 10;
    const vertical = { kind: 'car' as const, x: 2, y: 3, w: 1, h: 2 };
    expect(carRotation(vertical, 1, new Set([4 * W + 2]), W)).toBe(0);
    expect(carRotation(vertical, 0, new Set([3 * W + 2]), W)).toBe(180);
    const horizontal = { kind: 'car' as const, x: 2, y: 3, w: 2, h: 1 };
    expect(carRotation(horizontal, 0, new Set([3 * W + 2]), W)).toBe(90);
    expect(carRotation(horizontal, 1, new Set([3 * W + 3]), W)).toBe(270);
    const map = { props: [vertical, { ...horizontal, y: 6 }] } as unknown as Parameters<typeof trunkAngle>[0];
    expect(trunkAngle(map, 2, 4)).toBe(0);
    expect(trunkAngle(map, 2, 3)).toBe(180);
    expect(trunkAngle(map, 2, 6)).toBe(90);
    expect(trunkAngle(map, 3, 6)).toBe(270);
  });
});

describe('colour grading', () => {
  it('leaves colours alone in the original style', () => {
    expect(isIdentity(gradingMatrix(GRADING.original))).toBe(true);
  });

  it('desaturates and cools in the grim style', () => {
    const m = gradingMatrix(activeGrading('grim'));
    const [r, , b] = gradeRgb(m, 180, 60, 40); // a saturated red
    expect(r - b).toBeLessThan(180 - 40);
    const grey = gradeRgb(m, 128, 128, 128);
    expect(grey[2]).toBeGreaterThan(grey[0]); // cool tint
    expect(gradeRgb(m, 0, 0, 0).every((v) => v <= 12)).toBe(true);
  });
});
