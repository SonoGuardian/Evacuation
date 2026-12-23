import { t } from '../../i18n/en';
import { autoFill, fromLastLoadout, type ExpeditionPlan } from '../../sim/base/provision';
import { applyPreset, renamePreset, savePreset } from '../../sim/base/presets';
import type { BaseState } from '../../sim/base/types';
import { type InvModel } from '../inventory/model';
import { planModel, planOf } from '../inventory/planModel';
import { openGear } from './gearScreen';
import type { ItemId } from '../../data/items';
import { DEV_TOOLS } from '../../data/dev';
import { getResource } from '../../data/resources';

let pending: ItemId | null = null;

/** Storage "Equip…" (TASK 15d/15e): remember the item, Prepare opens the Gear screen with it picked. */
export function setPendingPick(item: ItemId | null): void {
  pending = item;
}

export function takePendingPick(): ItemId | null {
  const p = pending;
  pending = null;
  return p;
}

export interface PrepGearHost {
  base(): BaseState;
  /** Save a changed base (presets); preview hosts ignore it. */
  setBase(b: BaseState): void;
  plan(): ExpeditionPlan;
  setPlan(p: ExpeditionPlan): void;
}

function missingText(missing: { resources: Partial<Record<string, number>>; items: string[] }): string | null {
  const parts = [
    ...Object.entries(missing.resources).filter(([, n]) => (n ?? 0) > 0).map(([id, n]) => `${n} ${t.resources[id as keyof typeof t.resources]?.short ?? id}`),
    ...missing.items.map((id) => t.soldier.items[id as ItemId][0]),
  ];
  return parts.length ? parts.join(', ') : null;
}

/** Gear screen in Prepare expedition (TASK 15e): base storage is the source; presets live in the base. */
export function openPrepGear(host: PrepGearHost, index: number, pickItem?: ItemId): void {
  const model = (p: ExpeditionPlan): InvModel => planModel(host.base(), p);
  openGear({
    model: model(host.plan()),
    index,
    pickItem,
    changed: (m) => host.setPlan(planOf(m)),
    autoFill: (m) => model(autoFill(host.base(), planOf(m).soldiers)),
    sameAsLast: (m) => {
      const p = fromLastLoadout(host.base(), planOf(m).soldiers);
      return p ? model(p) : null;
    },
    dev: DEV_TOOLS.enabled
      ? DEV_TOOLS.loadFractions.map((f) => ({
          label: t.dev.setLoad(Math.round(f * 100)),
          run: (m: InvModel) => {
            const plan = planOf(m);
            const load = m.load();
            const w = getResource('medkit').weightKg;
            const others = load.kg - (plan.pack.medkit ?? 0) * w;
            const n = Math.max(0, Math.round((f * load.cap - others) / w));
            return model({ ...plan, pack: { ...plan.pack, medkit: n } });
          },
        }))
      : undefined,
    presets: {
      list: () => host.base().loadoutPresets,
      save: (id, m) => host.setBase(savePreset(host.base(), id, planOf(m))),
      rename: (id, name) => host.setBase(renamePreset(host.base(), id, name)),
      apply: (id, m) => {
        const p = host.base().loadoutPresets.find((x) => x.id === id);
        if (!p) return { model: m, missing: null };
        const r = applyPreset(host.base(), planOf(m), p.preset);
        return { model: model(r.plan), missing: missingText(r.missing) };
      },
    },
  });
}
