import { describe, expect, it } from 'vitest';
import { LOOT_TABLES } from '../src/data/loot';
import { BANKED_IDS, CARRIED_IDS, RESOURCES, RESOURCE_IDS, getResource, resourcesWeight } from '../src/data/resources';
import { t } from '../src/i18n/en';
import { rollMaterials } from '../src/sim/containers';
import { Rng } from '../src/sim/rng';
import { ICON_NAMES } from '../src/ui/theme/icons';

describe('resources and loot (TASK 13b)', () => {
  it('every resource has weight, cap, category, icon and label', () => {
    for (const r of RESOURCES) {
      expect(r.weightKg, r.id).toBeGreaterThan(0);
      expect(r.stockCap, r.id).toBeGreaterThan(0);
      expect(['ammo', 'medical', 'material', 'food', 'intel']).toContain(r.kind);
      expect(ICON_NAMES as readonly string[]).toContain(r.icon);
      expect(t.resources[r.labelKey].short).toBeTruthy();
    }
    expect(BANKED_IDS).toEqual(['scrap', 'parts', 'rations', 'intel']);
    expect(CARRIED_IDS).toEqual(['ammo.rifle', 'ammo.dmr', 'ammo.pdw', 'medkit']);
    expect(resourcesWeight({ scrap: 2, 'ammo.rifle': 4, intel: 3 })).toBeCloseTo(6.3);
  });

  it('loot tables reference valid resources', () => {
    for (const [id, table] of Object.entries(LOOT_TABLES)) {
      for (const e of [...table.entries, ...(table.materials?.entries ?? [])]) {
        if (e.resource === 'ammo' || e.resource === 'map' || e.resource === 'item') continue;
        expect(RESOURCE_IDS, id).toContain(e.resource);
      }
      for (const e of table.materials?.entries ?? []) expect(e.resource !== 'ammo' && e.resource !== 'map' && e.resource !== 'item' && getResource(e.resource).banked, id).toBe(true);
    }
  });

  it('materials follow the building type', () => {
    const tally = (table: string) => {
      const rng = new Rng(11);
      const sum: Record<string, number> = {};
      for (let i = 0; i < 2000; i++) for (const [k, n] of Object.entries(rollMaterials(rng, table))) sum[k] = (sum[k] ?? 0) + (n ?? 0);
      return sum;
    };
    const top = (table: string) => Object.entries(tally(table)).sort((a, b) => b[1] - a[1])[0][0];
    expect(top('house')).toBe('scrap');
    expect(top('supermarket')).toBe('rations');
    expect(top('shop')).toBe('rations');
    expect(top('warehouse')).toBe('scrap');
    expect(tally('warehouse').parts).toBeGreaterThan(tally('house').parts ?? 0);
    expect(top('police')).toBe('parts');
    expect(tally('police').intel).toBeGreaterThan(0);
    expect(tally('school').intel).toBeGreaterThan(0);
    expect(tally('clinic').rations ?? 0).toBe(0);
  });
});
