import { t } from '../i18n/en';
import { livingInZone } from '../sim/objective';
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
      if (o.item && o.item.carriedBy !== null) return `${t.objective.retrieve(1)} · ${extract}`;
      if (o.searchTimer > 0) return t.objective.searching(Math.round((100 * o.searchTimer) / o.searchSeconds));
      return t.objective.retrieve(0);
    }
  }
}
