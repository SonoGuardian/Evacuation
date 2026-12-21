import { t } from '../../i18n/en';
import { missionsCleared } from '../../sim/run/reducer';
import type { RunState } from '../../sim/run/types';
import { button, el } from '../dom';
import { table } from './phaseScreens';
import { frame } from './runMapScreen';
import { copyText, loadRunLogs } from './runStore';
import { squadPanel } from './squadPanel';

/** Won or lost: seed, missions, roster/fallen, totals, Copy run log. */
export function runEndScreen(run: RunState, actions: { newRun: () => void; menu: () => void }): HTMLElement {
  const won = run.phase === 'won';
  const main = el('div', `run-main run-end ${won ? 'won' : 'lost'}`);
  main.append(el('h2', '', won ? t.run.end.won : t.run.end.lost), el('p', 'run-note', won ? t.run.end.wonText : t.run.end.lostText));
  const kills = [...run.roster, ...run.fallen.map((f) => f.soldier)].reduce((a, s) => a + s.kills, 0);
  main.append(
    table([
      [t.run.end.seed, run.seed],
      [t.run.end.missions, String(missionsCleared(run))],
      [t.run.end.survivors, run.roster.map((s) => s.callsign).join(', ') || '-'],
      [t.run.end.fallen, run.fallen.map((f) => f.soldier.callsign).join(', ') || '-'],
      [t.run.end.kills, String(kills)],
    ]),
  );
  const status = el('p', 'run-note');
  const copy = button('run-copy', t.run.end.copyLog, () => {
    const text = JSON.stringify({ run: run.log, recentRuns: loadRunLogs() }, null, 2);
    void copyText(text, main).then((ok) => {
      if (ok) status.textContent = t.run.end.copied;
    });
  });
  const actionsRow = el('div', 'run-actions');
  actionsRow.append(button('run-primary', t.run.end.newRun, actions.newRun), copy, button('', t.run.end.menu, actions.menu));
  main.append(actionsRow, status);
  return frame(main, squadPanel(run));
}
