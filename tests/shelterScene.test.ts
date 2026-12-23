import { describe, expect, it } from 'vitest';
import { SHELTER_GEOM } from '../src/data/shelterRooms';
import { createBase } from '../src/sim/base/base';
import { MAX_PARTICLES, particleBudget, shouldAnimate } from '../src/render/shelter/ambientMath';
import { cellRect, clampScroll, decayVelocity, fitScale, hatchHitRect, hitTest, moveFocus, nudgeFor, scrollLimits, worldSize } from '../src/render/shelter/geometry';
import { buildShelterView, type ShelterView } from '../src/ui/base/shelterView';
import { applyBaseAction } from '../src/sim/base/actions';
import { OPTIONAL_MODULES } from '../src/data/modules';

const grid = { cols: 3, rows: 3 };
const view = buildShelterView(createBase('geo'));

describe('shelter scene geometry (TASK 14b)', () => {
  it('cells tile the grid without overlap, right of the shaft', () => {
    const a = cellRect(0, 0);
    const b = cellRect(1, 0);
    const c = cellRect(0, 1);
    expect(b.x).toBe(a.x + SHELTER_GEOM.cellW + SHELTER_GEOM.gap);
    expect(c.y).toBe(a.y + SHELTER_GEOM.cellH + SHELTER_GEOM.gap);
    expect(a.x).toBeGreaterThan(SHELTER_GEOM.margin + SHELTER_GEOM.shaftW);
    const last = cellRect(2, 2);
    const size = worldSize(grid);
    expect(last.x + last.w).toBeLessThanOrEqual(size.w);
    expect(last.y + last.h).toBeLessThanOrEqual(size.h);
  });

  it('fits a 360 px phone with cells near 96 css px and tap targets >= 44 css px', () => {
    const dpr = 2;
    const s = fitScale(360 * dpr, 400 * dpr, dpr, grid);
    const cellCss = (SHELTER_GEOM.cellW * s) / dpr;
    expect(cellCss).toBeGreaterThanOrEqual(90);
    expect((worldSize(grid).w * s) / dpr).toBeLessThanOrEqual(360.5);
    const h = hatchHitRect();
    expect(Math.min(h.w, h.h) * (s / dpr)).toBeGreaterThanOrEqual(44);
    // Desktop never exceeds the max scale.
    expect(fitScale(3000, 3000, 1, grid)).toBeLessThanOrEqual(SHELTER_GEOM.maxScale);
  });

  it('scroll clamps; short content centres; inertia decays to zero', () => {
    const lim = scrollLimits(1000, 600, 100, 150);
    expect(lim).toEqual({ min: -100, max: 550 });
    expect(clampScroll(-500, lim)).toBe(-100);
    expect(clampScroll(9999, lim)).toBe(550);
    const short = scrollLimits(200, 600, 100, 100);
    expect(short.min).toBe(short.max);
    let v = 2;
    for (let i = 0; i < 200 && v !== 0; i++) v = decayVelocity(v, 16.67);
    expect(v).toBe(0);
  });

  it('hit tests cells and the hatch; misses the gaps', () => {
    const r = cellRect(1, 2);
    expect(hitTest(r.x + 5, r.y + 5, view.cells)).toEqual({ kind: 'cell', cellId: 'c7' });
    const h = hatchHitRect();
    expect(hitTest(h.x + h.w / 2, h.y + h.h / 2, view.cells)).toEqual({ kind: 'hatch' });
    expect(hitTest(r.x - SHELTER_GEOM.gap / 2, r.y + 5, view.cells)).toBeNull();
  });

  it('arrow focus moves across the grid and stops at edges', () => {
    expect(moveFocus(null, 'right', view.cells)).toBe('c0');
    expect(moveFocus('c0', 'right', view.cells)).toBe('c1');
    expect(moveFocus('c1', 'down', view.cells)).toBe('c4');
    expect(moveFocus('c4', 'down', view.cells)).toBe('c7');
    expect(moveFocus('c7', 'down', view.cells)).toBe('c7');
    expect(moveFocus('c3', 'left', view.cells)).toBe('c3');
  });

  it('nudges a low room above a bottom sheet', () => {
    const r = cellRect(0, 2);
    const s = 1;
    const scroll = nudgeFor(r, s, 0, 800, 100, 0.55);
    expect((r.y + r.h) * s - scroll).toBeLessThanOrEqual(800 * 0.45 + 1e-6);
    expect(nudgeFor(cellRect(0, 0), s, 0, 2000, 0, 0.3)).toBe(0);
  });
});

describe('shelter ambient (TASK 14d)', () => {
  it('reduced motion or the setting off means no animation', () => {
    expect(shouldAnimate({ shelterAnimations: true, reduceMotion: false })).toBe(true);
    expect(shouldAnimate({ shelterAnimations: true, reduceMotion: true })).toBe(false);
    expect(shouldAnimate({ shelterAnimations: false, reduceMotion: false })).toBe(false);
  });

  it('particles stay under the cap even with every room built at L3', () => {
    let b = { ...createBase('full'), slots: 7, stock: { ...createBase('full').stock, scrap: 999, parts: 999, rations: 999, intel: 999 } };
    OPTIONAL_MODULES.forEach((id, i) => (b = applyBaseAction(b, { type: 'Build', moduleId: id, slot: i + 1 })));
    for (const id of [...OPTIONAL_MODULES, 'commandPost', 'storage'] as const)
      for (let k = 0; k < 2; k++) b = applyBaseAction({ ...b, stock: { ...b.stock, scrap: 999, parts: 999, rations: 999, intel: 999 } }, { type: 'Upgrade', moduleId: id });
    const v: ShelterView = buildShelterView(b);
    const total = [...particleBudget(v).values()].reduce((a, n) => a + n, 0);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(MAX_PARTICLES);
  });
});
