import { describe, expect, it } from 'vitest';
import { createRun } from '../src/sim/run/reducer';
import { emptyRecord } from '../src/sim/run/record';
import { recordEvent } from '../src/sim/run/serviceRecord';
import type { SoldierState } from '../src/sim/run/types';
import { gearVM } from '../src/ui/viewmodels/sheetGearVM';
import { recordVM } from '../src/ui/viewmodels/sheetRecordVM';
import { attributeEffect, attributeRows, derivedRows, rankLines, statDeltas } from '../src/ui/viewmodels/sheetStatsVM';
import { cycle, headerVM, overviewVM } from '../src/ui/viewmodels/sheetVM';

const soldier = (over: Partial<SoldierState> = {}): SoldierState => {
  const s = createRun('sheet').roster[0];
  return { ...s, attributes: { aim: 5, reflex: 5, toughness: 5, perception: 5, stealth: 5 }, traits: [], ...over };
};

describe('character sheet view-models (TASK 11e)', () => {
  it('attribute lines name the effect', () => {
    expect(attributeEffect('aim', 7)).toBe('+6% accuracy');
    expect(attributeEffect('stealth', 3)).toBe('+10% footstep noise, +8% wake radius');
    expect(attributeEffect('reflex', 5)).toBe('no change');
    const rows = attributeRows(soldier({ attributes: { aim: 7, reflex: 5, toughness: 5, perception: 5, stealth: 5 } }));
    expect(rows[0]).toMatchObject({ name: 'Aim', value: 7, line: 'Aim 7: +6% accuracy', fill: 0.7 });
  });

  it('derived table shows base, sources, final and a text sign', () => {
    const s = soldier({ rank: 3, equipment: { weapon: 'rifle', armor: 'vest-light', utility: ['suppressor', null] } });
    const rows = derivedRows(s);
    const hp = rows.find((r) => r.id === 'maxHp')!;
    expect(hp).toMatchObject({ base: '100', final: '109', sign: 'better', signText: 'better', mods: ['Rank 3'] });
    const speed = rows.find((r) => r.id === 'moveSpeed')!;
    expect(speed).toMatchObject({ sign: 'worse', mods: ['Light vest'] });
    const noise = rows.find((r) => r.id === 'weaponNoise')!;
    expect(noise).toMatchObject({ base: '14', final: '7.7', sign: 'better' });
    expect(rows.find((r) => r.id === 'magazine')).toMatchObject({ sign: 'same', signText: 'no change', mods: [] });
    expect(rows.some((r) => r.id === 'medkitSeconds')).toBe(false);
    for (const r of rows) expect(`${r.base}${r.final}`).not.toMatch(/NaN|undefined/);
  });

  it('gear compare lists every changed stat', () => {
    const before = soldier();
    const after = soldier({ equipment: { ...before.equipment, utility: ['ext-mag', null] } });
    expect(statDeltas(before, after).map((d) => d.text)).toEqual(['Reload (s) 2.50 → 2.65 (worse)', 'Magazine 30 → 38 (better)']);
  });

  it('slot locks and armory options give the reason', () => {
    const vm = gearVM(soldier(), ['vest-light', 'field-bandage', 'scope'], null);
    expect(vm.slots.map((s) => s.lock)).toEqual([null, 'Opens at Rank 3', null, 'Opens at Rank 2']);
    const bandage = vm.armory.find((a) => a.id === 'field-bandage')!;
    expect(bandage.options[0].blocked).toBe('Role: Medic only');
    const scope = vm.armory.find((a) => a.id === 'scope')!;
    expect(scope.options.map((o) => o.blocked)).toEqual([null, 'Opens at Rank 2']);
    expect(scope.options[0].deltas.length).toBeGreaterThan(0);
    const inMission = gearVM(soldier(), ['scope'], 'Gear can only change between missions (map, briefing, camp).');
    expect(inMission.armory[0].options[0].blocked).toMatch(/between missions/);
    expect(inMission.slots.every((s) => !s.canUnequip)).toBe(true);
  });

  it('record timeline is in mission order; memorial says where they fell', () => {
    const record = { ...emptyRecord(), events: [recordEvent('joined', 0, null), recordEvent('promoted', 2, 'n', { rank: 1 }), recordEvent('firstKill', 1, 'm'), recordEvent('fell', 3, 'x', { by: 'runner', second: 75 })] };
    const vm = recordVM(soldier({ record }), 'Layer 3');
    expect(vm.timeline.map((l) => `${l.mission} ${l.text}`)).toEqual(['Start Joined the squad.', 'M1 First kill.', 'M2 Promoted to Rank 1.', 'M3 Killed in action by a runner at 1:15.']);
    expect(vm.fell).toBe('Fell at Layer 3, killed by a runner.');
    expect(vm.totals.find(([k]) => k === 'Accuracy')![1]).toBe('-');
  });

  it('header chips and overview handle live and memorial entries', () => {
    const s = soldier({ hp: 40, maxHp: 100, traits: ['tough'] });
    const h = headerVM({ soldier: s, live: { hp: 40, maxHp: 100, loaded: 5, spare: 1, carrying: true, alive: true, fireMode: 'hold' } });
    expect(h.status.map((c) => c.text)).toEqual(['Alive', 'Wounded 60%', 'Carrying the item']);
    expect(h.traits[0]).toMatchObject({ text: 'Tough', desc: '+8% max HP.' });
    expect(headerVM({ soldier: s, fallenAt: 'Layer 2' }).status.map((c) => c.text)).toEqual(['KIA']);
    const o = overviewVM({ soldier: s, live: { hp: 40, maxHp: 100, loaded: 5, spare: 1, carrying: false, alive: true, fireMode: 'hold' } }, 'mission', null);
    expect(o).toMatchObject({ ammo: '5 rounds + 1 mag', fireMode: 'hold', fireModeEditable: false, reserve: null });
    expect(overviewVM({ soldier: s }, 'run', 3)).toMatchObject({ fireMode: 'return', fireModeEditable: true, reserve: '3 spare mags in the run reserve' });
  });

  it('rank lines preview the next rank; cycling wraps', () => {
    expect(rankLines(soldier({ rank: 1, xp: 10 })).next).toBe('Next: Rank 2 in 12 XP (+3% HP, +2% accuracy, second utility slot)');
    expect(rankLines(soldier({ rank: 5 })).next).toBe('Max rank reached.');
    expect([cycle(0, -1, 4), cycle(3, 1, 4), cycle(1, 1, 0)]).toEqual([3, 0, 0]);
  });
});
