import { MAX_RANK, rankDef } from '../../data/ranks';
import { refreshMaxHp } from './roster';
import type { RunAction, RunState, SoldierState } from './types';
import { gainXp } from './xp';

type DevAction = Extract<RunAction, { type: 'DevAddXp' | 'DevPromote' | 'DevGiveItem' | 'DevSetAttribute' }>;

/** Dev-menu run actions (TASK 11h). Logged like real XP so the run log shows them. */
export function applyDevAction(run: RunState, a: DevAction): RunState {
  if (run.phase === 'won' || run.phase === 'lost') return run;
  const edit = (id: number, f: (s: SoldierState) => SoldierState): RunState => {
    if (!run.roster.some((s) => s.id === id)) return run;
    return { ...run, roster: run.roster.map((s) => (s.id === id ? f(s) : s)) };
  };
  switch (a.type) {
    case 'DevAddXp':
      return edit(a.soldierId, (s) => gainXp(s, a.amount));
    case 'DevPromote':
      return edit(a.soldierId, (s) => (s.rank >= MAX_RANK ? s : gainXp({ ...s, xp: 0 }, rankDef(s.rank).xpToNext ?? 0)));
    case 'DevGiveItem':
      return { ...run, pack: { ...run.pack, items: [...run.pack.items, a.itemId] } };
    case 'DevSetAttribute':
      return edit(a.soldierId, (s) => refreshMaxHp({ ...s, attributes: { ...s.attributes, [a.attribute]: Math.max(1, Math.min(10, Math.round(a.value))) } }));
  }
}
