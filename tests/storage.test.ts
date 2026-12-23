import { describe, expect, it } from 'vitest';
import { RESOURCE_DISPLAY } from '../src/data/itemDisplay';
import { GRID } from '../src/data/itemDisplay';
import { createBase } from '../src/sim/base/base';
import { applyBaseAction } from '../src/sim/base/actions';
import { stockCaps } from '../src/sim/base/effects';
import type { BaseState } from '../src/sim/base/types';
import { recipeName } from '../src/ui/base/shelterSheets';
import { stockStrip, togglePin } from '../src/ui/viewmodels/shelterVM';
import { buildStorageView, craftsFor, gearCells, neededFor, resourceCells } from '../src/ui/viewmodels/storageVM';

const base0 = (): BaseState => createBase('storage-test');

describe('storage grid (15d)', () => {
  it('cells = ceil(cap / stackSize), stacks fill left to right, last cell partial', () => {
    const size = RESOURCE_DISPLAY.scrap.stackSize;
    const cells = resourceCells('scrap', 7, 20);
    expect(cells).toHaveLength(Math.ceil(20 / size));
    expect(cells.map((c) => c.count)).toEqual([5, 2, null, null]);
    expect(cells.filter((c) => c.state === 'empty')).toHaveLength(2);
    expect(resourceCells('scrap', 0, 0)).toHaveLength(0);
    expect(resourceCells('scrap', 21, 20)).toHaveLength(5); // over cap after a cap drop: never hide stock
    expect(resourceCells('medkit', Number.NaN, 6).every((c) => c.state === 'empty')).toBe(true);
  });

  it('a Storage upgrade adds cells', () => {
    const b = { ...base0(), stock: { ...base0().stock, scrap: 6, parts: 0 } };
    const before = buildStorageView(b).sections.find((s) => s.id === 'material')!.rows[0].cells.length;
    const up = applyBaseAction(b, { type: 'Upgrade', moduleId: 'storage' });
    expect(up).not.toBe(b);
    const after = buildStorageView(up).sections.find((s) => s.id === 'material')!.rows[0].cells.length;
    expect(after).toBeGreaterThan(before);
    expect(after).toBe(Math.ceil(stockCaps(up).scrap / RESOURCE_DISPLAY.scrap.stackSize));
  });

  it('near-cap flags match the 80% rule', () => {
    const b = base0();
    const caps = stockCaps(b);
    const v = buildStorageView({ ...b, stock: { ...b.stock, rations: caps.rations } });
    expect(v.sections.find((s) => s.id === 'food')!.nearCap).toBe(true);
    expect(v.sections.find((s) => s.id === 'intel')!.nearCap).toBe(false);
  });

  it('filters and sort are stable', () => {
    const b = { ...base0(), stock: { ...base0().stock, 'ammo.rifle': 1, 'ammo.dmr': 9, 'ammo.pdw': 4 } };
    expect(buildStorageView(b, 'ammo').sections.map((s) => s.id)).toEqual(['ammo']);
    expect(buildStorageView(b, 'gear').sections.map((s) => s.id)).toEqual(['gear']);
    expect(buildStorageView(b).sections.map((s) => s.id)).toEqual(['ammo', 'medical', 'material', 'food', 'intel', 'gear']);
    const ids = (s: 'category' | 'fullest' | 'heaviest') => buildStorageView(b, 'ammo', s).sections[0].rows.map((r) => r.id);
    expect(ids('category')).toEqual(['ammo.rifle', 'ammo.dmr', 'ammo.pdw']);
    expect(ids('heaviest')[0]).toBe('ammo.dmr');
    expect(ids('heaviest')).toEqual(ids('heaviest'));
    expect(ids('fullest')[0]).toBe('ammo.dmr');
  });

  it('gear section has at least 12 cells and grows past it', () => {
    expect(gearCells([])).toHaveLength(GRID.gearMinCells);
    const many = Array.from({ length: 15 }, () => 'scope' as const);
    expect(gearCells(many)).toHaveLength(15);
    expect(gearCells(many).every((c) => c.state === 'filled')).toBe(true);
  });

  it('"Needed for" matches next module costs and open recipes', () => {
    const b = base0();
    const tags = neededFor(b, 'scrap', recipeName);
    expect(tags).toContain('Storage L2 needs 6');
    expect(tags).toContain('Workshop L1 needs 6');
    expect(tags.some((x) => x.includes('Scope'))).toBe(false); // no Workshop yet: recipes closed
    const withShop = { ...b, stock: { ...b.stock, scrap: 20, parts: 10 } };
    const built = applyBaseAction(withShop, { type: 'Build', moduleId: 'workshop', slot: withShop.modules.length + 1 });
    if (built !== withShop) {
      expect(neededFor(built, 'parts', recipeName).some((x) => x.startsWith('Suppressor needs'))).toBe(true);
      expect(craftsFor(built, { item: 'suppressor' })).toEqual(['suppressor']);
    }
    expect(neededFor(b, 'intel', recipeName)).toEqual(['Command Post L2 needs 2']);
  });

  it('pins: toggle keeps order, pinned resources lead the shelter strip', () => {
    expect(togglePin([], 'scrap')).toEqual(['scrap']);
    expect(togglePin(['scrap', 'parts'], 'scrap')).toEqual(['parts']);
    const strip = stockStrip(base0(), ['intel', 'rations']);
    expect(new Set(strip.slice(0, 2).map((s) => s.id))).toEqual(new Set(['intel', 'rations']));
    expect(strip.slice(2).some((s) => s.pinned)).toBe(false);
    expect(strip).toHaveLength(8);
  });

  it('empty state and no NaN in totals', () => {
    const b = base0();
    const empty = { ...b, stock: Object.fromEntries(Object.keys(b.stock).map((k) => [k, 0])) as BaseState['stock'], armory: [] };
    const v = buildStorageView(empty);
    expect(v.empty).toBe(true);
    expect(Number.isFinite(v.totalKg)).toBe(true);
  });
});
