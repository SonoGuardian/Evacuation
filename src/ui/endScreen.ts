import { SIM_CONFIG } from '../data/sim';
import { t } from '../i18n/en';
import { isAlive } from '../sim/unit';
import type { World } from '../sim/world';
import { button, el } from './dom';

export interface EndScreenActions {
  restart: () => void;
  menu: () => void;
}

/** Mission result: cleared or squad lost, with a few numbers and the way out. */
export function createEndScreen(world: World, actions: EndScreenActions): HTMLElement {
  const cleared = world.outcome === 'cleared';
  const root = el('div', `end-screen ${cleared ? 'cleared' : 'failed'}`);
  const box = el('div', 'end-box');
  box.append(
    el('h2', '', cleared ? t.end.cleared : t.end.failed),
    el('p', 'end-text', cleared ? t.end.clearedText : t.end.failedText),
  );
  const s = world.stats;
  const lost = world.units.filter((u) => !isAlive(u)).length;
  const rows: [string, string][] = [
    [t.end.time, formatTime(world.tick / SIM_CONFIG.ticksPerSecond)],
    [t.end.kills, String(s.kills)],
    [t.end.shots, String(s.shotsFired)],
    [t.end.accuracy, s.shotsFired > 0 ? `${Math.round((100 * s.hits) / s.shotsFired)}%` : '-'],
    [t.end.casualties, `${lost} / ${world.units.length}`],
    [t.end.seed, String(world.seed)],
  ];
  const table = el('dl', 'end-stats');
  for (const [k, v] of rows) table.append(el('dt', '', k), el('dd', '', v));
  box.append(
    table,
    button('end-btn primary', t.end.restart, actions.restart),
    button('end-btn', t.end.menu, actions.menu),
  );
  root.append(box);
  return root;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}
