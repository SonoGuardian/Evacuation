import { t } from '../../i18n/en';
import { bar } from '../components/bar';
import { chip, sectionTitle } from '../components/card';
import { statTile } from '../components/statTile';
import { table } from '../components/table';
import { icon } from '../theme/icons';
import type { MissionEndVM, SquadRowVM, TileVM } from '../viewmodels/missionReport';
import type { RewardsVM } from '../viewmodels/rewardsVM';

const R = t.report;
const TILE_ICONS = { time: 'clock', kills: 'zombie', shots: 'target', casualties: 'kia', explored: 'map', containers: 'search', loot: 'ammo' } as const;

export function verdict(vm: MissionEndVM): HTMLElement {
  const h = document.createElement('header');
  h.className = `me-verdict me-verdict--${vm.tone}`;
  const title = document.createElement('h2');
  title.append(icon(vm.tone === 'failed' ? 'kia' : 'flag'), document.createTextNode(vm.title));
  const p = document.createElement('p');
  p.textContent = vm.summary;
  h.append(title, p);
  return h;
}

export function tiles(list: readonly TileVM[]): HTMLElement {
  const g = document.createElement('div');
  g.className = 'me-tiles';
  for (const tile of list) g.append(statTile({ ...tile, icon: TILE_ICONS[tile.id] }));
  return g;
}

export function awards(vm: MissionEndVM): HTMLElement | null {
  if (vm.awards.length === 0) return null;
  const row = document.createElement('div');
  row.className = 'me-awards';
  for (const a of vm.awards) {
    const c = chip(a.text, 'check', 'success', a.reason);
    const reason = document.createElement('span');
    reason.className = 'me-award-reason';
    reason.textContent = a.reason;
    c.append(reason);
    row.append(c);
  }
  return row;
}

export function squad(rows: readonly SquadRowVM[], onOpen?: (id: number) => void): HTMLElement {
  const sec = document.createElement('section');
  sec.className = 'me-squad';
  sec.append(sectionTitle(R.squad.title));
  const name = (s: SquadRowVM) => {
    const d = document.createElement(onOpen ? 'button' : 'span');
    d.className = `me-soldier${s.alive ? '' : ' me-soldier--kia'}${onOpen ? ' sheet-link' : ''}`;
    if (d instanceof HTMLButtonElement) {
      d.type = 'button';
      d.setAttribute('aria-label', t.soldier.sheet.openSheet(s.callsign));
      d.addEventListener('click', () => onOpen?.(s.id));
    }
    if (!s.alive) d.append(icon('kia'));
    const b = document.createElement('b');
    b.textContent = s.callsign;
    const role = document.createElement('small');
    role.textContent = s.role;
    d.append(b, role);
    return d;
  };
  const hp = (s: SquadRowVM) => {
    const label = `${s.hpBefore} → ${s.hpAfter}${s.hpDelta ? ` (${s.hpDelta > 0 ? '+' : ''}${s.hpDelta})` : ''}`;
    return bar('hp', s.hpAfter, s.maxHp, label);
  };
  const xp = (s: SquadRowVM) => {
    const d = document.createElement('details');
    d.className = 'me-xp';
    const sum = document.createElement('summary');
    sum.textContent = s.xp?.total ?? t.soldier.xp.none;
    d.append(sum);
    for (const line of s.xp?.breakdown ?? []) {
      const p = document.createElement('div');
      p.textContent = line;
      d.append(p);
    }
    if (!s.xp) return t.soldier.xp.none;
    const wrap = document.createElement('div');
    wrap.append(d);
    if (s.xp.promotion) {
      const promo = document.createElement('div');
      promo.className = 'me-promotion';
      promo.title = s.xp.promotion;
      promo.setAttribute('aria-label', s.xp.promotion);
      promo.append(document.createTextNode(s.xp.promotionShort ?? s.xp.promotion));
      const small = document.createElement('small');
      small.textContent = s.xp.bonuses ?? '';
      promo.append(small);
      wrap.append(promo);
    }
    return wrap;
  };
  const withXp = rows.some((r) => r.xp);
  sec.append(
    table<SquadRowVM>(
      [
        { label: R.squad.soldier, cell: name },
        { label: R.squad.status, cell: (s) => s.status },
        { label: R.squad.hp, cell: hp },
        { label: R.squad.kills, cell: (s) => String(s.kills), numeric: true },
        { label: R.squad.accuracy, cell: (s) => s.accuracy, numeric: true },
        { label: R.squad.rounds, cell: (s) => String(s.rounds), numeric: true },
        { label: R.squad.damageTaken, cell: (s) => String(s.damageTaken), numeric: true },
        ...(withXp ? [{ label: t.soldier.xp.column, cell: xp }] : []),
      ],
      rows,
      'me-squad-table',
    ),
  );
  return sec;
}

export function insights(lines: readonly string[]): HTMLElement | null {
  if (lines.length === 0) return null;
  const sec = document.createElement('section');
  sec.className = 'me-insights';
  sec.append(sectionTitle(R.insightsTitle));
  const ul = document.createElement('ul');
  for (const line of lines) {
    const li = document.createElement('li');
    li.textContent = line;
    ul.append(li);
  }
  sec.append(ul);
  return sec;
}

/** Reserve before -> after; numbers count up unless reduced motion is on. */
export function rewards(vm: RewardsVM, reduceMotion: boolean): HTMLElement {
  const sec = document.createElement('section');
  sec.className = 'me-rewards';
  sec.append(sectionTitle(R.rewards.title));
  if (vm.reward) {
    const p = document.createElement('p');
    p.className = 'me-reward-line';
    p.append(chip(vm.reward, 'cache', 'accent'));
    sec.append(p);
  }
  for (const line of [...vm.bonuses, ...(vm.note ? [vm.note] : []), ...(vm.newSoldier ? [vm.newSoldier] : [])]) {
    const p = document.createElement('p');
    p.className = 'me-reward-note';
    p.textContent = line;
    sec.append(p);
  }
  const dl = document.createElement('dl');
  dl.className = 'me-reward-rows';
  for (const row of vm.rows) {
    const dt = document.createElement('dt');
    dt.textContent = row.label;
    const dd = document.createElement('dd');
    dd.className = 'num';
    const after = document.createElement('b');
    dd.append(document.createTextNode(`${row.before} → `), after);
    if (row.after !== row.before) dd.classList.add('is-changed');
    countUp(after, row.before, row.after, reduceMotion);
    dl.append(dt, dd);
  }
  sec.append(dl);
  return sec;
}

function countUp(node: HTMLElement, from: number, to: number, reduceMotion: boolean): void {
  if (reduceMotion || from === to) {
    node.textContent = String(to);
    return;
  }
  const start = performance.now();
  const ms = 700;
  const frame = (now: number) => {
    const k = Math.min(1, (now - start) / ms);
    node.textContent = String(Math.round(from + (to - from) * k));
    if (k < 1) requestAnimationFrame(frame);
  };
  node.textContent = String(from);
  requestAnimationFrame(frame);
}
