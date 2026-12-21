import { SIM_CONFIG } from '../data/sim';
import { t } from '../i18n/en';
import { isAlive } from '../sim/unit';
import type { World } from '../sim/world';
import { button, el } from './dom';

export interface EndScreenActions {
  restart: () => void;
  menu: () => void;
  /** Run mode: the only way on (no restart, no quit). */
  continueRun?: () => void;
}

/** Mission result: cleared or squad lost, with a few numbers and the way out. */
export function createEndScreen(world: World, actions: EndScreenActions): HTMLElement {
  const outcome = world.outcome ?? 'failed';
  const won = outcome !== 'failed';
  const root = el('div', `end-screen ${won ? 'cleared' : 'failed'}`);
  const box = el('div', 'end-box');
  const title = { cleared: t.end.cleared, extracted: t.end.extracted, failed: t.end.failed }[outcome];
  const text = { cleared: t.end.clearedText, extracted: t.end.extractedText, failed: t.end.failedText }[outcome];
  box.append(el('h2', '', title), el('p', 'end-text', text));
  const s = world.stats;
  const lost = world.units.filter((u) => !isAlive(u)).length;
  const result = won ? t.end.objectiveResult[s.objective] : t.end.objectiveResult.failed;
  const rows: [string, string][] = [
    [t.end.objective, result],
    [t.end.time, formatTime(world.tick / SIM_CONFIG.ticksPerSecond)],
    [t.end.kills, String(s.kills)],
    [t.end.shots, String(s.shotsFired)],
    [t.end.accuracy, s.shotsFired > 0 ? `${Math.round((100 * s.hits) / s.shotsFired)}%` : '-'],
    [t.end.casualties, `${lost} / ${world.units.length}`],
    ...(outcome === 'extracted' ? ([[t.end.survivors, String(world.units.length - lost)]] as [string, string][]) : []),
    [t.end.seed, String(world.seed)],
  ];
  const table = el('dl', 'end-stats');
  for (const [k, v] of rows) table.append(el('dt', '', k), el('dd', '', v));
  box.append(table);
  if (actions.continueRun) box.append(button('end-btn primary', t.run.mission.continue, actions.continueRun));
  else box.append(button('end-btn primary', t.end.restart, actions.restart), button('end-btn', t.end.menu, actions.menu));
  root.append(box);
  return root;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}
