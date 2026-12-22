import { t } from '../../i18n/en';
import type { TimelineKind } from '../../sim/report';
import type { IconName } from '../theme/icons';
import { formatTime } from '../format/time';
import type { MissionEndInput } from './missionInput';

export type MarkerTone = 'danger' | 'info' | 'objective';

export interface TimelineMarker {
  t: number;
  kind: TimelineKind;
  label: string;
  /** "1:23 Soldier down" */
  text: string;
  icon: IconName;
  tone: MarkerTone;
}

export interface TimelineVM {
  duration: number;
  zombies: [number, number][];
  zombiesMax: number;
  shots: [number, number][];
  shotsMax: number;
  markers: TimelineMarker[];
  /** First casualty / ammo out, highlighted on failed missions. */
  firstCasualty: number | null;
  ammoOut: number | null;
}

const MARKERS: Partial<Record<TimelineKind, { icon: IconName; tone: MarkerTone }>> = {
  Contact: { icon: 'zombie', tone: 'info' },
  FirstShot: { icon: 'target', tone: 'info' },
  NoiseBurst: { icon: 'noise', tone: 'info' },
  Casualty: { icon: 'kia', tone: 'danger' },
  OutOfAmmo: { icon: 'ammo', tone: 'danger' },
  ItemPickedUp: { icon: 'case', tone: 'objective' },
  ObjectiveReady: { icon: 'flag', tone: 'objective' },
  WaveSpawned: { icon: 'warning', tone: 'danger' },
  Extraction: { icon: 'flag', tone: 'objective' },
  AreaClear: { icon: 'check', tone: 'objective' },
  SquadLost: { icon: 'kia', tone: 'danger' },
  Loot: { icon: 'search', tone: 'info' },
  BuildingEntered: { icon: 'building', tone: 'info' },
  Reinforcements: { icon: 'warning', tone: 'danger' },
};

/** Chart data for the mission timeline (pure). Reloads are left out: too frequent to read. */
export function buildTimeline(input: MissionEndInput): TimelineVM {
  const r = input.report;
  const duration = Math.max(1, input.durationSeconds, r.history.at(-1)?.t ?? 0);
  const zombies: [number, number][] = [[0, input.zombiesTotal], ...r.history.map((h): [number, number] => [h.t, h.zombiesAlive])];
  const shots = r.history.filter((h) => h.shots > 0).map((h): [number, number] => [h.t, h.shots]);
  const markers: TimelineMarker[] = [];
  for (const e of r.timeline) {
    const style = MARKERS[e.kind];
    if (!style) continue;
    const label = t.report.timeline.marker[e.kind](e.value ?? 1);
    markers.push({ t: e.t, kind: e.kind, label, text: t.report.timeline.at(formatTime(e.t), label), ...style });
  }
  const casualty = r.timeline.find((e) => e.kind === 'Casualty');
  const outOfAmmo = r.history.find((h) => h.squadAmmo <= 0 && h.squadHp > 0);
  return {
    duration,
    zombies,
    zombiesMax: Math.max(1, ...zombies.map((z) => z[1])),
    shots,
    shotsMax: Math.max(1, ...shots.map((s) => s[1])),
    markers,
    firstCasualty: casualty ? casualty.t : null,
    ammoOut: outOfAmmo ? outOfAmmo.t : null,
  };
}
