import { applyBaseAction } from '../../sim/base/actions';
import { createBase } from '../../sim/base/base';
import { autoFill, squadOptions, startExpedition } from '../../sim/base/provision';
import { settleRun } from '../../sim/base/settle';
import type { BaseState } from '../../sim/base/types';
import { applyRunAction } from '../../sim/run/reducer';
import type { RunState } from '../../sim/run/types';

/** Shelter fixtures for the dev preview (`?screen=shelter|provision|debrief&fixture=...`). */
export function shelterFixture(name: string | null): BaseState {
  const start = createBase('preview-shelter');
  if (name !== 'built') return start;
  let b: BaseState = { ...start, stock: { ...start.stock, scrap: 40, parts: 20, rations: 14, intel: 4 }, expansionPoints: 2, armory: ['suppressor', 'vest-light', 'boots-quiet'] };
  for (const [moduleId, slot] of [['workshop', 1], ['barracks', 2], ['pantry', 3]] as const) b = applyBaseAction(b, { type: 'Build', moduleId, slot });
  b = applyBaseAction(b, { type: 'Upgrade', moduleId: 'workshop' });
  b = applyBaseAction(b, { type: 'Upgrade', moduleId: 'storage' });
  return { ...b, stock: { ...b.stock, scrap: 27, parts: 9, rations: 12 } };
}

/** A settled shelter run for the debrief: `won` (final cleared) or `lost` / `retreated`. */
export function debriefFixture(name: string | null): RunState {
  const start = shelterFixture('start');
  const started = startExpedition(start, autoFill(start, squadOptions(start, 'preview-run')), 'preview-run')!;
  const base = started.base;
  let run = started.run;
  run = { ...run, banked: { scrap: 14, parts: 5, rations: 3, intel: 2 }, log: [...run.log, { type: 'banking', nodeId: 'L1-0', banked: { scrap: 14 }, overflow: {} }] };
  if (name === 'retreated') run = applyRunAction(run, { type: 'Retreat' });
  else if (name === 'lost') run = { ...run, phase: 'lost' };
  else run = { ...run, phase: 'won', pack: { ...run.pack, items: ['scope'] } };
  return settleRun(base, run)!.run;
}
