import { EXPANSION } from '../../data/modules';
import { ammoResource, type Resources } from '../../data/resources';
import type { ItemId } from '../../data/items';
import { getRole } from '../../data/roles';
import { getWeapon } from '../../data/weapons';
import type { RunState, SoldierState } from '../run/types';
import { addToStock } from './base';
import { bankMissionLoot, bankingOverflow } from './bank';
import { pantryProduction } from './effects';
import type { BaseState, RunOutcome, SettleResult, Settlement } from './types';

/** How the run ended, or null while it is still going. */
export function runOutcome(run: RunState): RunOutcome | null {
  if (run.phase === 'won') return 'won';
  if (run.phase === 'lost') return run.retreated ? 'retreated' : 'lost';
  return null;
}

/**
 * Magazines a soldier brings home: the spares, plus the loaded one if it is at least half full
 * (a nearly empty magazine is topped up from loose rounds, which we do not track).
 */
export function soldierMags(s: SoldierState): number {
  const mag = getWeapon(getRole(s.role).weaponId).magazine;
  return s.ammo.spare + (s.ammo.loaded * 2 >= mag ? 1 : 0);
}

/** Items a soldier carries that go back to the armory (armor and utility; the role weapon stays). */
export function soldierItems(s: SoldierState): ItemId[] {
  return [s.equipment.armor, ...s.equipment.utility].filter((i): i is ItemId => !!i);
}

/** Everything the living squad and the pack carry: resources and items. */
export function carried(run: RunState): { resources: Partial<Resources>; items: ItemId[] } {
  const resources: Partial<Resources> = {};
  for (const [id, n] of Object.entries(run.pack.resources) as [keyof Resources, number][]) if (n > 0) resources[id] = n;
  const items = [...run.pack.items];
  for (const s of run.roster) {
    if (s.hp <= 0) continue;
    const id = ammoResource(getRole(s.role).weaponId);
    resources[id] = (resources[id] ?? 0) + soldierMags(s);
    items.push(...soldierItems(s));
  }
  return { resources, items };
}

/**
 * Settle a finished run into the base (13a/13f). Pure and idempotent through `run.settled`.
 * Won or retreated: what the squad carries returns (to the caps). Won also earns EP and Pantry
 * rations. Lost: everything carried is gone; banked materials from earlier missions stay.
 */
export function settleRun(base: BaseState, run: RunState): SettleResult | null {
  const outcome = runOutcome(run);
  if (!outcome || run.settled) return null;
  // A final mission won: its materials are banked first (13f), like any successful mission.
  const banked = bankMissionLoot(base, run);
  if (banked) {
    base = banked.base;
    run = banked.run;
  }
  const home = carried(run);
  const summary: Settlement = {
    outcome,
    banked: { ...(run.banked ?? {}) },
    returned: {},
    returnedItems: [],
    lost: {},
    lostItems: [],
    overflow: bankingOverflow(run),
    rationsSpent: run.provisioned?.rations ?? 0,
    epEarned: 0,
    produced: {},
  };
  let next: BaseState = { ...base, stats: { ...base.stats } };
  if (outcome === 'lost') {
    summary.lost = home.resources;
    summary.lostItems = home.items;
    next.stats.runsLost++;
  } else {
    const r = addToStock(next, home.resources);
    next = { ...next, stock: r.stock, armory: [...next.armory, ...home.items] };
    summary.returned = r.added;
    summary.returnedItems = home.items;
    for (const [id, n] of Object.entries(r.overflow)) summary.overflow[id as keyof Resources] = (summary.overflow[id as keyof Resources] ?? 0) + (n ?? 0);
    if (outcome === 'won') {
      summary.epEarned = EXPANSION.epPerWin;
      next.expansionPoints += EXPANSION.epPerWin;
      next.stats.runsWon++;
      const rations = pantryProduction(next);
      if (rations > 0) {
        const p = addToStock(next, { rations });
        next = { ...next, stock: p.stock };
        if (p.added.rations) summary.produced.rations = p.added.rations;
        for (const [id, n] of Object.entries(p.overflow)) summary.overflow[id as keyof Resources] = (summary.overflow[id as keyof Resources] ?? 0) + (n ?? 0);
      }
    } else next.stats.runsRetreated++;
  }
  const log = [...run.log, { type: 'settlement' as const, outcome, returned: summary.returned, lost: summary.lost, overflow: summary.overflow, epEarned: summary.epEarned }];
  return { base: next, run: { ...run, settled: true, settlement: summary, log }, summary };
}
