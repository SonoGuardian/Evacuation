import { RESOURCE_IDS, type ResourceId } from '../../data/resources';
import { t } from '../../i18n/en';
import type { Settlement } from '../../sim/base/types';

/** Debrief table (TASK 13f/13g): one row per resource that moved, plus summary lines. */
export interface DebriefRow {
  id: ResourceId;
  name: string;
  banked: number;
  returned: number;
  lost: number;
  overflow: number;
}

export interface Debrief {
  title: string;
  rows: DebriefRow[];
  lines: string[];
}

export function debriefVM(s: Settlement): Debrief {
  const D = t.base.debrief;
  const n = (v: number | undefined) => (Number.isFinite(v) ? Math.max(0, v ?? 0) : 0);
  const rows = RESOURCE_IDS.map((id) => ({
    id,
    name: t.resources[id].short,
    banked: n(s.banked[id]),
    returned: n(s.returned[id]) + n(s.produced[id]),
    lost: n(s.lost[id]),
    overflow: n(s.overflow[id]),
  })).filter((r) => r.banked + r.returned + r.lost + r.overflow > 0);
  const lines: string[] = [];
  if (s.epEarned > 0) lines.push(D.ep(s.epEarned));
  if (s.returnedItems.length > 0) lines.push(D.items(s.returnedItems.length));
  if (s.lostItems.length > 0) lines.push(D.itemsLost(s.lostItems.length));
  if (s.rationsSpent > 0) lines.push(D.rations(s.rationsSpent));
  const produced = RESOURCE_IDS.filter((id) => n(s.produced[id]) > 0).map((id) => `${s.produced[id]} ${t.resources[id].short}`);
  if (produced.length > 0) lines.push(D.produced(produced.join(', ')));
  if (rows.length === 0 && lines.length === 0) lines.push(D.nothing);
  return { title: D.outcome[s.outcome], rows, lines };
}
