import { BRIEFING, type MissionLength } from '../../data/briefing';
import { t } from '../../i18n/en';
import { briefingIntel } from '../../sim/run/lootEstimate';
import type { RunNode } from '../../sim/run/types';
import { rewardText } from '../run/rewardText';
import type { IconName } from '../theme/icons';
import { areaLabel, NODE_ICONS } from './runVM';

/**
 * What a mission node card and its sheet show (TASK 15b): only data the run already has. Warnings are
 * facts about the mission (runners, final waves), never invented requirements.
 */
export interface NodeInfo {
  icon: IconName;
  title: string;
  objective: string | null;
  objectiveIcon: IconName | null;
  area: string | null;
  length: MissionLength | null;
  lengthText: string | null;
  threat: { pips: number; max: number; text: string } | null;
  hostiles: string | null;
  buildings: string[];
  loot: string | null;
  reward: string | null;
  warnings: string[];
}

/** `withIntel` false skips the generated-map intel (buildings, loot band): it builds the map, so only nodes you can pick need it. */
export function nodeInfo(node: RunNode, withIntel = true): NodeInfo {
  const N = t.flow.node;
  const m = node.mission;
  const intel = m && withIntel ? briefingIntel(m) : null;
  const length = m ? (BRIEFING.length[m.template] ?? null) : null;
  const warnings: string[] = [];
  if (m && m.runners > 0) warnings.push(N.runnersWarn(m.runners));
  if (node.kind === 'final') warnings.push(N.finalWarn);
  return {
    icon: NODE_ICONS[node.kind],
    title: t.run.nodeKinds[node.kind],
    objective: m ? t.run.objectives[m.objective] : null,
    objectiveIcon: m ? (BRIEFING.objectiveIcon[m.objective] as IconName) : null,
    area: areaLabel(node),
    length,
    lengthText: length ? N.length[length] : null,
    threat: node.risk > 0 ? { pips: Math.min(node.risk, BRIEFING.threatMax), max: BRIEFING.threatMax, text: N.threatText(Math.min(node.risk, BRIEFING.threatMax), BRIEFING.threatMax) } : null,
    hostiles: m ? `${t.run.map.zombies(...m.zombieBand)}${m.runners > 0 ? `, ${t.run.briefing.runners(m.runners)}` : ''}` : null,
    buildings: intel ? intel.buildings.map((id) => t.run.briefing.buildingTypes[id] ?? id) : [],
    loot: intel ? t.run.briefing.lootBand[intel.loot] : null,
    reward: node.reward ? rewardText(node.reward) : null,
    warnings,
  };
}
