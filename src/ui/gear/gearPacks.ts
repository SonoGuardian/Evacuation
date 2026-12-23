import { RESOURCE_DISPLAY } from '../../data/itemDisplay';
import { GRID } from '../../data/itemDisplay';
import { ammoResource, type ResourceId } from '../../data/resources';
import { weaponOf } from '../../sim/run/roster';
import { type CellVM, emptyCell, itemCell, packCells, resCell } from '../inventory/cellView';
import { dollCells } from '../inventory/doll';
import type { InvModel, Loc, Move } from '../inventory/model';

/** Pack grids for the Gear screen (TASK 15e). Pure: cells only, no DOM. */
export type PackTab = 'soldier' | 'squad' | 'base';

export function packTabs(model: InvModel): PackTab[] {
  return model.baseResources() ? ['soldier', 'squad', 'base'] : ['soldier', 'squad'];
}

/** Soldier pack: spare magazines, one per cell. Squad pack: medkits, magazines and items. */
export function soldierPackCells(model: InvModel, index: number): CellVM[] {
  const s = model.soldiers()[index];
  if (!s) return [];
  const ammo = ammoResource(weaponOf(s));
  return packCells({ kind: 'soldier', index }, { [ammo]: model.spare(index) }, [], GRID.columnsPhone * 2);
}

export function squadPackCells(model: InvModel): CellVM[] {
  return packCells({ kind: 'squad' }, model.squadResources(), model.squadItems(), GRID.packMinCells);
}

/** Base storage as stacks (it is the source in Prepare): only what can go on an expedition, plus armory gear. */
export function baseCells(model: InvModel): CellVM[] {
  const res = model.baseResources();
  const items = model.baseItems() ?? [];
  if (!res) return [];
  const loc: Loc = { kind: 'base' };
  const ids = (Object.keys(res) as ResourceId[])
    .filter((id) => (RESOURCE_DISPLAY[id].category === 'ammo' || RESOURCE_DISPLAY[id].category === 'medical') && (res[id] ?? 0) > 0)
    .sort((a, b) => RESOURCE_DISPLAY[a].order - RESOURCE_DISPLAY[b].order);
  const out: CellVM[] = ids.map((id, i) => ({ ...resCell(loc, id, res[id] ?? 0, i), stack: true }));
  items.forEach((id, i) => out.push(itemCell(loc, id, i)));
  for (let i = out.length; i < GRID.gearMinCells; i++) out.push(emptyCell(loc, 500 + i));
  return out;
}

/** Everything a soldier carries back to the source (base in Prepare, squad pack during a run), weapon kept. */
export function clearSoldierMoves(model: InvModel, index: number): Move[] {
  const s = model.soldiers()[index];
  if (!s) return [];
  const to: Loc = model.baseResources() ? { kind: 'base' } : { kind: 'squad' };
  const moves: Move[] = dollCells(s)
    .filter((c) => c.item && c.id !== 'weapon')
    .map((c) => ({ entry: { kind: 'item', id: c.item! }, from: { kind: 'slot', index, slot: c.id }, to, amount: 1 }));
  const spare = model.spare(index);
  if (spare > 0) moves.push({ entry: { kind: 'res', id: ammoResource(weaponOf(s)) }, from: { kind: 'soldier', index }, to, amount: spare });
  return moves;
}

/** Apply moves in order, skipping refused ones. */
export function applyMoves(model: InvModel, moves: readonly Move[]): InvModel {
  return moves.reduce((m, mv) => (m.check(mv).ok ? m.apply(mv) : m), model);
}

/** Total kg and item count across the squad and the base: a move never changes them (tests). */
export function totals(model: InvModel): { items: number; mags: number } {
  const soldiers = model.soldiers();
  const items = soldiers.reduce((a, s) => a + dollCells(s).filter((c) => c.item && c.id !== 'weapon').length, 0) + model.squadItems().length + (model.baseItems()?.length ?? 0);
  const res = model.baseResources();
  const mags = soldiers.reduce((a, _, i) => a + model.spare(i), 0) + Object.entries(model.squadResources()).reduce((a, [id, n]) => a + (id.startsWith('ammo') ? (n ?? 0) : 0), 0) + (res ? res['ammo.rifle'] + res['ammo.dmr'] + res['ammo.pdw'] : 0);
  return { items, mags };
}
