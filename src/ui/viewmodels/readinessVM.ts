import { BRIEFING, READINESS } from '../../data/briefing';
import { MODULE_IDS } from '../../data/modules';
import { RESOURCE_IDS } from '../../data/resources';
import { canAfford, nextLevelCost } from '../../sim/base/actions';
import { stockCaps } from '../../sim/base/effects';
import { checkPlan, type ExpeditionPlan, planItems, runLoad } from '../../sim/base/provision';
import type { BaseState } from '../../sim/base/types';
import { encumbranceFactors, loadLevel } from '../../sim/encumbrance';
import { topUpAmmo } from '../../sim/run/roster';
import type { RunState, SoldierState } from '../../sim/run/types';
import { t } from '../../i18n/en';

/**
 * Readiness checklist (TASK 15f) for Prepare expedition and the Briefing. Pure: state in, items out.
 * Errors block the primary button only; warnings and info never block. Thresholds in `READINESS`.
 */
export type ReadinessLevel = 'error' | 'warning' | 'info';
export type ReadinessId = 'overloaded' | 'heavy' | 'noMedic' | 'noMedkits' | 'lowAmmo' | 'wounded' | 'hungry' | 'upgrades' | 'storageNearCap' | 'newGear';
/** Where `Fix` goes. Every target is a screen or control that exists (tests check the list). */
export type FixTarget = 'gear' | 'squad' | 'shelter' | 'storage';
export const FIX_TARGETS: readonly FixTarget[] = ['gear', 'squad', 'shelter', 'storage'];

export interface ReadinessItem {
  id: ReadinessId;
  level: ReadinessLevel;
  icon: string;
  text: string;
  fix: FixTarget | null;
}

export interface ReadinessInput {
  context: 'prepare' | 'briefing';
  soldiers: readonly SoldierState[];
  spareMags: readonly number[];
  medkits: number;
  kg: number;
  cap: number;
  /** Soldiers who start weak for lack of rations (Prepare only). */
  hungry: number;
  /** The shelter (Prepare only): upgrades, storage, armory. */
  base?: BaseState;
  /** Armory items left after the plan (Prepare only). */
  armoryLeft?: readonly string[];
}

const ICON: Record<ReadinessId, string> = {
  overloaded: 'weight', heavy: 'weight', noMedic: 'medkit', noMedkits: 'medkit', lowAmmo: 'ammo', wounded: 'heart',
  hungry: 'rations', upgrades: 'hammer', storageNearCap: 'cache', newGear: 'slot',
};
const ORDER: Record<ReadinessLevel, number> = { error: 0, warning: 1, info: 2 };

export function buildReadiness(x: ReadinessInput): ReadinessItem[] {
  const R = t.inv.ready;
  const out: ReadinessItem[] = [];
  const add = (id: ReadinessId, level: ReadinessLevel, text: string, fix: FixTarget | null) => out.push({ id, level, icon: ICON[id], text, fix });
  const fraction = x.cap > 0 ? x.kg / x.cap : 0;
  const level = loadLevel(fraction);
  if (level === 'overloaded') add('overloaded', 'error', R.overloaded(Math.round((x.kg - x.cap) * 10) / 10), 'gear');
  else if (level === 'heavy') {
    const f = encumbranceFactors(fraction);
    add('heavy', 'info', R.heavy(Math.round((1 - f.speed) * 100), Math.round((f.noise - 1) * 100)), 'gear');
  }
  if (x.soldiers.length && !x.soldiers.some((s) => s.role === 'medic')) add('noMedic', 'warning', R.noMedic, x.context === 'prepare' ? 'squad' : null);
  if (x.medkits <= 0) add('noMedkits', 'warning', R.noMedkits, 'gear');
  const low = x.soldiers.filter((_, i) => (x.spareMags[i] ?? 0) < READINESS.lowSpareMagsPerSoldier).map((s) => s.callsign);
  if (low.length) add('lowAmmo', 'warning', R.lowAmmo(low, READINESS.lowSpareMagsPerSoldier), 'gear');
  const hurt = x.soldiers.filter((s) => s.maxHp > 0 && s.hp / s.maxHp < BRIEFING.woundedHpPct).map((s) => s.callsign);
  if (hurt.length) add('wounded', 'warning', R.wounded(hurt), null);
  if (x.hungry > 0) add('hungry', 'info', R.hungry(x.hungry), null);
  if (x.base && x.context === 'prepare') {
    const b = x.base;
    const ups = MODULE_IDS.filter((id) => b.modules.some((m) => m.id === id) && (() => { const c = nextLevelCost(b, id); return !!c && canAfford(b.stock, c); })());
    if (ups.length) add('upgrades', 'info', R.upgrades(ups.map((id) => t.base.modules[id].name)), 'shelter');
    const caps = stockCaps(b);
    const near = RESOURCE_IDS.filter((id) => caps[id] > 0 && b.stock[id] >= caps[id] * READINESS.nearCapShare);
    if (near.length) add('storageNearCap', 'info', R.nearCap(near.map((id) => t.resources[id].short)), 'storage');
    if ((x.armoryLeft ?? []).length) add('newGear', 'info', R.newGear(x.armoryLeft!.length), 'gear');
  }
  return out.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
}

/** Prepare expedition input. */
export function prepareInput(base: BaseState, plan: ExpeditionPlan): ReadinessInput {
  const c = checkPlan(base, plan);
  const left = [...base.armory];
  for (const id of planItems(plan)) left.splice(left.indexOf(id), 1);
  return { context: 'prepare', soldiers: plan.soldiers, spareMags: plan.spareMags, medkits: plan.pack.medkit ?? 0, kg: c.loadKg, cap: c.capacityKg, hungry: c.rationsShort, base, armoryLeft: left };
}

/** Briefing input (the draft preview run). */
export function briefingInput(run: RunState): ReadinessInput {
  const alive = run.roster.filter((s) => s.hp > 0);
  const load = runLoad(run);
  // StartMission tops spare magazines up from the pack, so count them as they will be.
  const after = topUpAmmo(alive, run.pack.resources).roster;
  return { context: 'briefing', soldiers: alive, spareMags: after.map((s) => s.ammo.spare), medkits: run.pack.resources.medkit ?? 0, kg: load.kg, cap: load.cap, hungry: 0 };
}

export function blocks(items: readonly ReadinessItem[]): boolean {
  return items.some((i) => i.level === 'error');
}
