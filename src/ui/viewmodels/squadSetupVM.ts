import { SQUAD_COLORS } from '../../data/squadColors';
import { STARTING_SQUAD } from '../../data/soldiers';
import { t } from '../../i18n/en';
import { validateSquadName } from '../../sim/run/naming';
import { applyCallsigns } from '../../sim/run/rename';
import { cleanIdentity } from '../../sim/run/squadIdentity';
import type { SquadPrefs } from '../squadPrefs';
import { cssColor } from '../dom';
import { nameErrorText } from './nameErrorText';

export interface SwatchVM {
  id: string;
  label: string;
  css: string;
  selected: boolean;
}

export interface SetupSoldierVM {
  defId: string;
  callsign: string;
  original: string;
  role: string;
  /** Everyone else's callsign (for the rename sheet). */
  others: string[];
}

export interface SquadSetupVM {
  name: string;
  /** Name typed so far is invalid: why (null = fine). */
  nameError: string | null;
  colorId: string;
  swatches: SwatchVM[];
  soldiers: SetupSoldierVM[];
}

/** The squad setup screen (TASK 12e) from stored prefs plus the name being typed. Pure. */
export function squadSetupVM(prefs: SquadPrefs, typedName?: string): SquadSetupVM {
  const id = cleanIdentity(prefs.squad);
  const check = typedName === undefined ? null : validateSquadName(typedName);
  const squad = applyCallsigns(STARTING_SQUAD, prefs.callsigns);
  return {
    name: typedName ?? id.name,
    nameError: check && !check.ok ? nameErrorText(check.error, 'squad') : null,
    colorId: id.colorId,
    swatches: SQUAD_COLORS.map((c) => ({ id: c.id, label: t.squad.colors[c.id] ?? c.id, css: cssColor(c.color), selected: c.id === id.colorId })),
    soldiers: squad.map((d, i) => ({
      defId: d.id,
      callsign: d.callsign,
      original: STARTING_SQUAD[i].callsign,
      role: t.roles[d.roleId].name,
      others: squad.filter((o) => o !== d).map((o) => o.callsign),
    })),
  };
}

/** New prefs after a valid name / colour / callsign change (invalid input changes nothing). */
export function withSquadName(prefs: SquadPrefs, name: string): SquadPrefs {
  const check = validateSquadName(name);
  return check.ok ? { ...prefs, squad: { ...prefs.squad, name: check.value } } : prefs;
}

export function withSquadColor(prefs: SquadPrefs, colorId: string): SquadPrefs {
  return SQUAD_COLORS.some((c) => c.id === colorId) ? { ...prefs, squad: { ...prefs.squad, colorId } } : prefs;
}

export function withCallsign(prefs: SquadPrefs, defId: string, callsign: string): SquadPrefs {
  const original = STARTING_SQUAD.find((d) => d.id === defId)?.callsign;
  const callsigns = { ...prefs.callsigns };
  if (callsign === original) delete callsigns[defId];
  else callsigns[defId] = callsign;
  return { ...prefs, callsigns };
}
