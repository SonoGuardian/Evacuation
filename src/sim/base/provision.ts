import { CARRY, itemKg } from '../../data/load';
import type { ItemId, ItemSlot } from '../../data/items';
import { fitBlock, setSlot } from '../run/equip';
import { MODULE_EFFECTS } from '../../data/modules';
import { PROVISION } from '../../data/provision';
import { SURVIVOR_NAMES } from '../../data/run';
import { RESOURCE_IDS, type Resources, ammoResource, emptyResources, getResource, resourcesWeight } from '../../data/resources';
import { getRole } from '../../data/roles';
import { getWeapon } from '../../data/weapons';
import { generateLook } from '../look';
import { computeEffectiveStats } from '../stats';
import { soldierCapacity, wornGear } from '../load';
import { createRun } from '../run/reducer';
import { emptyRecord } from '../run/record';
import { startingRoster, weaponOf } from '../run/roster';
import { addEvents, recordEvent } from '../run/serviceRecord';
import { deriveSeed, pick } from '../run/seed';
import { newSoldierFields } from '../run/soldierGen';
import type { RunState, SoldierState, SquadIdentity } from '../run/types';
import { startOfRun } from './actions';
import { campHealBonus, candidateCount, firstGroupSmaller, moduleLevel, reinforcementDelayBonus, squadSizeCap } from './effects';
import type { BaseState } from './types';

/**
 * Expedition provisioning (TASK 13e): who goes, what they carry, what it costs the shelter.
 * A plan lists the chosen soldiers (their equipment may use armory items), each one's spare
 * magazines and the squad pack. The loaded magazine also comes from the stock while it lasts.
 */
export interface ExpeditionPlan {
  soldiers: SoldierState[];
  spareMags: number[];
  pack: Partial<Resources>;
}

/** Draft candidates (Barracks), deterministic per shelter seed and run count. Empty without Barracks. */
export function draftCandidates(base: BaseState): SoldierState[] {
  const n = candidateCount(base);
  const seed = String(deriveSeed(base.seed, 'candidates', base.stats.runsStarted));
  const roles = ['assault', 'assault', 'marksman', 'medic'] as const;
  const used = new Set<string>();
  const out: SoldierState[] = [];
  for (let i = 0; i < n; i++) {
    const id = i + 1;
    // The first four cover every role (shuffled by seed); the rest are random.
    const role = i < roles.length ? roles[(i + deriveSeed(seed, 'offset')) % roles.length] : pick(roles, seed, 'role', id);
    const free = SURVIVOR_NAMES.callsigns.filter((c) => !used.has(c));
    const callsign = pick(free, seed, 'callsign', id);
    used.add(callsign);
    const s: SoldierState = {
      id,
      name: `${pick(SURVIVOR_NAMES.first, seed, 'first', id)} ${pick(SURVIVOR_NAMES.last, seed, 'last', id)}`,
      callsign,
      role,
      hp: 0,
      maxHp: 0,
      ammo: { loaded: getWeapon(getRole(role).weaponId).magazine, spare: 0 },
      kills: 0,
      missions: 0,
      look: generateLook(seed, id, false),
      ...newSoldierFields(seed, id, role),
      rank: MODULE_EFFECTS.barracksStartRank[moduleLevel(base, 'barracks')],
    };
    const maxHp = computeEffectiveStats(s).stats.maxHp;
    out.push({ ...s, maxHp, hp: maxHp, record: addEvents(emptyRecord(), [recordEvent('joined', 0, null)]) });
  }
  return out;
}

/** The soldiers on offer: candidates with a Barracks, else the fixed starter squad. */
export function squadOptions(base: BaseState, runSeed: string, callsigns: Readonly<Record<string, string>> = {}): SoldierState[] {
  return candidateCount(base) > 0 ? draftCandidates(base) : startingRoster(runSeed, callsigns);
}

/**
 * Stock needed by a plan: loaded + spare magazines per class, plus the pack. With a stock, loaded
 * magazines the stock can't cover after the spares are an emergency issue and cost nothing.
 */
export function planResources(plan: ExpeditionPlan, stock?: Readonly<Resources>): Resources {
  const r = emptyResources();
  const loaded = emptyResources();
  plan.soldiers.forEach((s, i) => {
    const id = ammoResource(weaponOf(s));
    r[id] += plan.spareMags[i] ?? 0;
    loaded[id] += 1;
  });
  for (const id of RESOURCE_IDS) {
    r[id] += plan.pack[id] ?? 0;
    const covered = stock && PROVISION.freeLoadedMagWhenShort ? Math.min(loaded[id], Math.max(0, stock[id] - r[id])) : loaded[id];
    r[id] += covered;
  }
  return r;
}

/** Armory items worn by the plan's soldiers. */
export function planItems(plan: ExpeditionPlan): ItemId[] {
  return plan.soldiers.flatMap((s) => wornGear(s));
}

export function soldierLoadKg(s: SoldierState, spareMags: number): number {
  const w = weaponOf(s);
  return CARRY.baseKitKg + CARRY.weaponKg[w] + wornGear(s).reduce((a, id) => a + itemKg(id), 0) + (spareMags + 1) * getResource(ammoResource(w)).weightKg;
}

export interface PlanCheck {
  capacityKg: number;
  loadKg: number;
  packKg: number;
  freeKg: number;
  rationsNeeded: number;
  rationsShort: number;
  /** Problems that block Start. */
  errors: ('empty' | 'tooMany' | 'stock' | 'items' | 'overloaded' | 'spareCap')[];
  /** Warnings that do not block (no medic, hungry soldiers). */
  warnings: ('noMedic' | 'rations')[];
}

/** Everything the loadout and review screens show, and whether the plan can start. */
export function checkPlan(base: BaseState, plan: ExpeditionPlan): PlanCheck {
  const capacityKg = plan.soldiers.reduce((a, s) => a + soldierCapacity(s), 0);
  const packKg = resourcesWeight(plan.pack);
  const loadKg = plan.soldiers.reduce((a, s, i) => a + soldierLoadKg(s, plan.spareMags[i] ?? 0), 0) + packKg;
  const need = planResources(plan, base.stock);
  const rationsNeeded = plan.soldiers.length * PROVISION.rationsPerSoldier;
  const rationsShort = Math.max(0, rationsNeeded - (base.stock.rations - (plan.pack.rations ?? 0)));
  const errors: PlanCheck['errors'] = [];
  if (plan.soldiers.length === 0) errors.push('empty');
  if (plan.soldiers.length > squadSizeCap(base)) errors.push('tooMany');
  if (RESOURCE_IDS.some((id) => need[id] > base.stock[id])) errors.push('stock');
  if (!itemsAvailable(base.armory, planItems(plan))) errors.push('items');
  if (plan.soldiers.some((s, i) => (plan.spareMags[i] ?? 0) > getWeapon(weaponOf(s)).spareMagazines || (plan.spareMags[i] ?? 0) < 0)) errors.push('spareCap');
  if (loadKg > capacityKg + 1e-9 || plan.soldiers.some((s, i) => soldierLoadKg(s, plan.spareMags[i] ?? 0) > soldierCapacity(s) + 1e-9)) errors.push('overloaded');
  const warnings: PlanCheck['warnings'] = [];
  if (plan.soldiers.length > 0 && !plan.soldiers.some((s) => s.role === 'medic')) warnings.push('noMedic');
  if (rationsShort > 0) warnings.push('rations');
  return { capacityKg, loadKg, packKg, freeKg: Math.max(0, capacityKg - loadKg), rationsNeeded, rationsShort, errors, warnings };
}

function itemsAvailable(armory: readonly ItemId[], want: readonly ItemId[]): boolean {
  const left = [...armory];
  for (const id of want) {
    const i = left.indexOf(id);
    if (i < 0) return false;
    left.splice(i, 1);
  }
  return true;
}

/** Auto-fill: role targets for spare magazines, then medkits, never past stock or capacity. */
export function autoFill(base: BaseState, soldiers: SoldierState[]): ExpeditionPlan {
  const plan: ExpeditionPlan = { soldiers, spareMags: soldiers.map(() => 0), pack: {} };
  const fits = () => checkPlan(base, plan).errors.length === 0;
  if (!fits()) return plan;
  soldiers.forEach((s, i) => {
    const target = Math.min(PROVISION.autoFillMags[s.role], getWeapon(weaponOf(s)).spareMagazines);
    while (plan.spareMags[i] < target) {
      plan.spareMags[i]++;
      if (!fits()) {
        plan.spareMags[i]--;
        break;
      }
    }
  });
  while ((plan.pack.medkit ?? 0) < PROVISION.autoFillMedkits) {
    plan.pack = { ...plan.pack, medkit: (plan.pack.medkit ?? 0) + 1 };
    if (!fits()) {
      plan.pack = { ...plan.pack, medkit: (plan.pack.medkit ?? 0) - 1 };
      break;
    }
  }
  return plan;
}

/** Start the expedition: take the stock, pay rations, build the run. Null if the plan can't start. */
export function startExpedition(
  base: BaseState,
  plan: ExpeditionPlan,
  runSeed: string,
  callsigns: Readonly<Record<string, string>> = {},
  squad: Partial<SquadIdentity> = {},
): { base: BaseState; run: RunState } | null {
  const check = checkPlan(base, plan);
  if (check.errors.length > 0) return null;
  const used = planResources(plan, base.stock);
  const rationsPaid = Math.min(check.rationsNeeded, base.stock.rations - used.rations);
  const stock = { ...base.stock };
  for (const id of RESOURCE_IDS) stock[id] -= used[id];
  stock.rations -= rationsPaid;
  const armory = [...base.armory];
  for (const id of planItems(plan)) armory.splice(armory.indexOf(id), 1);
  const hungry = check.rationsShort;
  const roster = plan.soldiers.map((s, i): SoldierState => {
    const weak = i >= plan.soldiers.length - hungry;
    const loaded = getWeapon(weaponOf(s)).magazine;
    return { ...s, id: i + 1, ammo: { loaded, spare: plan.spareMags[i] ?? 0 }, hp: weak ? Math.round(s.maxHp * PROVISION.weakHpPct) : s.hp };
  });
  const pack = { ...emptyResources(), ...plan.pack };
  const run: RunState = {
    ...createRun(runSeed, callsigns, squad),
    roster,
    pack: { resources: pack, items: [] },
    provisioned: {
      resources: used,
      items: planItems(plan),
      rations: rationsPaid,
      effects: { reinforcementDelaySec: reinforcementDelayBonus(base), firstGroupSmaller: firstGroupSmaller(base), campHealBonus: campHealBonus(base) },
    },
  };
  const nonZero = Object.fromEntries(Object.entries(used).filter(([, n]) => n > 0));
  run.log = [{ type: 'provisioning', squad: roster.length, resources: nonZero, items: planItems(plan).length, rations: rationsPaid, loadPct: Math.round((check.loadKg / Math.max(1, check.capacityKg)) * 100) }];
  const next = startOfRun({
    ...base,
    stock,
    armory,
    stats: { ...base.stats, runsStarted: base.stats.runsStarted + 1 },
    lastLoadout: { soldiers: plan.soldiers.map((s, i) => ({ spareMags: plan.spareMags[i] ?? 0, items: wornGear(s) })), pack: { ...plan.pack } },
  });
  return { base: next, run };
}

/** Fit an armory item on a plan soldier (13e loadout editor). Null when it can't go there. */
export function planEquip(base: BaseState, plan: ExpeditionPlan, index: number, slot: ItemSlot, slotIndex: number, itemId: ItemId | null): ExpeditionPlan | null {
  const s = plan.soldiers[index];
  if (!s) return null;
  if (itemId !== null) {
    if (fitBlock(s, slot, slotIndex, itemId)) return null;
    const others = planItems({ ...plan, soldiers: plan.soldiers.filter((_, i) => i !== index) });
    const mine = wornGear(setSlot(s, slot, slotIndex, null));
    if (!itemsAvailable(base.armory, [...others, ...mine, itemId])) return null;
  }
  const soldiers = plan.soldiers.map((x, i) => (i === index ? setSlot(x, slot, slotIndex, itemId) : x));
  return { ...plan, soldiers };
}

/** "Same as last run": the last preset on these soldiers, if the stock still covers it. */
export function fromLastLoadout(base: BaseState, soldiers: SoldierState[]): ExpeditionPlan | null {
  const last = base.lastLoadout;
  if (!last) return null;
  const plan: ExpeditionPlan = {
    soldiers,
    spareMags: soldiers.map((s, i) => Math.min(last.soldiers[i]?.spareMags ?? 0, getWeapon(weaponOf(s)).spareMagazines)),
    pack: { ...last.pack },
  };
  return checkPlan(base, plan).errors.length === 0 ? plan : null;
}

/** Squad load of a run between missions (13g run map, 15b strip): loadouts and the pack against capacity. */
export function runLoad(run: RunState): { kg: number; cap: number; fraction: number } {
  const alive = run.roster.filter((s) => s.hp > 0);
  const cap = alive.reduce((a, s) => a + soldierCapacity(s), 0);
  const kg = alive.reduce((a, s) => a + soldierLoadKg(s, s.ammo.spare), 0) + resourcesWeight(run.pack.resources) + run.pack.items.reduce((a, id) => a + itemKg(id), 0);
  return { kg, cap, fraction: cap > 0 ? kg / cap : 0 };
}

export function runLoadFraction(run: RunState): number {
  return runLoad(run).fraction;
}
