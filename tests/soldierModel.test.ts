import { describe, expect, it } from 'vitest';
import { ATTRIBUTES, ATTRIBUTE_IDS } from '../src/data/attributes';
import { BACKGROUNDS } from '../src/data/backgrounds';
import { MAX_UTILITY_SLOTS } from '../src/data/ranks';
import { getRole } from '../src/data/roles';
import { TRAITS } from '../src/data/traits';
import { migrateRun } from '../src/sim/run/migrate';
import { createRun } from '../src/sim/run/reducer';
import { rollAttributes, rollTraits } from '../src/sim/run/soldierGen';

/** A run as TASK 6-10 saved it: version 2, soldiers without the TASK 11 fields, no armory. */
function v2Save(seed: string): unknown {
  const run = JSON.parse(JSON.stringify(createRun(seed)));
  run.version = 2;
  run.reserve = run.pack.resources;
  delete run.pack;
  for (const s of run.roster) for (const k of ['attributes', 'rank', 'xp', 'traits', 'equipment', 'record', 'background']) delete s[k];
  run.roster[0].kills = 7;
  run.roster[0].missions = 2;
  return run;
}

describe('soldier model (TASK 11a)', () => {
  it('rolls attributes from the role template within the variance and bounds', () => {
    for (let id = 1; id <= 200; id++) {
      for (const role of ['assault', 'marksman', 'medic'] as const) {
        const a = rollAttributes('seed-x', id, role);
        const t = getRole(role).attributeTemplate;
        for (const k of ATTRIBUTE_IDS) {
          expect(a[k]).toBeGreaterThanOrEqual(Math.max(ATTRIBUTES.min, t[k] + ATTRIBUTES.variance[0]));
          expect(a[k]).toBeLessThanOrEqual(Math.min(ATTRIBUTES.max, t[k] + ATTRIBUTES.variance[1]));
        }
      }
    }
    expect(rollAttributes('a', 3, 'medic')).toEqual(rollAttributes('a', 3, 'medic'));
  });

  it('rolls at most two distinct active traits', () => {
    for (let id = 1; id <= 200; id++) {
      const tr = rollTraits('seed-y', id);
      expect(tr.length).toBeLessThanOrEqual(2);
      expect(new Set(tr).size).toBe(tr.length);
      for (const t of tr) expect(TRAITS[t].active).toBe(true);
    }
  });

  it('starts every soldier at rank 0 with default gear, a fresh record and a background', () => {
    const run = createRun('fresh');
    expect(run.pack.items).toEqual([]);
    for (const s of run.roster) {
      expect(s.rank).toBe(0);
      expect(s.xp).toBe(0);
      expect(s.equipment).toEqual({ weapon: getRole(s.role).weaponId, armor: null, utility: Array(MAX_UTILITY_SLOTS).fill(null) });
      expect(s.record.events.map((e) => e.type)).toEqual(['joined']);
      expect(BACKGROUNDS.map((b) => b.id)).toContain(s.background);
    }
  });

  it('migrates a v2 save deterministically and idempotently', () => {
    const a = migrateRun(v2Save('old-run'));
    const b = migrateRun(v2Save('old-run'));
    expect(a).not.toBeNull();
    expect(a).toEqual(b);
    expect(a?.version).toBe(4);
    expect(a?.pack.items).toEqual([]);
    const s = a!.roster[0];
    expect(s.rank).toBe(0);
    expect(s.traits).toEqual([]);
    expect(s.record.kills).toBe(7);
    expect(s.record.missions).toBe(2);
    expect(migrateRun(JSON.parse(JSON.stringify(a)))).toEqual(a);
  });

  it('keeps a current save unchanged and rejects unknown shapes', () => {
    const run = createRun('now');
    expect(migrateRun(JSON.parse(JSON.stringify(run)))).toEqual(run);
    expect(migrateRun(null)).toBeNull();
    expect(migrateRun({ version: 1, roster: [], map: [], seed: 'x' })).toBeNull();
    expect(migrateRun({ version: 3 })).toBeNull();
  });
});

describe('soldier strings', () => {
  it('has text for every attribute, rank, trait, item and background', async () => {
    const { t } = await import('../src/i18n/en');
    const { RANKS } = await import('../src/data/ranks');
    const { ITEMS } = await import('../src/data/items');
    for (const k of ATTRIBUTE_IDS) expect(t.soldier.attributes[k][0]).toBeTruthy();
    expect(t.soldier.ranks.length).toBeGreaterThanOrEqual(RANKS.length);
    for (const k of Object.keys(TRAITS) as (keyof typeof TRAITS)[]) expect(t.soldier.traits[k][0]).toBeTruthy();
    for (const k of Object.keys(ITEMS) as (keyof typeof ITEMS)[]) expect(t.soldier.items[k][0]).toBeTruthy();
    for (const b of BACKGROUNDS) expect(t.soldier.backgrounds[b.id]).toBeTruthy();
  });
});
