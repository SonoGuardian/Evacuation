import { CARRIED_IDS, RESOURCE_IDS, type Resources, ammoResource } from '../../data/resources';
import { getWeapon } from '../../data/weapons';
import { t } from '../../i18n/en';
import { type ExpeditionPlan, checkPlan, planEquip, planItems, planResources, soldierLoadKg } from '../../sim/base/provision';
import type { BaseState } from '../../sim/base/types';
import { loadLevel } from '../../sim/encumbrance';
import { soldierCapacity } from '../../sim/load';
import { weaponOf } from '../../sim/run/roster';
import { canPlace, dollCells } from './doll';
import { type InvModel, type Move, type MoveCheck, type SquadLoad, kgText, sameLoc } from './model';

const R = () => t.inv.reasons;

/** Prepare expedition (TASK 15e): moves edit the plan; the base stock is the source. */
export function planModel(base: BaseState, plan: ExpeditionPlan): InvModel {
  const left = (): Resources => {
    const used = planResources(plan, base.stock);
    const out = { ...base.stock };
    for (const id of RESOURCE_IDS) out[id] = Math.max(0, base.stock[id] - used[id]);
    return out;
  };
  const leftItems = () => {
    const rest = [...base.armory];
    for (const id of planItems(plan)) rest.splice(rest.indexOf(id), 1);
    return rest;
  };
  const load = (p: ExpeditionPlan): SquadLoad => {
    const c = checkPlan(base, p);
    const fraction = c.capacityKg > 0 ? c.loadKg / c.capacityKg : 0;
    return { kg: c.loadKg, cap: c.capacityKg, fraction, level: loadLevel(fraction), soldiers: p.soldiers.map((s, i) => ({ kg: soldierLoadKg(s, p.spareMags[i] ?? 0), cap: soldierCapacity(s) })) };
  };

  /** The plan after a move (null = the move has no meaning here), and a reason when refused before the plan check. */
  const next = (m: Move): { plan: ExpeditionPlan | null; reason?: string } => {
    if (sameLoc(m.from, m.to)) return { plan: null, reason: R().sameSpot };
    if (m.amount <= 0 || !Number.isInteger(m.amount)) return { plan: null, reason: R().nothing };
    if (m.entry.kind === 'res') {
      const id = m.entry.id;
      const spare = [...plan.spareMags];
      const pack = { ...plan.pack };
      const take = (from: Move['from']): string | null => {
        if (from.kind === 'soldier') {
          if ((spare[from.index] ?? 0) < m.amount) return R().notEnough(spare[from.index] ?? 0);
          spare[from.index] -= m.amount;
        } else if (from.kind === 'squad') {
          if ((pack[id] ?? 0) < m.amount) return R().notEnough(pack[id] ?? 0);
          pack[id] = (pack[id] ?? 0) - m.amount;
        } else if (from.kind === 'base') {
          const have = left()[id];
          if (have <= 0) return R().stockEmpty;
          if (have < m.amount) return R().notEnough(have);
        } else return R().nothing;
        return null;
      };
      const err = take(m.from);
      if (err) return { plan: null, reason: err };
      if (m.to.kind === 'soldier') {
        const s = plan.soldiers[m.to.index];
        const own = ammoResource(weaponOf(s));
        if (id !== own) return { plan: null, reason: id === 'medkit' ? R().medkitsSquad : R().wrongAmmo(t.resources[own].short) };
        const cap = getWeapon(weaponOf(s)).spareMagazines;
        if ((spare[m.to.index] ?? 0) + m.amount > cap) return { plan: null, reason: R().spareCap(cap) };
        spare[m.to.index] = (spare[m.to.index] ?? 0) + m.amount;
      } else if (m.to.kind === 'squad') {
        if (!CARRIED_IDS.includes(id)) return { plan: null, reason: R().notCarried };
        pack[id] = (pack[id] ?? 0) + m.amount;
      } else if (m.to.kind !== 'base') return { plan: null, reason: R().nothing };
      for (const k of Object.keys(pack) as (keyof typeof pack)[]) if (!pack[k]) delete pack[k];
      return { plan: { ...plan, spareMags: spare, pack } };
    }
    // Gear: base armory <-> doll slots, slot <-> slot.
    const item = m.entry.id;
    let p: ExpeditionPlan | null = plan;
    if (m.from.kind === 'slot') {
      const cell = dollCells(plan.soldiers[m.from.index]).find((c) => c.id === (m.from as { slot: string }).slot);
      if (!cell?.sim || cell.item !== item) return { plan: null, reason: R().nothing };
      if (cell.sim.slot === 'weapon') return { plan: null, reason: R().weaponFixed };
      p = planEquip(base, plan, m.from.index, cell.sim.slot, cell.sim.index, null);
    } else if (m.from.kind !== 'base' || !leftItems().includes(item)) return { plan: null, reason: R().nothing };
    if (!p) return { plan: null, reason: R().nothing };
    if (m.to.kind === 'base') return { plan: p };
    if (m.to.kind !== 'slot') return { plan: null, reason: R().nothing };
    const place = canPlace(p.soldiers[m.to.index], m.to.slot, item);
    if (!place.ok) return { plan: null, reason: place.reason };
    const done = planEquip(base, p, m.to.index, place.slot, place.index, item);
    return done ? { plan: done } : { plan: null, reason: R().stockEmpty };
  };

  const check = (m: Move): MoveCheck => {
    const r = next(m);
    if (!r.plan) return { ok: false, reason: r.reason, deltaKg: 0 };
    const before = checkPlan(base, plan);
    const after = checkPlan(base, r.plan);
    const deltaKg = after.loadKg - before.loadKg;
    const fresh = after.errors.filter((e) => e !== 'empty' && e !== 'tooMany' && !before.errors.includes(e));
    if (after.errors.includes('overloaded') && deltaKg > 1e-9) {
      const over = Math.max(after.loadKg - after.capacityKg, ...r.plan.soldiers.map((s, i) => soldierLoadKg(s, r.plan!.spareMags[i] ?? 0) - soldierCapacity(s)));
      return { ok: false, reason: R().tooHeavy(kgText(over)), deltaKg };
    }
    if (fresh.length > 0) return { ok: false, reason: fresh.includes('stock') || fresh.includes('items') ? R().stockEmpty : R().nothing, deltaKg };
    return { ok: true, deltaKg };
  };

  const model: InvModel = {
    context: 'prepare',
    soldiers: () => plan.soldiers,
    spare: (i) => plan.spareMags[i] ?? 0,
    squadResources: () => plan.pack,
    squadItems: () => [],
    baseResources: left,
    baseItems: leftItems,
    load: () => load(plan),
    check,
    apply: (m) => {
      const c = check(m);
      const r = c.ok ? next(m).plan : null;
      return r ? planModel(base, r) : model;
    },
  };
  return model;
}

/** The plan inside a model built by planModel (for handing the editor's result back to Prepare). */
export function planOf(model: InvModel): ExpeditionPlan {
  return { soldiers: [...model.soldiers()], spareMags: model.soldiers().map((_, i) => model.spare(i)), pack: { ...model.squadResources() } };
}
