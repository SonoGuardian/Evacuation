import { BRIEFING } from '../../data/briefing';
import type { LoadLevel } from '../../data/load';
import { t } from '../../i18n/en';
import { runLoad } from '../../sim/base/provision';
import { loadLevel } from '../../sim/encumbrance';
import type { RunState } from '../../sim/run/types';

/** Compact squad strip on the run map (TASK 15b): one row, read-only. */
export interface StripSoldier {
  id: number;
  callsign: string;
  roleLetter: string;
  role: string;
  /** 0..5 filled HP pips. */
  hpPips: number;
  wounded: boolean;
  label: string;
}

export interface SquadStripVM {
  soldiers: StripSoldier[];
  medkits: number;
  medkitsText: string;
  load: { kg: number; cap: number; level: LoadLevel; text: string } | null;
}

export const HP_PIPS = 5;

export function squadStripVM(run: RunState): SquadStripVM {
  const S = t.flow.strip;
  const soldiers = run.roster.map((s) => {
    const share = s.maxHp > 0 ? Math.max(0, s.hp) / s.maxHp : 0;
    const wounded = share < BRIEFING.woundedHpPct;
    return {
      id: s.id,
      callsign: s.callsign,
      roleLetter: t.roles[s.role].letter,
      role: s.role,
      hpPips: Math.max(s.hp > 0 ? 1 : 0, Math.round(share * HP_PIPS)),
      wounded,
      label: `${S.hp(s.callsign, Math.round(s.hp), s.maxHp)}${wounded ? `, ${S.wounded}` : ''}`,
    };
  });
  const medkits = run.pack.resources.medkit;
  let load: SquadStripVM['load'] = null;
  if (run.provisioned) {
    const l = runLoad(run);
    const level = loadLevel(l.fraction);
    const kg = Math.round(l.kg * 10) / 10;
    const cap = Math.round(l.cap);
    load = { kg, cap, level, text: S.load(kg, cap, t.base.load.levels[level]) };
  }
  return { soldiers, medkits, medkitsText: S.medkits(medkits), load };
}
