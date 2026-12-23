import { runLoadFraction } from '../../sim/base/provision';
import { loadLevel } from '../../sim/encumbrance';
import { t } from '../../i18n/en';
import { squadIdentity } from '../../sim/run/squadIdentity';
import { roleColor } from '../../render/palette';
import { weaponOf } from '../../sim/run/roster';
import type { RunState, SoldierState } from '../../sim/run/types';
import { bar } from '../components/bar';
import { chip } from '../components/card';
import { rankChevrons, xpBar } from '../components/rank';
import { cssColor, el } from '../dom';
import { icon } from '../theme/icons';
import { type SheetDispatch, canRename, openRunRename, openRunSheet } from './runSheet';
import { nodeName, shownResources, squadChanges } from '../viewmodels/runVM';

export type SoldierExtra = (s: SoldierState) => HTMLElement | null;

/** Full squad panel: soldiers (HP, ammo, kills), reserve, and the fallen. Changes since `prev` flash briefly. */
export function squadPanel(run: RunState, prev: RunState | null = null, extra?: SoldierExtra, dispatch?: SheetDispatch): HTMLElement {
  const changes = squadChanges(prev, run);
  const panel = el('section', 'run-squad');
  panel.setAttribute('aria-label', t.run.squad.title);
  panel.append(el('h3', 'ui-section-title', t.run.squad.title), el('span', 'run-squad-name', squadIdentity(run).name));
  for (const s of run.roster) {
    const rename = dispatch && canRename(run) ? () => openRunRename(run, s.id, dispatch) : null;
    panel.append(soldierRow(s, changes.soldiers[s.id] ?? [], extra?.(s) ?? null, () => openRunSheet(run, dispatch ?? null, s.id), rename));
  }
  const reserve = el('div', 'run-reserve');
  reserve.append(el('strong', '', t.run.squad.reserve));
  for (const r of shownResources(run)) reserve.append(chip(t.run.squad.resource(t.resources[r.id].short, run.pack.resources[r.id]), r.icon));
  for (const c of changes.reserve) reserve.append(el('span', 'run-change', c));
  if (run.provisioned) reserve.append(chip(t.base.run.loadLevel(t.base.load.levels[loadLevel(runLoadFraction(run))]), 'weight'));
  panel.append(reserve);
  if (run.fallen.length > 0) {
    const fallen = el('div', 'run-fallen');
    fallen.append(el('strong', '', t.run.squad.fallen));
    for (const f of run.fallen) {
      const line = el('button', 'fallen-name');
      line.type = 'button';
      line.append(icon('kia'), document.createTextNode(`${f.soldier.callsign}, ${nodeName(run, f.nodeId)}`));
      line.addEventListener('click', () => openRunSheet(run, null, f.soldier.id, true));
      fallen.append(line);
    }
    panel.append(fallen);
  }
  return panel;
}

function soldierRow(s: SoldierState, changes: readonly string[], extra: HTMLElement | null, open: () => void, rename: (() => void) | null): HTMLElement {
  const row = el('div', 'run-soldier');
  row.style.setProperty('--role', cssColor(roleColor(s.role)));
  const badge = el('span', 'squad-badge', t.roles[s.role].letter);
  badge.setAttribute('aria-hidden', 'true');
  const info = el('div', 'run-soldier-info');
  const head = el('div', 'run-soldier-head');
  const name = el('strong', '', s.callsign);
  head.append(name, rankChevrons(s.rank), el('span', 'muted', `${t.roles[s.role].name} · ${t.weapons[weaponOf(s)]}`));
  for (const c of changes) head.append(el('span', 'run-change', c));
  const stats = el('div', 'run-soldier-stats');
  stats.append(el('span', 'num', t.run.squad.ammo(s.ammo.loaded, s.ammo.spare)), el('span', 'muted num', t.run.squad.kills(s.kills)));
  info.append(head, bar('hp', s.hp, s.maxHp), xpBar(s), stats);
  const info2 = el('button', 'ui-btn ui-btn--icon run-soldier-info-btn');
  info2.type = 'button';
  info2.setAttribute('aria-label', t.soldier.sheet.openSheet(s.callsign));
  info2.append(icon('info'));
  info2.addEventListener('click', open);
  row.append(badge, info);
  if (rename) {
    const pen = el('button', 'ui-btn ui-btn--icon run-soldier-info-btn');
    pen.type = 'button';
    pen.setAttribute('aria-label', t.squad.rename.button(s.callsign));
    pen.append(icon('pencil'));
    pen.addEventListener('click', rename);
    row.append(pen);
  }
  row.append(info2);
  if (extra) row.append(extra);
  return row;
}
