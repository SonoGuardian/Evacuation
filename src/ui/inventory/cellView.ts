import { ITEM_DISPLAY, RESOURCE_DISPLAY } from '../../data/itemDisplay';
import { itemKg } from '../../data/load';
import type { ItemId } from '../../data/items';
import { type ResourceId, getResource } from '../../data/resources';
import { t } from '../../i18n/en';
import type { IconName } from '../theme/icons';
import { type Entry, type InvModel, type Loc, kgText, sameLoc } from './model';
import type { TransferState } from './transfer';

/** One grid cell as data (TASK 15c). `key` is unique on the screen and is what drag/drop and focus use. */
export type CellState = 'empty' | 'filled' | 'selected' | 'target' | 'invalid' | 'locked';

export interface CellVM {
  key: string;
  loc: Loc;
  entry: Entry | null;
  icon: IconName | null;
  count: number | null;
  tier: 1 | 2 | 3 | null;
  label: string;
  state: CellState;
  reason?: string;
  /** Storage stacks always show their count, even 1. */
  stack?: boolean;
}

export function locKey(l: Loc): string {
  return l.kind === 'soldier' ? `soldier:${l.index}` : l.kind === 'slot' ? `slot:${l.index}:${l.slot}` : l.kind;
}

export function entryName(e: Entry, count = 1): string {
  return e.kind === 'res' ? (count === 1 ? t.resources[e.id].one : t.resources[e.id].short) : t.soldier.items[e.id][0];
}

export function entryKg(e: Entry): number {
  return e.kind === 'res' ? getResource(e.id).weightKg : itemKg(e.id);
}

export function resCell(loc: Loc, id: ResourceId, count: number, n: number): CellVM {
  const d = RESOURCE_DISPLAY[id];
  const e: Entry = { kind: 'res', id };
  return { key: `${locKey(loc)}#${id}#${n}`, loc, entry: e, icon: d.icon as IconName, count, tier: d.tier, label: t.inv.cell.label(entryName(e, count), count, kgText(count * entryKg(e))), state: 'filled' };
}

export function itemCell(loc: Loc, id: ItemId, n: number): CellVM {
  const d = ITEM_DISPLAY[id];
  const e: Entry = { kind: 'item', id };
  return { key: `${locKey(loc)}#${id}#${n}`, loc, entry: e, icon: d.icon as IconName, count: null, tier: d.tier, label: t.inv.cell.item(entryName(e), kgText(itemKg(id))), state: 'filled' };
}

export function emptyCell(loc: Loc, n: number, label = t.inv.cell.empty): CellVM {
  return { key: `${locKey(loc)}#empty#${n}`, loc, entry: null, icon: null, count: null, tier: null, label, state: 'empty' };
}

/** Pack cells: magazines and medkits one per cell (TASK 15e: no stacks, no shapes), then gear, then empty cells. */
export function packCells(loc: Loc, res: Partial<Record<ResourceId, number>>, items: readonly ItemId[], min: number): CellVM[] {
  const out: CellVM[] = [];
  const ids = (Object.keys(res) as ResourceId[]).filter((id) => (res[id] ?? 0) > 0).sort((a, b) => RESOURCE_DISPLAY[a].order - RESOURCE_DISPLAY[b].order);
  for (const id of ids) for (let i = 0; i < (res[id] ?? 0); i++) out.push(resCell(loc, id, 1, i));
  [...items].sort((a, b) => ITEM_DISPLAY[a].order - ITEM_DISPLAY[b].order).forEach((id, i) => out.push(itemCell(loc, id, i)));
  for (let i = out.length; i < min; i++) out.push(emptyCell(loc, i));
  return out;
}

/** Mark cells for the current pick: the picked one, valid targets (with the check), invalid ones with the reason. */
export function withPick(cells: CellVM[], pick: TransferState, model: InvModel): CellVM[] {
  if (pick.mode !== 'picked') return cells;
  const verdict = new Map<string, { ok: boolean; reason?: string }>();
  return cells.map((c) => {
    if (c.entry && sameLoc(c.loc, pick.from) && sameEntry(c.entry, pick.entry) && c.state !== 'locked') return { ...c, state: c.key === pickedKey(cells, pick) ? 'selected' : c.state };
    if (sameLoc(c.loc, pick.from)) return c;
    const k = locKey(c.loc);
    if (!verdict.has(k)) verdict.set(k, model.check({ entry: pick.entry, from: pick.from, to: c.loc, amount: pick.amount }));
    const v = verdict.get(k)!;
    return { ...c, state: v.ok ? 'target' : c.state === 'locked' ? 'locked' : 'invalid', reason: v.ok ? undefined : v.reason };
  });
}

function sameEntry(a: Entry, b: Entry): boolean {
  return a.kind === b.kind && a.id === b.id;
}

function pickedKey(cells: CellVM[], pick: Extract<TransferState, { mode: 'picked' }>): string | undefined {
  return cells.find((c) => c.entry && sameLoc(c.loc, pick.from) && sameEntry(c.entry, pick.entry))?.key;
}
