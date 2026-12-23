import { ammoResource } from '../../data/resources';
import { getWeapon } from '../../data/weapons';
import { t } from '../../i18n/en';
import { runLoad, soldierLoadKg } from '../../sim/base/provision';
import { loadLevel } from '../../sim/encumbrance';
import { soldierCapacity } from '../../sim/load';
import { applyRunAction } from '../../sim/run/reducer';
import { weaponOf } from '../../sim/run/roster';
import type { RunAction, RunState } from '../../sim/run/types';
import { canPlace, dollCells } from './doll';
import { type InvModel, type Move, type MoveCheck, type SquadLoad, kgText, sameLoc } from './model';

const R = () => t.inv.reasons;

/**
 * A run between missions (Briefing / run map, TASK 15e): no base storage. Moves become the run
 * actions ShiftMags / Equip / Unequip; the reducer decides. `actionsFor` gives them to the draft.
 */
export function runModel(run: RunState): InvModel & { actionsFor(m: Move): RunAction[] } {
  const actions = (m: Move): { list: RunAction[]; reason?: string } => {
    if (sameLoc(m.from, m.to)) return { list: [], reason: R().sameSpot };
    if (m.from.kind === 'base' || m.to.kind === 'base') return { list: [], reason: R().noBase };
    if (m.amount <= 0 || !Number.isInteger(m.amount)) return { list: [], reason: R().nothing };
    if (m.entry.kind === 'res') {
      const id = m.entry.id;
      const shift = (index: number, delta: number): RunAction[] | string => {
        const s = run.roster[index];
        const own = ammoResource(weaponOf(s));
        if (id !== own) return id === 'medkit' ? R().medkitsSquad : R().wrongAmmo(t.resources[own].short);
        const cap = getWeapon(weaponOf(s)).spareMagazines;
        if (s.ammo.spare + delta > cap) return R().spareCap(cap);
        if (s.ammo.spare + delta < 0) return R().notEnough(s.ammo.spare);
        if (delta > 0 && run.pack.resources[id] < delta) return R().notEnough(run.pack.resources[id]);
        return [{ type: 'ShiftMags', soldierId: s.id, delta }];
      };
      let out: RunAction[] = [];
      for (const [loc, sign] of [[m.from, -1], [m.to, 1]] as const) {
        if (loc.kind === 'squad') continue;
        if (loc.kind !== 'soldier') return { list: [], reason: R().nothing };
        const r = shift(loc.index, sign * m.amount);
        if (typeof r === 'string') return { list: [], reason: r };
        out = [...out, ...r];
      }
      return { list: out };
    }
    const item = m.entry.id;
    const list: RunAction[] = [];
    if (m.from.kind === 'slot') {
      const s = run.roster[m.from.index];
      const cell = dollCells(s).find((c) => c.id === (m.from as { slot: string }).slot);
      if (!cell?.sim || cell.item !== item) return { list: [], reason: R().nothing };
      if (cell.sim.slot === 'weapon') return { list: [], reason: R().weaponFixed };
      list.push({ type: 'Unequip', soldierId: s.id, slot: cell.sim.slot, index: cell.sim.index });
    } else if (m.from.kind !== 'squad' || !run.pack.items.includes(item)) return { list: [], reason: R().nothing };
    if (m.to.kind === 'squad') return { list };
    if (m.to.kind !== 'slot') return { list: [], reason: R().nothing };
    const after = list.reduce((r, a) => applyRunAction(r, a), run);
    const place = canPlace(after.roster[m.to.index], m.to.slot, item);
    if (!place.ok) return { list: [], reason: place.reason };
    list.push({ type: 'Equip', soldierId: after.roster[m.to.index].id, slot: place.slot, index: place.index, itemId: item });
    return { list };
  };

  const loadOf = (r: RunState): SquadLoad => {
    const l = runLoad(r);
    return { ...l, level: loadLevel(l.fraction), soldiers: r.roster.map((s) => ({ kg: soldierLoadKg(s, s.ammo.spare), cap: soldierCapacity(s) })) };
  };

  const result = (m: Move): { run: RunState | null; reason?: string } => {
    const a = actions(m);
    if (a.list.length === 0) return { run: null, reason: a.reason ?? R().nothing };
    let r = run;
    for (const x of a.list) {
      const nx = applyRunAction(r, x);
      if (nx === r) return { run: null, reason: R().nothing };
      r = nx;
    }
    return { run: r };
  };

  const check = (m: Move): MoveCheck => {
    const r = result(m);
    if (!r.run) return { ok: false, reason: r.reason, deltaKg: 0 };
    const before = loadOf(run);
    const after = loadOf(r.run);
    const deltaKg = after.kg - before.kg;
    if (after.level === 'overloaded' && deltaKg > 1e-9) return { ok: false, reason: R().tooHeavy(kgText(after.kg - after.cap)), deltaKg };
    return { ok: true, deltaKg };
  };

  const model: InvModel & { actionsFor(m: Move): RunAction[] } = {
    context: 'run',
    soldiers: () => run.roster,
    spare: (i) => run.roster[i]?.ammo.spare ?? 0,
    squadResources: () => run.pack.resources,
    squadItems: () => run.pack.items,
    baseResources: () => null,
    baseItems: () => null,
    load: () => loadOf(run),
    check,
    apply: (m) => {
      const r = check(m).ok ? result(m).run : null;
      return r ? runModel(r) : model;
    },
    actionsFor: (m) => (check(m).ok ? actions(m).list : []),
  };
  return model;
}
