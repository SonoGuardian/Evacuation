import { getRecipe } from '../../data/recipes';
import type { ModuleId } from '../../data/modules';
import { t } from '../../i18n/en';
import { draftCandidates } from '../../sim/base/provision';
import type { BaseState } from '../../sim/base/types';
import { soldierCapacity } from '../../sim/load';
import { uiButton } from '../components/button';
import { card, chip, sectionTitle } from '../components/card';
import { confirmDialog } from '../components/confirmDialog';
import { openSheet } from '../components/sheet';
import { toast } from '../components/toast';
import { el } from '../dom';
import { resourceList } from '../resourceText';
import { loadArchive } from '../run/runStore';
import { runHistory } from '../viewmodels/runVM';
import { buildOptions, moduleDetail, recipeRows } from '../viewmodels/shelterVM';
import type { ShelterDispatch } from './shelterHub';
import { costRow } from './shelterParts';

/** Shelter sheets (TASK 13g): build, module detail, workshop, armory, barracks, records. */

export function recipeName(id: string): string {
  const r = getRecipe(id);
  if (!r) return id;
  if (r.makes.item) return t.soldier.items[r.makes.item][0];
  const [res, n] = Object.entries(r.makes.resources ?? {})[0] ?? ['', 0];
  if (res === 'medkit') return t.base.craft.medkit;
  return t.base.craft.mags(n ?? 0, t.resources[res as keyof typeof t.resources]?.short.replace(' mags', '') ?? res);
}

export function openBuild(base: BaseState, slot: number, dispatch: ShelterDispatch): void {
  const body = el('div', 'shelter-sheet');
  const opts = buildOptions(base);
  if (opts.length === 0) body.append(el('p', 'muted', t.base.build.none));
  const sheet = openSheet(t.base.build.title(slot), body);
  for (const o of opts) {
    const c = card('shelter-option');
    c.append(
      el('strong', '', o.name),
      el('p', 'shelter-slot__effect', o.effect),
      costRow(o.cost),
      uiButton({
        label: t.base.build.confirm,
        variant: 'primary',
        disabled: !o.affordable,
        onPress: () => {
          sheet.close();
          dispatch({ type: 'Build', moduleId: o.id, slot });
        },
      }).el,
    );
    body.append(c);
  }
}

export function openModule(base: BaseState, id: ModuleId, dispatch: ShelterDispatch): void {
  const M = t.base.module;
  const d = moduleDetail(base, id);
  const body = el('div', 'shelter-sheet');
  body.append(sectionTitle(M.now), el('p', '', d.now));
  const sheet = openSheet(d.name, body);
  if (d.next && d.cost) {
    body.append(sectionTitle(M.next), el('p', '', d.next), costRow(d.cost));
    body.append(
      uiButton({
        label: t.base.hub.upgrade,
        variant: 'primary',
        disabled: !d.affordable,
        onPress: () => {
          sheet.close();
          dispatch({ type: 'Upgrade', moduleId: id });
        },
      }).el,
    );
  } else body.append(el('p', 'muted', t.base.hub.maxed));
  if (d.refund) {
    const refund = resourceList(d.refund) || M.nothingBack;
    body.append(
      uiButton({
        label: M.demolish,
        variant: 'danger',
        onPress: () => {
          sheet.close();
          confirmDialog({ title: M.demolishTitle(d.name), message: M.demolishMessage(refund), confirmLabel: M.demolish, cancelLabel: M.demolishKeep, danger: true, onConfirm: () => dispatch({ type: 'Demolish', moduleId: id }) });
        },
      }).el,
    );
  }
}

export function openWorkshop(base: BaseState, dispatch: ShelterDispatch): void {
  const C = t.base.craft;
  const body = el('div', 'shelter-sheet');
  const rows = recipeRows(base, recipeName);
  if (rows.every((r) => r.block === 'locked')) body.append(el('p', 'muted', C.noWorkshop));
  const sheet = openSheet(C.title, body);
  for (const r of rows) {
    if (r.block === 'locked') continue;
    const c = card('shelter-option');
    const note = r.block === 'capped' ? C.capped : r.block === 'full' ? C.full : r.block === 'short' ? t.base.cost.short : r.left !== null ? C.left(r.left) : '';
    c.append(
      el('strong', '', r.name),
      costRow(r.cost),
      el('span', 'muted', note),
      uiButton({
        label: C.make,
        icon: 'hammer',
        disabled: r.block !== null,
        onPress: () => {
          sheet.close();
          if (dispatch({ type: 'Craft', recipeId: r.id, count: 1 })) toast(C.made(r.name));
        },
      }).el,
    );
    body.append(c);
  }
}

export function openArmory(base: BaseState): void {
  const body = el('div', 'shelter-sheet');
  if (base.armory.length === 0) body.append(el('p', 'muted', t.base.hub.noArmory));
  const counts = new Map<string, number>();
  for (const id of base.armory) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const [id, n] of counts) {
    const [name, desc] = t.soldier.items[id as keyof typeof t.soldier.items];
    const c = card('shelter-option');
    c.append(el('strong', '', n > 1 ? `${name} ×${n}` : name), el('p', 'shelter-slot__effect', desc));
    body.append(c);
  }
  openSheet(t.base.hub.armory, body);
}

export function openBarracks(base: BaseState): void {
  const H = t.base.hub;
  const body = el('div', 'shelter-sheet');
  const cands = draftCandidates(base);
  if (cands.length === 0) body.append(el('p', 'muted', H.barracksNone));
  else body.append(el('p', '', H.barracksPreview(cands.length)));
  for (const s of cands) {
    const c = card('shelter-option');
    c.append(el('strong', '', `${s.callsign} · ${t.roles[s.role].name}`), el('span', 'muted', s.name), chip(t.base.provision.capacity(soldierCapacity(s)), 'weight'));
    body.append(c);
  }
  openSheet(H.barracks, body);
}

export function openRecords(base: BaseState): void {
  const H = t.base.hub;
  const body = el('div', 'shelter-sheet');
  const s = base.stats;
  body.append(el('p', '', s.runsStarted > 0 ? H.recordsLine(s.runsStarted, s.runsWon, s.runsRetreated, s.runsLost) : H.noRecords));
  const list = el('ol', 'menu-history');
  for (const h of runHistory(loadArchive()).slice(0, 10)) {
    const li = el('li');
    li.append(el('strong', '', h.line), el('span', 'muted num', h.date));
    list.append(li);
  }
  body.append(list);
  openSheet(H.records, body);
}
