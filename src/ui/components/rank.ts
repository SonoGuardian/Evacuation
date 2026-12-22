import { MAX_RANK, rankDef } from '../../data/ranks';
import { t } from '../../i18n/en';
import { xpProgress } from '../../sim/run/xp';
import type { SoldierState } from '../../sim/run/types';

/** Rank chevrons (TASK 11d): one per rank, empty slots up to max rank are faint. */
export function rankChevrons(rank: number): HTMLElement {
  const wrap = document.createElement('span');
  wrap.className = 'rank-chevrons';
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', t.soldier.ranks[rank] ?? String(rank));
  wrap.title = t.soldier.ranks[rank] ?? '';
  for (let i = 1; i <= MAX_RANK; i++) {
    const c = document.createElement('span');
    c.className = `rank-chev${i <= rank ? ' rank-chev--on' : ''}`;
    wrap.append(c);
  }
  return wrap;
}

/** Thin XP bar to the next rank (full at max rank). */
export function xpBar(s: Pick<SoldierState, 'rank' | 'xp'>): HTMLElement {
  const need = rankDef(s.rank).xpToNext;
  const bar = document.createElement('div');
  bar.className = 'xp-bar';
  bar.setAttribute('role', 'meter');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', String(need ?? 1));
  bar.setAttribute('aria-valuenow', String(need === null ? 1 : s.xp));
  bar.title = need === null ? t.soldier.xp.maxRank : t.soldier.xp.progress(Math.floor(s.xp), need);
  bar.setAttribute('aria-label', bar.title);
  const fill = document.createElement('div');
  fill.className = 'xp-bar__fill';
  fill.style.width = `${xpProgress(s) * 100}%`;
  bar.append(fill);
  return bar;
}
