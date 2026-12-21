import { WEAPONS, type WeaponId } from '../../data/weapons';
import { t } from '../../i18n/en';
import { roleColor } from '../../render/palette';
import { weaponOf } from '../../sim/run/roster';
import type { RunState, SoldierState } from '../../sim/run/types';
import { bar } from '../components/bar';
import { chip } from '../components/card';
import { cssColor, el } from '../dom';
import { icon } from '../theme/icons';
import { nodeName, squadChanges } from '../viewmodels/runVM';

export type SoldierExtra = (s: SoldierState) => HTMLElement | null;

/** Full squad panel: soldiers (HP, ammo, kills), reserve, and the fallen. Changes since `prev` flash briefly. */
export function squadPanel(run: RunState, prev: RunState | null = null, extra?: SoldierExtra): HTMLElement {
  const changes = squadChanges(prev, run);
  const panel = el('section', 'run-squad');
  panel.setAttribute('aria-label', t.run.squad.title);
  panel.append(el('h3', 'ui-section-title', t.run.squad.title));
  for (const s of run.roster) panel.append(soldierRow(s, changes.soldiers[s.id] ?? [], extra?.(s) ?? null));
  const reserve = el('div', 'run-reserve');
  reserve.append(el('strong', '', t.run.squad.reserve));
  const used = new Set(run.roster.map(weaponOf));
  for (const w of Object.keys(WEAPONS) as WeaponId[]) {
    if (used.has(w) || run.reserve.mags[w] > 0) reserve.append(chip(t.run.squad.mags(t.weapons[w], run.reserve.mags[w]), 'ammo'));
  }
  reserve.append(chip(t.run.squad.medkits(run.reserve.medkits), 'medkit'));
  for (const c of changes.reserve) reserve.append(el('span', 'run-change', c));
  panel.append(reserve);
  if (run.fallen.length > 0) {
    const fallen = el('div', 'run-fallen');
    fallen.append(el('strong', '', t.run.squad.fallen));
    for (const f of run.fallen) {
      const line = el('span', 'fallen-name');
      line.append(icon('kia'), document.createTextNode(`${f.soldier.callsign}, ${nodeName(run, f.nodeId)}`));
      fallen.append(line);
    }
    panel.append(fallen);
  }
  return panel;
}

function soldierRow(s: SoldierState, changes: readonly string[], extra: HTMLElement | null): HTMLElement {
  const row = el('div', 'run-soldier');
  row.style.setProperty('--role', cssColor(roleColor(s.role)));
  const badge = el('span', 'squad-badge', t.roles[s.role].letter);
  badge.setAttribute('aria-hidden', 'true');
  const info = el('div', 'run-soldier-info');
  const head = el('div', 'run-soldier-head');
  const name = el('strong', '', s.callsign);
  head.append(name, el('span', 'muted', `${t.roles[s.role].name} · ${t.weapons[weaponOf(s)]}`));
  for (const c of changes) head.append(el('span', 'run-change', c));
  const stats = el('div', 'run-soldier-stats');
  stats.append(el('span', 'num', t.run.squad.ammo(s.ammo.loaded, s.ammo.spare)), el('span', 'muted num', t.run.squad.kills(s.kills)));
  info.append(head, bar('hp', s.hp, s.maxHp), stats);
  row.append(badge, info);
  if (extra) row.append(extra);
  return row;
}
