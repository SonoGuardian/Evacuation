import { getRole } from '../../data/roles';
import { type WeaponId, WEAPONS } from '../../data/weapons';
import { t } from '../../i18n/en';
import { roleColor } from '../../render/palette';
import type { RunState, SoldierState } from '../../sim/run/types';
import { cssColor, el } from '../dom';

/** Always-visible squad summary for run screens: soldiers, reserve, and the fallen. */
export function squadPanel(run: RunState, extra?: (s: SoldierState) => HTMLElement | null): HTMLElement {
  const panel = el('section', 'run-squad');
  panel.append(el('h3', '', t.run.squad.title));
  for (const s of run.roster) panel.append(soldierRow(s, extra?.(s) ?? null));
  const reserve = el('div', 'run-reserve');
  reserve.append(el('strong', '', t.run.squad.reserve));
  const used = new Set(run.roster.map((s) => getRole(s.role).weaponId));
  for (const w of Object.keys(WEAPONS) as WeaponId[]) {
    if (used.has(w) || run.reserve.mags[w] > 0) reserve.append(el('span', 'chip', t.run.squad.mags(t.weapons[w], run.reserve.mags[w])));
  }
  reserve.append(el('span', 'chip', t.run.squad.medkits(run.reserve.medkits)));
  panel.append(reserve);
  if (run.fallen.length > 0) {
    const fallen = el('div', 'run-fallen');
    fallen.append(el('strong', '', t.run.squad.fallen));
    for (const f of run.fallen) {
      fallen.append(el('span', 'fallen-name', `${f.soldier.callsign} ${t.run.squad.fallenAt(nodeLabel(run, f.nodeId))}`));
    }
    panel.append(fallen);
  }
  return panel;
}

function soldierRow(s: SoldierState, extra: HTMLElement | null): HTMLElement {
  const row = el('div', 'run-soldier');
  row.style.setProperty('--role', cssColor(roleColor(s.role)));
  const badge = el('span', 'squad-badge', t.roles[s.role].letter);
  const info = el('div', 'run-soldier-info');
  const head = el('div', 'run-soldier-head');
  head.append(el('strong', '', s.callsign), el('span', 'muted', t.weapons[getRole(s.role).weaponId]));
  const hp = el('div', 'run-hp');
  const fill = el('span', 'run-hp-fill');
  fill.style.width = `${Math.round((100 * s.hp) / s.maxHp)}%`;
  hp.append(fill, el('span', 'run-hp-text', `${s.hp}/${s.maxHp}`));
  const stats = el('div', 'run-soldier-stats');
  stats.append(el('span', '', t.run.squad.ammo(s.ammo.loaded, s.ammo.spare)), el('span', 'muted', t.run.squad.kills(s.kills)));
  info.append(head, hp, stats);
  row.append(badge, info);
  if (extra) row.append(extra);
  return row;
}

/** "Layer 2 Mission" style label for a node id. */
export function nodeLabel(run: RunState, nodeId: string): string {
  for (let i = 0; i < run.map.length; i++) {
    const node = run.map[i].find((n) => n.id === nodeId);
    if (node) return `${t.run.map.layer(i + 1)} ${t.run.nodeKinds[node.kind]}`;
  }
  return nodeId;
}
