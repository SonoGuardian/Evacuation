import { t } from '../i18n/en';
import type { IconName } from './theme/icons';
import { carriedCount, livingInZone, searchProgress } from '../sim/objective';
import { isAlive } from '../sim/unit';
import type { World } from '../sim/world';

/** The HUD objective line, e.g. "Retrieve the case 1/1 · Extract 2/4 in zone". */
export function objectiveText(world: World): string {
  const o = world.objective;
  const alive = world.units.filter(isAlive).length;
  const inZone = livingInZone(world);
  const extract = inZone > 0 ? t.objective.extract(inZone, alive) : t.objective.reach;
  switch (o.type) {
    case 'hold': {
      const left = Math.max(0, Math.ceil(o.holdSeconds - o.holdTimer));
      const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      const line = t.objective.transport(clock);
      return inZone === 0 ? `${line} · ${t.objective.returnToZone}` : line;
    }
    case 'clear':
      return `${t.objective.clear} · ${t.hud.hostiles(world.zombies.filter(isAlive).length)}`;
    case 'reach':
      return extract;
    case 'retrieve': {
      if (carriedCount(o) >= o.need) return `${t.objective.retrieve(1)} · ${extract}`;
      const p = searchProgress(o);
      if (p > 0) return t.objective.searching(Math.round(100 * p));
      return t.objective.retrieve(0);
    }
    case 'collect': {
      const line = t.objective.collect(carriedCount(o), o.need, o.items.length);
      if (carriedCount(o) >= o.need) return `${line} · ${extract}`;
      const p = searchProgress(o);
      return p > 0 ? `${line} · ${t.objective.searchingSite(Math.round(100 * p))}` : line;
    }
  }
}

export interface ObjectiveTracker {
  icon: IconName;
  text: string;
  /** 0..1 for the current step (search, extraction countdown, hold timer, kills), or null. */
  progress: number | null;
}

/** Top-bar tracker: icon, the objective line and the progress of the step in hand. */
export function objectiveTracker(world: World): ObjectiveTracker {
  const o = world.objective;
  const text = objectiveText(world);
  const share = (a: number, b: number) => (b > 0 ? Math.min(1, Math.max(0, a / b)) : null);
  switch (o.type) {
    case 'hold':
      return { icon: 'clock', text, progress: share(o.holdTimer, o.holdSeconds) };
    case 'clear': {
      const total = world.zombies.length;
      return { icon: 'target', text, progress: share(world.zombies.filter((z) => !isAlive(z)).length, total) };
    }
    case 'reach':
      return { icon: 'flag', text, progress: o.holdTimer > 0 ? share(o.holdTimer, o.holdSeconds) : null };
    case 'retrieve':
    case 'collect': {
      if (carriedCount(o) < o.need) return { icon: 'case', text, progress: searchProgress(o) > 0 ? searchProgress(o) : share(carriedCount(o), o.need) || null };
      return { icon: 'flag', text, progress: o.holdTimer > 0 ? share(o.holdTimer, o.holdSeconds) : null };
    }
  }
}
