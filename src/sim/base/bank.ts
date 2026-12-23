import type { Resources, ResourceId } from '../../data/resources';
import type { RunState } from '../run/types';
import { addToStock } from './base';
import type { BaseState } from './types';

/**
 * BankMissionLoot (TASK 13f): banked materials from a successful mission go straight to the shelter
 * stock (to the caps; the rest is lost and reported), so they stay even if the run is lost later.
 * Returns null when nothing waits to be banked (idempotent: the run's `toBank` is cleared).
 */
export function bankMissionLoot(base: BaseState, run: RunState): { base: BaseState; run: RunState; added: Partial<Resources>; overflow: Partial<Resources> } | null {
  const pending = run.toBank;
  if (!pending || Object.keys(pending).length === 0) return null;
  const r = addToStock(base, pending);
  const banked = { ...(run.banked ?? {}) };
  for (const [id, n] of Object.entries(r.added) as [ResourceId, number][]) banked[id] = (banked[id] ?? 0) + n;
  const nodeId = run.position.nodeId ?? '';
  const next: RunState = {
    ...run,
    toBank: {},
    banked,
    log: [...run.log, { type: 'banking', nodeId, banked: r.added, overflow: r.overflow }],
  };
  return { base: { ...base, stock: r.stock }, run: next, added: r.added, overflow: r.overflow };
}

/** Everything lost to full storage while banking over the run (from the run log). */
export function bankingOverflow(run: RunState): Partial<Resources> {
  const out: Partial<Resources> = {};
  for (const e of run.log) {
    if (e.type !== 'banking') continue;
    for (const [id, n] of Object.entries(e.overflow) as [ResourceId, number][]) out[id] = (out[id] ?? 0) + n;
  }
  return out;
}
