import { ATTRIBUTE_IDS } from '../../data/attributes';
import { BRIEFING } from '../../data/briefing';
import { DEFAULT_FIRE_MODE, type FireMode } from '../../data/fireModes';
import type { FormationId } from '../../data/formations';
import type { LoadLevel } from '../../data/load';
import type { Gait } from '../../data/noise';
import { getWeapon } from '../../data/weapons';
import { t } from '../../i18n/en';
import { runLoad } from '../../sim/base/provision';
import { loadLevel } from '../../sim/encumbrance';
import { weaponOf } from '../../sim/run/roster';
import type { RunState } from '../../sim/run/types';
import { type BriefingDraft, canUndo, pendingCount, previewRun, squadFireMode } from './briefingDraft';

/** Briefing view-model (TASK 15b): everything the screen shows, from the run and the draft. Pure. */
export interface BriefingSoldier {
  id: number;
  callsign: string;
  role: string;
  roleName: string;
  roleLetter: string;
  rank: number;
  hp: number;
  maxHp: number;
  wounded: boolean;
  attrs: string;
  fireMode: FireMode;
  mags: string;
  gear: string[];
}

export interface BriefingView {
  nodeId: string;
  runId: string;
  soldiers: BriefingSoldier[];
  formation: FormationId;
  gait: Gait;
  /** Common fire mode, null = mixed. */
  fireMode: FireMode | null;
  pending: number;
  canUndo: boolean;
  canRedo: boolean;
  load: { kg: number; cap: number; level: LoadLevel; text: string } | null;
  overloaded: boolean;
  deployDisabled: boolean;
}

export function buildBriefingView(run: RunState, draft: BriefingDraft): BriefingView {
  const preview = previewRun(run, draft);
  const soldiers = preview.roster.map((s) => {
    const cap = getWeapon(weaponOf(s)).spareMagazines;
    return {
      id: s.id,
      callsign: s.callsign,
      role: s.role,
      roleName: t.roles[s.role].name,
      roleLetter: t.roles[s.role].letter,
      rank: s.rank,
      hp: Math.round(s.hp),
      maxHp: s.maxHp,
      wounded: s.maxHp > 0 && s.hp / s.maxHp < BRIEFING.woundedHpPct,
      attrs: ATTRIBUTE_IDS.map((a) => `${t.soldier.attributes[a][0]} ${s.attributes[a]}`).join(' · '),
      fireMode: s.fireMode ?? DEFAULT_FIRE_MODE,
      mags: t.flow.briefing.mags(s.ammo.spare, cap),
      gear: [s.equipment.armor, ...s.equipment.utility].filter((x): x is NonNullable<typeof x> => !!x).map((id) => t.soldier.items[id][0]),
    };
  });
  let load: BriefingView['load'] = null;
  if (preview.provisioned) {
    const l = runLoad(preview);
    const level = loadLevel(l.fraction);
    const kg = Math.round(l.kg * 10) / 10;
    load = { kg, cap: Math.round(l.cap), level, text: t.flow.strip.load(kg, Math.round(l.cap), t.base.load.levels[level]) };
  }
  const overloaded = load?.level === 'overloaded';
  return {
    nodeId: draft.nodeId,
    runId: t.flow.briefing.runId(run.seed, draft.nodeId),
    soldiers,
    formation: draft.formation,
    gait: draft.gait,
    fireMode: squadFireMode(preview),
    pending: pendingCount(draft),
    canUndo: canUndo(draft),
    canRedo: draft.redo.length > 0,
    load,
    overloaded,
    deployDisabled: overloaded,
  };
}
