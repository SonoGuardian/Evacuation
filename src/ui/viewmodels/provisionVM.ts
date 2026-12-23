import type { LoadLevel } from '../../data/load';
import { t } from '../../i18n/en';
import { loadLevel } from '../../sim/encumbrance';
import { soldierCapacity } from '../../sim/load';
import { type ExpeditionPlan, checkPlan, planResources, soldierLoadKg } from '../../sim/base/provision';
import type { BaseState } from '../../sim/base/types';
import { RESOURCE_IDS, type ResourceId } from '../../data/resources';

/** Provisioning screens (TASK 13e/13g): summary lines, per-soldier load bars, problems. */

const kg = (n: number) => Math.round(n * 10) / 10;

export interface SoldierLoadRow {
  index: number;
  name: string;
  role: string;
  kg: number;
  cap: number;
  level: LoadLevel;
  levelLabel: string;
}

export interface ProvisionSummary {
  loadText: string;
  freeText: string;
  medkitsText: string;
  rationsText: string;
  soldiers: SoldierLoadRow[];
  errors: string[];
  warnings: string[];
  canStart: boolean;
  /** What leaves the stock (resource id -> amount), rations included. */
  takes: { id: ResourceId; amount: number }[];
  load: LoadLevel;
}

export function provisionSummary(base: BaseState, plan: ExpeditionPlan): ProvisionSummary {
  const P = t.base.provision;
  const c = checkPlan(base, plan);
  const soldiers = plan.soldiers.map((s, i): SoldierLoadRow => {
    const load = soldierLoadKg(s, plan.spareMags[i] ?? 0);
    const cap = soldierCapacity(s);
    const level = loadLevel(cap > 0 ? load / cap : 0);
    return { index: i, name: s.callsign, role: t.roles[s.role].name, kg: kg(load), cap: kg(cap), level, levelLabel: t.base.load.levels[level] };
  });
  const need = planResources(plan, base.stock);
  const takes = RESOURCE_IDS.filter((id) => need[id] > 0).map((id) => ({ id, amount: need[id] }));
  const paid = Math.min(c.rationsNeeded, Math.max(0, base.stock.rations - need.rations));
  if (paid > 0) {
    const r = takes.find((x) => x.id === 'rations');
    if (r) r.amount += paid;
    else takes.push({ id: 'rations', amount: paid });
  }
  return {
    loadText: P.load(kg(c.loadKg), kg(c.capacityKg)),
    freeText: P.free(kg(c.freeKg)),
    medkitsText: P.medkitsLine(plan.pack.medkit ?? 0),
    rationsText: P.rations(c.rationsNeeded, Math.max(0, base.stock.rations)),
    soldiers,
    errors: c.errors.map((e) => P.errors[e]),
    warnings: c.warnings.map((w) => (w === 'noMedic' ? P.warnings.noMedic : P.warnings.rations(c.rationsShort))),
    canStart: c.errors.length === 0,
    takes,
    load: loadLevel(c.capacityKg > 0 ? c.loadKg / c.capacityKg : 0),
  };
}
