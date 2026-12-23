import { RUN, type RewardKind } from '../../data/run';
import { ammoResource } from '../../data/resources';
import type { WeaponId } from '../../data/weapons';
import { makeSurvivor, weaponOf } from './roster';
import { tierConfig } from './runMap';
import { pick } from './seed';
import type { GearId } from '../../data/items';
import type { MissionResult, Reward, RunNode, RunState, SoldierState } from './types';

/** Was this mission silent (success with at most `silentShotsThreshold` shots)? */
export function isSilent(result: MissionResult): boolean {
  return result.outcome === 'success' && result.stats.shots <= RUN.silentShotsThreshold;
}

/**
 * The reward actually paid for a mission node: the advertised amount, +retrieveBonus for retrieve
 * missions, then x silentMultiplier (rounded up) when silent. Nothing on failure.
 */
export function earnedReward(node: RunNode, result: MissionResult): Reward | null {
  if (!node.reward || result.outcome !== 'success') return null;
  let amount = node.reward.amount;
  if (node.mission?.objective === 'retrieve' || node.mission?.objective === 'collect') amount += RUN.retrieveBonus;
  if (isSilent(result)) amount = Math.ceil(amount * RUN.silentMultiplier);
  return { kind: node.reward.kind, amount };
}

/**
 * Split `count` magazines across weapon classes by roster composition: one at a time, cycling
 * through the roster in order and giving each soldier's weapon class the next magazine.
 */
export function splitAmmo(roster: readonly SoldierState[], count: number): Partial<Record<WeaponId, number>> {
  const out: Partial<Record<WeaponId, number>> = {};
  if (roster.length === 0) return out;
  for (let i = 0; i < count; i++) {
    const w = weaponOf(roster[i % roster.length]);
    out[w] = (out[w] ?? 0) + 1;
  }
  return out;
}

/** Add a reward to the run (reserve or roster). Survivors past `maxRoster` become medkits. */
export function applyReward(run: RunState, reward: Reward, ...seedParts: readonly (string | number)[]): RunState {
  switch (reward.kind) {
    case 'ammo': {
      const reserve = { ...run.pack.resources };
      for (const [w, n] of Object.entries(splitAmmo(run.roster, reward.amount)) as [WeaponId, number][]) reserve[ammoResource(w)] += n;
      return { ...run, pack: { ...run.pack, resources: reserve } };
    }
    case 'medkits':
      return { ...run, pack: { ...run.pack, resources: { ...run.pack.resources, medkit: run.pack.resources.medkit + reward.amount } } };
    case 'item': {
      const items: GearId[] = [];
      for (let i = 0; i < reward.amount; i++) items.push(i === 0 && reward.itemId ? reward.itemId : rollGear(run, ...seedParts, i));
      return { ...run, pack: { ...run.pack, items: [...run.pack.items, ...items] } };
    }
    case 'survivor': {
      let next = run;
      let extraMedkits = 0;
      for (let i = 0; i < reward.amount; i++) {
        if (next.roster.length >= RUN.maxRoster) {
          extraMedkits += RUN.survivorFallbackMedkits;
          continue;
        }
        next = { ...next, roster: [...next.roster, makeSurvivor(next, ...seedParts, i)] };
      }
      return { ...next, pack: { ...next.pack, resources: { ...next.pack.resources, medkit: next.pack.resources.medkit + extraMedkits } } };
    }
  }
}

/** A mission node's advertised end reward: tier amount x endRewardFactor (min 1); survivors unscaled. */
export function endRewardAmount(kind: Exclude<RewardKind, 'item'>, tier: number): number {
  const base = tierConfig(tier).reward[kind];
  return kind === 'survivor' ? base : Math.max(1, Math.round(base * RUN.endRewardFactor));
}

/** One piece of gear from RUN.cacheGear, derived from the run seed and what it is for. */
export function rollGear(run: RunState, ...seedParts: readonly (string | number)[]): GearId {
  return pick(RUN.cacheGear, run.seed, 'gear', ...seedParts);
}

/**
 * Cache bundles for a node of this tier: ammo, medkits, one piece of gear (TASK 11c, shown by name),
 * and a survivor while the roster has room.
 */
export function cacheOptions(run: RunState, tier: number): Reward[] {
  const amounts = tierConfig(tier).reward;
  const kinds: RewardKind[] = ['ammo', 'medkits', 'item'];
  if (run.roster.length < RUN.maxRoster) kinds.push('survivor');
  return kinds.map((kind) =>
    kind === 'item' ? { kind, amount: 1, itemId: rollGear(run, 'cache', run.position.layer) } : { kind, amount: amounts[kind as keyof typeof amounts] },
  );
}
