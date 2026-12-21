import { describe, expect, it } from 'vitest';
import { COMBAT } from '../src/data/combat';
import { hasLineOfSight, isBehindCover, tilesOnSegment } from '../src/sim/los';
import { asciiMap } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });

describe('line of sight', () => {
  it('traverses every tile the segment crosses', () => {
    expect(tilesOnSegment(c(0, 0), c(3, 0))).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
    ]);
    const diag = tilesOnSegment(c(0, 0), c(2, 1));
    expect(diag[0]).toEqual({ x: 0, y: 0 });
    expect(diag[diag.length - 1]).toEqual({ x: 2, y: 1 });
  });

  it('is clear on open ground and blocked by walls', () => {
    const map = asciiMap(['.....', '..#..', '.....']);
    expect(hasLineOfSight(map, c(0, 0), c(4, 0))).toBe(true);
    expect(hasLineOfSight(map, c(0, 1), c(4, 1))).toBe(false);
  });

  it('is not blocked by cover or open doors', () => {
    const map = asciiMap(['..C..', '..D..']);
    expect(hasLineOfSight(map, c(0, 0), c(4, 0))).toBe(true);
    expect(hasLineOfSight(map, c(0, 1), c(4, 1))).toBe(true);
  });

  it('cannot slip diagonally between two walls touching at a corner', () => {
    const map = asciiMap(['.#', '#.']);
    expect(hasLineOfSight(map, c(0, 0), c(1, 1))).toBe(false);
  });

  it('is symmetric', () => {
    const map = asciiMap(['......', '.#....', '...#..', '......']);
    for (const [a, b] of [
      [c(0, 0), c(5, 3)],
      [c(0, 3), c(5, 0)],
      [c(2, 0), c(2, 3)],
    ]) {
      expect(hasLineOfSight(map, a, b)).toBe(hasLineOfSight(map, b, a));
    }
  });
});

describe('cover', () => {
  const map = asciiMap(['.........', '......C..', '.........']);

  it('applies when cover is between shooter and a target right behind it', () => {
    expect(isBehindCover(map, c(0, 1), c(7, 1), COMBAT.coverReach)).toBe(true);
  });

  it('does not apply from the other side (target in front of the cover)', () => {
    expect(isBehindCover(map, c(0, 1), c(5, 1), COMBAT.coverReach)).toBe(false);
  });

  it('does not apply when the cover is far from the target', () => {
    expect(isBehindCover(map, c(8, 1), c(1, 1), COMBAT.coverReach)).toBe(false);
  });

  it('does not apply when the line of fire misses the cover', () => {
    expect(isBehindCover(map, c(0, 0), c(7, 0), COMBAT.coverReach)).toBe(false);
  });
});
