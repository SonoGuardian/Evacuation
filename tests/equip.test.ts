import { describe, expect, it } from 'vitest';
import { RUN } from '../src/data/run';
import { createContainers } from '../src/sim/containers';
import { equipBlock } from '../src/sim/run/equip';
import { applyRunAction, createRun } from '../src/sim/run/reducer';
import { cacheOptions } from '../src/sim/run/rewards';
import type { RunState } from '../src/sim/run/types';
import { computeEffectiveStats } from '../src/sim/stats';
import { Rng } from '../src/sim/rng';
import { createWorld } from '../src/sim/world';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { FIRST_MISSION } from './helpers';

const base = (over: Partial<RunState> = {}): RunState => ({ ...createRun('equip'), pack: { ...createRun('equip').pack, items: ['suppressor', 'vest-light', 'field-bandage', 'scope'] }, ...over });
const idOf = (run: RunState, role: string) => run.roster.find((s) => s.role === role)!.id;

describe('equipment (TASK 11c)', () => {
  it('equip moves an item from the armory into the slot, and stats follow', () => {
    const run = base();
    const id = idOf(run, 'assault');
    const next = applyRunAction(run, { type: 'Equip', soldierId: id, slot: 'utility', index: 0, itemId: 'suppressor' });
    const s = next.roster.find((x) => x.id === id)!;
    expect(s.equipment.utility[0]).toBe('suppressor');
    expect(next.pack.items).toEqual(['vest-light', 'field-bandage', 'scope']);
    expect(computeEffectiveStats(s).stats.weaponNoiseRadius).toBeCloseTo(14 * 0.55);
    expect(next.log.at(-1)).toMatchObject({ type: 'equip', itemId: 'suppressor', on: true });
  });

  it('swapping returns the old item; unequip puts it back', () => {
    let run = base();
    const id = idOf(run, 'assault');
    run = applyRunAction(run, { type: 'Equip', soldierId: id, slot: 'utility', index: 0, itemId: 'suppressor' });
    run = applyRunAction(run, { type: 'Equip', soldierId: id, slot: 'utility', index: 0, itemId: 'scope' });
    expect(run.pack.items.sort()).toEqual(['field-bandage', 'suppressor', 'vest-light']);
    run = applyRunAction(run, { type: 'Unequip', soldierId: id, slot: 'utility', index: 0 });
    expect(run.roster.find((x) => x.id === id)!.equipment.utility[0]).toBeNull();
    expect(run.pack.items).toContain('scope');
  });

  it('gates by slot, rank and role', () => {
    const run = base();
    const a = idOf(run, 'assault');
    const m = idOf(run, 'medic');
    expect(equipBlock(run, a, 'utility', 1, 'scope')).toBe('locked'); // slot 2 opens at rank 2
    expect(equipBlock(run, a, 'armor', 0, 'vest-light')).toBe('locked'); // armor at rank 3
    expect(equipBlock(run, a, 'utility', 0, 'vest-light')).toBe('slot');
    expect(equipBlock(run, a, 'utility', 0, 'field-bandage')).toBe('role');
    expect(equipBlock(run, m, 'utility', 0, 'field-bandage')).toBeNull();
    expect(equipBlock(run, a, 'utility', 0, 'boots-quiet')).toBe('missing');
    const vet = { ...run, roster: run.roster.map((s) => (s.id === a ? { ...s, rank: 3 } : s)) };
    expect(equipBlock(vet, a, 'utility', 1, 'scope')).toBeNull();
    expect(equipBlock(vet, a, 'armor', 0, 'vest-light')).toBeNull();
  });

  it('armour changes max HP only through effective stats and keeps damage taken', () => {
    let run = base();
    const a = idOf(run, 'assault');
    run = { ...run, roster: run.roster.map((s) => (s.id === a ? { ...s, rank: 3 } : s)) };
    run = applyRunAction(run, { type: 'Equip', soldierId: a, slot: 'armor', itemId: 'vest-light' });
    const s = run.roster.find((x) => x.id === a)!;
    expect(s.equipment.armor).toBe('vest-light');
    expect(computeEffectiveStats(s).stats.damageTakenMul).toBeCloseTo(0.88);
  });

  it('invalid actions leave the state unchanged', () => {
    const run = base();
    const a = idOf(run, 'assault');
    expect(applyRunAction(run, { type: 'Equip', soldierId: a, slot: 'weapon', itemId: 'dmr' })).toBe(run);
    expect(applyRunAction(run, { type: 'Equip', soldierId: 999, slot: 'utility', itemId: 'scope' })).toBe(run);
    expect(applyRunAction(run, { type: 'Unequip', soldierId: a, slot: 'utility', index: 0 })).toBe(run);
    const inMission = { ...run, phase: 'mission' as const };
    expect(applyRunAction(inMission, { type: 'Equip', soldierId: a, slot: 'utility', itemId: 'scope' })).toBe(inMission);
    const result = { ...run, phase: 'result' as const };
    expect(applyRunAction(result, { type: 'Equip', soldierId: a, slot: 'utility', itemId: 'scope' })).toBe(result);
  });

  it('gear found comes home on success only; a fallen soldier loses their gear', () => {
    let run = base({ pack: { ...createRun('equip').pack, items: [] } });
    run = { ...run, phase: 'briefing', position: { layer: 0, nodeId: run.map[0][0].id } };
    run = applyRunAction(run, { type: 'StartMission' });
    const dead = run.roster[0];
    const geared = { ...run, roster: run.roster.map((s, i) => (i === 0 ? { ...s, equipment: { ...s.equipment, utility: ['scope', null] as ('scope' | null)[] } } : s)) };
    const survivors = geared.roster.slice(1).map((s) => ({ id: s.id, hp: s.hp, ammo: s.ammo, kills: 0 }));
    const result = { outcome: 'success' as const, durationSeconds: 60, stats: { shots: 0, hits: 0, kills: 0, damageTaken: 0, roundsSpent: 0 }, survivors, itemRecovered: false, medkitsLeft: null, gear: ['suppressor' as const] };
    const won = applyRunAction(geared, { type: 'CompleteMission', result });
    expect(won.pack.items).toEqual(['suppressor']);
    expect(won.fallen.find((f) => f.soldier.id === dead.id)!.soldier.equipment.utility[0]).toBe('scope');
    const lost = applyRunAction(geared, { type: 'CompleteMission', result: { ...result, outcome: 'failed' } });
    expect(lost.pack.items).toEqual([]);
  });

  it('caches offer a named piece of gear; camps hand one out', () => {
    let run = createRun('gear-cache');
    const opt = cacheOptions(run, 2).find((o) => o.kind === 'item')!;
    expect(RUN.cacheGear).toContain(opt.itemId);
    run = { ...run, position: { layer: 1, nodeId: null } };
    const cacheId = run.map[1].find((n) => n.kind === 'cache')!.id;
    run = applyRunAction(run, { type: 'ChooseNode', nodeId: cacheId });
    const offered = cacheOptions(run, run.map[1].find((n) => n.id === cacheId)!.tier).find((o) => o.kind === 'item')!;
    const picked = applyRunAction(run, { type: 'CachePick', option: 'item' });
    expect(picked.pack.items).toEqual([offered.itemId]);
    let camp: RunState = { ...createRun('gear-camp'), position: { layer: 2, nodeId: null } };
    const campId = camp.map[2].find((n) => n.kind === 'camp')!.id;
    camp = applyRunAction(camp, { type: 'ChooseNode', nodeId: campId });
    expect(camp.phase).toBe('camp');
    expect(camp.pack.items).toHaveLength(1);
    expect(camp.camp?.item).toBe(camp.pack.items[0]);
  });

  it('loot tables produce gear deterministically, more often in police stations', () => {
    const w = createWorld(21, FIRST_MISSION, STARTING_SQUAD);
    const roll = () => createContainers(w.map, new Rng(5), ['rifle', 'dmr'], 1).map((c) => c.item);
    expect(roll()).toEqual(roll());
    const count = (table: string) => {
      let n = 0;
      for (let seed = 0; seed < 400; seed++) {
        const fake = { ...w.map, markers: [{ kind: 'loot' as const, x: 1, y: 1, buildingId: 0 }], props: [], buildings: [{ ...w.map.buildings[0], lootTable: table }] };
        if (createContainers(fake, new Rng(seed), ['rifle'], 1)[0].item) n++;
      }
      return n;
    };
    expect(count('police')).toBeGreaterThan(count('house') * 2);
    expect(count('house')).toBeGreaterThan(0);
  });
});

describe('dev run actions (TASK 11h)', () => {
  it('add XP, promote, give item and set attribute', () => {
    let run = createRun('dev');
    const id = run.roster[0].id;
    run = applyRunAction(run, { type: 'DevAddXp', soldierId: id, amount: 5 });
    expect(run.roster[0].xp).toBe(5);
    run = applyRunAction(run, { type: 'DevPromote', soldierId: id });
    expect(run.roster[0]).toMatchObject({ rank: 1, xp: 0 });
    run = applyRunAction(run, { type: 'DevGiveItem', itemId: 'scope' });
    expect(run.pack.items).toEqual(['scope']);
    const hp = run.roster[0].maxHp;
    run = applyRunAction(run, { type: 'DevSetAttribute', soldierId: id, attribute: 'toughness', value: 99 });
    expect(run.roster[0].attributes.toughness).toBe(10);
    expect(run.roster[0].maxHp).toBeGreaterThan(hp);
    expect(applyRunAction(run, { type: 'DevPromote', soldierId: 999 })).toBe(run);
  });
});
