import { t } from '../../i18n/en';
import { soldierCapacity } from '../../sim/load';
import type { SoldierState } from '../../sim/run/types';
import { openSheet } from '../components/sheet';
import { el } from '../dom';
import { type CellVM, entryName } from '../inventory/cellView';
import { itemDetail } from '../inventory/itemDetail';
import type { GridHandlers } from '../inventory/itemGrid';
import type { InvModel } from '../inventory/model';
import { IDLE } from '../inventory/transfer';
import { dollView, statStrip } from './gearVM';
import { paperDoll } from './paperDoll';

/** A look-only model of one soldier: every move is refused (character sheet, missions). */
export function soloModel(s: SoldierState): InvModel {
  const m: InvModel = {
    context: 'run',
    soldiers: () => [s],
    spare: () => s.ammo.spare,
    squadResources: () => ({}),
    squadItems: () => [],
    baseResources: () => null,
    baseItems: () => null,
    load: () => ({ kg: 0, cap: soldierCapacity(s), fraction: 0, level: 'light', soldiers: [{ kg: 0, cap: soldierCapacity(s) }] }),
    check: () => ({ ok: false, reason: t.inv.gear.readOnly, deltaKg: 0 }),
    apply: () => m,
  };
  return m;
}

/** The paper doll and stat strip, look only (TASK 15e: character sheet Gear tab). Tap a slot for details. */
export function dollCard(s: SoldierState): HTMLElement {
  const box = el('div', 'gear-card');
  const show = (c: CellVM) => c.entry && openSheet(entryName(c.entry), itemDetail({ entry: c.entry, count: 1 }));
  const h: GridHandlers = { tap: show, double: show, details: show, drop: () => undefined, cancel: () => undefined, lookup: () => undefined };
  const doll = paperDoll(s, dollView(soloModel(s), 0, IDLE), Math.min(360, window.innerWidth - 64), h);
  const stats = el('dl', 'gear__stats');
  for (const st of statStrip(s, s)) {
    const d = el('div', 'gear__stat');
    d.append(el('dt', '', t.inv.gear.stats[st.key]), el('dd', 'num', st.value));
    stats.append(d);
  }
  box.append(doll.el, stats);
  return box;
}
