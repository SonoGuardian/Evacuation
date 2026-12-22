import { endRewardAmount } from './rewards';
import { DISTRICT_MISSION, FINAL_MISSION, FIRST_MISSION, type MissionConfig } from '../../data/missions';
import { CLEAR, COLLECT, REACH, RETRIEVE, type ObjectiveConfig, type ObjectiveType } from '../../data/objectives';
import { RUN_LAYOUT, RUN_OBJECTIVES, RUN_TIERS, type RewardKind, type TierConfig } from '../../data/run';
import { FINAL } from '../../data/finalMission';
import { deriveSeed, pick, roll } from './seed';
import type { MissionSpec, Reward, RunNode } from './types';

const REWARD_KINDS: readonly Exclude<RewardKind, 'item'>[] = ['ammo', 'medkits', 'survivor'];

export function tierConfig(tier: number): TierConfig {
  return RUN_TIERS[Math.min(RUN_TIERS.length, Math.max(1, tier)) - 1];
}

/** Whole run map from the seed: one array of nodes per layer (RUN_LAYOUT). Deterministic. */
export function generateRunMap(seed: string): RunNode[][] {
  return RUN_LAYOUT.map((layer, li) => {
    const used: RewardKind[] = [];
    return layer.nodes.map((kind, ni) => {
      const id = `L${li}N${ni}`;
      if (kind === 'final') return finalNode(seed, id, layer.tier);
      if (kind !== 'mission') return { id, kind, tier: layer.tier, risk: 0, mission: null, reward: null };
      const mission = missionSpec(seed, li, ni, layer.tier);
      // Different reward kinds within a layer when possible (rolled, then shifted past used kinds).
      const start = Math.floor(roll(seed, 'reward', li, ni) * REWARD_KINDS.length);
      let rewardKind = REWARD_KINDS[start];
      for (let k = 0; k < REWARD_KINDS.length && used.includes(rewardKind); k++) {
        rewardKind = REWARD_KINDS[(start + k + 1) % REWARD_KINDS.length];
      }
      used.push(rewardKind);
      const reward: Reward = { kind: rewardKind, amount: endRewardAmount(rewardKind, layer.tier) };
      return { id, kind, tier: layer.tier, risk: riskOf(layer.tier, mission), mission, reward };
    });
  });
}

function missionSpec(seed: string, layer: number, index: number, tier: number): MissionSpec {
  const cfg = tierConfig(tier);
  const template = roll(seed, 'template', layer, index) < cfg.blockChance ? 'block' : 'district';
  // The fixed opener is always a plain "reach" mission.
  const objective: ObjectiveType = layer === 0 ? 'reach' : pick(RUN_OBJECTIVES[template], seed, 'objective', layer, index);
  const base = template === 'block' ? FIRST_MISSION : DISTRICT_MISSION;
  const lo = base.zombies.reduce((a, g) => a + g.count[0], 0);
  const hi = base.zombies.reduce((a, g) => a + g.count[1], 0);
  const band: [number, number] = [Math.round(lo * cfg.zombieCountFactor), Math.round(hi * cfg.zombieCountFactor)];
  return {
    template,
    objective,
    zombieBand: band,
    runners: Math.round(((band[0] + band[1]) / 2) * cfg.runnerShare),
    seed: deriveSeed(seed, 'mission', layer, index),
  };
}

function finalNode(seed: string, id: string, tier: number): RunNode {
  const n = FINAL.sleepers.walker + FINAL.sleepers.runner;
  const mission: MissionSpec = {
    template: 'final',
    objective: 'hold',
    zombieBand: [n, n],
    runners: FINAL.sleepers.runner,
    seed: deriveSeed(seed, 'final'),
  };
  return { id, kind: 'final', tier, risk: 4, mission, reward: null };
}

/** 1-4 skulls: tier, plus one for a kill-all objective, plus one for a large zombie count. */
export function riskOf(tier: number, m: MissionSpec): number {
  const base = Math.ceil(tier * 0.75);
  const extra = (m.objective === 'clear' ? 1 : 0) + (m.zombieBand[1] >= 16 ? 1 : 0);
  return Math.min(4, Math.max(1, base + extra));
}

/** The playable mission for a node: template map + tier-scaled zombies + the node's objective. */
export function missionConfigFor(spec: MissionSpec): MissionConfig {
  if (spec.template === 'final') return FINAL_MISSION;
  const base = spec.template === 'block' ? FIRST_MISSION : DISTRICT_MISSION;
  const objectives: Record<string, ObjectiveConfig> = { reach: REACH, retrieve: RETRIEVE, clear: CLEAR, collect: COLLECT };
  const [lo, hi] = spec.zombieBand;
  return {
    ...base,
    objective: objectives[spec.objective] ?? REACH,
    zombies: [
      { type: 'walker', count: [Math.max(0, lo - spec.runners), Math.max(0, hi - spec.runners)] },
      { type: 'runner', count: [spec.runners, spec.runners] },
    ],
  };
}
