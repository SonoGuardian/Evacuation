import { describe, expect, it } from 'vitest';
import { RESOURCE_IDS } from '../src/data/resources';
import { SHELTER_LAYOUT, type ShelterLayout, validateLayout } from '../src/data/shelterLayout';
import { applyBaseAction } from '../src/sim/base/actions';
import { createBase } from '../src/sim/base/base';
import { stockCaps } from '../src/sim/base/effects';
import type { BaseState } from '../src/sim/base/types';
import { buildShelterView, fillStage } from '../src/ui/base/shelterView';

const rich = (b: BaseState): BaseState => ({ ...b, stock: { ...b.stock, scrap: 20, parts: 12, rations: 10, intel: 6 }, expansionPoints: 3 });
const mid = (): BaseState => {
  let b = rich(createBase('mid'));
  b = applyBaseAction(b, { type: 'Build', moduleId: 'workshop', slot: 1 });
  b = applyBaseAction(b, { type: 'Build', moduleId: 'barracks', slot: 2 });
  return b;
};

describe('shelter layout (TASK 14a)', () => {
  it('the default layout is valid', () => {
    expect(validateLayout(SHELTER_LAYOUT)).toEqual([]);
  });

  it('catches broken layouts', () => {
    const missing: ShelterLayout = { ...SHELTER_LAYOUT, cells: SHELTER_LAYOUT.cells.filter((c) => c.slotIndex !== 6) };
    expect(validateLayout(missing).some((e) => e.startsWith('slot 6'))).toBe(true);
    const overlap: ShelterLayout = { ...SHELTER_LAYOUT, cells: SHELTER_LAYOUT.cells.map((c) => (c.id === 'c8' ? { ...c, col: 1, row: 2 } : c)) };
    expect(validateLayout(overlap)).toContain('overlapping cells');
    const cut: ShelterLayout = { ...SHELTER_LAYOUT, links: SHELTER_LAYOUT.links.filter((k) => !(k.from === 'c0' && k.to === 'c3')) };
    expect(validateLayout(cut).length).toBeGreaterThan(0);
  });
});

describe('shelter view-model (TASK 14a)', () => {
  it('fresh base: two core rooms, three empty slots, four locked below', () => {
    const v = buildShelterView(createBase('fresh'));
    const count = (s: string) => v.cells.filter((c) => c.state === s).length;
    expect([count('core'), count('empty'), count('locked')]).toEqual([2, 3, 4]);
    expect(v.cells.filter((c) => c.state === 'locked').every((c) => c.row >= 1)).toBe(true);
    expect(v.cells.filter((c) => c.next)).toHaveLength(1);
    expect(v.expansion).toMatchObject({ cellId: 'c5', epCost: 1, canAfford: false });
    // Nothing affordable at the start: no build or upgrade badges.
    expect(v.cells.flatMap((c) => c.badges).filter((b) => b === 'upgradeAffordable' || b === 'needsPlacement')).toEqual([]);
    expect(v.figures).toHaveLength(4);
  });

  it('mid base: built rooms carry module, level, dressing and badges', () => {
    const v = buildShelterView(mid());
    const ws = v.cells.find((c) => c.moduleId === 'workshop');
    expect(ws).toMatchObject({ state: 'built', level: 1, cellId: 'c2' });
    const barracks = v.cells.find((c) => c.moduleId === 'barracks');
    expect(barracks?.badges).toContain('draftReady');
    expect(buildShelterView(mid(), { draftSeenAt: 0 }).cells.find((c) => c.moduleId === 'barracks')?.badges).not.toContain('draftReady');
    expect(buildShelterView(mid(), { newlyBuilt: ['workshop'] }).cells.find((c) => c.moduleId === 'workshop')?.badges[0]).toBe('newlyBuilt');
    expect(v.cells.every((c) => c.badges.length <= 2)).toBe(true);
  });

  it('near-cap storage and an empty slot that can be filled', () => {
    const b = rich(createBase('cap'));
    const caps = stockCaps(b);
    const v = buildShelterView({ ...b, stock: { ...b.stock, scrap: caps.scrap } });
    expect(v.cells.find((c) => c.moduleId === 'storage')?.badges).toContain('storageNearCap');
    expect(v.cells.filter((c) => c.state === 'empty').every((c) => c.badges.includes('needsPlacement'))).toBe(true);
  });

  it('fill stages: thresholds, monotonic, never NaN', () => {
    expect([0, 1, 5, 6, 10, 15, 16, 20].map((n) => fillStage(n, 20))).toEqual([0, 1, 1, 2, 2, 3, 4, 4]);
    expect(fillStage(5, 0)).toBe(0);
    let last = 0;
    for (let n = 0; n <= 40; n++) {
      const s = fillStage(n, 40);
      expect(s).toBeGreaterThanOrEqual(last);
      last = s;
    }
    const empty = createBase('e');
    const zero = { ...empty, stock: Object.fromEntries(RESOURCE_IDS.map((id) => [id, 0])) as BaseState['stock'] };
    for (const c of buildShelterView(zero).cells) if (c.fill !== undefined) expect(Number.isNaN(c.fill)).toBe(false);
  });

  it('surface and figures are deterministic for a seed', () => {
    const a = buildShelterView(mid());
    const b = buildShelterView(mid());
    expect(a.surface).toEqual(b.surface);
    expect(a.figures).toEqual(b.figures);
    const times = new Set(Array.from({ length: 30 }, (_, i) => buildShelterView({ ...createBase(`s${i}`) }).surface.time));
    expect(times.size).toBeGreaterThan(1);
    expect(buildShelterView(mid(), { time: 'night', weather: 'rain' }).surface).toEqual({ time: 'night', weather: 'rain' });
  });
});
