import { baselineAttributes } from '../../data/attributes';
import { t } from '../../i18n/en';
import { emptyRecord } from '../../sim/run/record';
import { defaultEquipment, rollBackground } from '../../sim/run/soldierGen';
import type { RunState, SoldierState } from '../../sim/run/types';
import type { SimController } from '../../sim/controller';
import { type Unit, isAlive } from '../../sim/unit';
import { soldierOf } from '../../sim/world';
import type { SheetEntry } from '../viewmodels/sheetVM';
import type { QuickActions } from './sheetTabs';
import { openSoldierSheet } from './soldierSheet';

/** A single-mission soldier (no run): default attributes, rank 0, default gear, empty record. */
export function soldierFromUnit(seed: number, u: Unit, callsign: string, name: string): SoldierState {
  return {
    id: u.id,
    name,
    callsign,
    role: u.roleId,
    hp: u.hp,
    maxHp: u.maxHp,
    ammo: { loaded: u.ammo, spare: u.spareMags },
    kills: u.kills,
    missions: 0,
    look: u.look,
    attributes: baselineAttributes(),
    rank: 0,
    xp: 0,
    traits: [],
    equipment: defaultEquipment(u.roleId),
    record: emptyRecord(),
    background: rollBackground(String(seed), u.id, u.roleId),
  };
}

/** Sheet entries for the squad of a running mission: run soldiers where known, live HP and ammo. */
export function missionEntries(controller: SimController, run: RunState | undefined): SheetEntry[] {
  const w = controller.world;
  const carriers = new Set(w.objective.items.map((i) => i.carriedBy));
  return w.units.map((u) => {
    const def = soldierOf(w, u);
    const soldier = run?.roster.find((s) => s.id === u.id) ?? soldierFromUnit(w.seed, u, def?.callsign ?? '', def ? `${def.firstName} ${def.lastName}` : '');
    return {
      soldier,
      live: { hp: u.hp, maxHp: u.maxHp, loaded: u.ammo, spare: u.spareMags, carrying: carriers.has(u.id), alive: isAlive(u), fireMode: u.fireMode },
    };
  });
}

/** Read-only sheet during a mission; it does not pause by itself but offers a Pause button. */
export function openMissionSheet(controller: SimController, run: RunState | undefined, unitId: number, quick?: QuickActions): void {
  openSoldierSheet({
    mode: 'mission',
    startId: unitId,
    data: () => ({ entries: missionEntries(controller, run), armory: run?.pack.items ?? [], reserve: run?.pack.resources ?? null, equipBlocked: t.soldier.sheet.locks.phase }),
    quick,
    onPause: () => {
      if (!controller.paused) controller.togglePause();
    },
  });
}
