import type { ItemId, ItemSlot } from '../../data/items';
import { getItem } from '../../data/items';
import { t } from '../../i18n/en';
import { type ExpeditionPlan, planEquip } from '../../sim/base/provision';
import type { BaseState } from '../../sim/base/types';
import { slotOpen } from '../../sim/run/equip';
import { uiButton } from '../components/button';
import { card, sectionTitle } from '../components/card';
import { openSheet } from '../components/sheet';
import { el } from '../dom';
import type { LoadLevel } from '../../data/load';

/** Gear picker for one soldier on the loadout step (13e): armory items that fit their open slots. */
export function openPlanGear(base: BaseState, plan: ExpeditionPlan, index: number, onChange: (p: ExpeditionPlan) => void): void {
  const s = plan.soldiers[index];
  const body = el('div', 'shelter-sheet');
  const sheet = openSheet(`${t.base.provision.gear}: ${s.callsign}`, body);
  const slots: { slot: ItemSlot; index: number }[] = [{ slot: 'armor', index: 0 }, ...s.equipment.utility.map((_, i) => ({ slot: 'utility' as const, index: i }))];
  const unique = [...new Set(base.armory)];
  let any = false;
  for (const { slot, index: si } of slots) {
    if (!slotOpen(s, slot, si)) continue;
    const current = slot === 'armor' ? s.equipment.armor : (s.equipment.utility[si] ?? null);
    const c = card('shelter-option');
    c.append(sectionTitle(slot === 'armor' ? t.soldier.sheet.slots.armor : t.soldier.sheet.slots.utility(si + 1)));
    if (current) {
      c.append(
        el('strong', '', t.soldier.items[current][0]),
        uiButton({
          label: t.soldier.sheet.unequip,
          onPress: () => apply(planEquip(base, plan, index, slot, si, null)),
        }).el,
      );
    }
    for (const id of unique.filter((i) => getItem(i).slot === slot && i !== current)) {
      const next = planEquip(base, plan, index, slot, si, id as ItemId);
      if (!next) continue;
      any = true;
      c.append(uiButton({ label: t.soldier.items[id][0], description: t.soldier.items[id][1], onPress: () => apply(next) }).el);
    }
    body.append(c);
  }
  if (!any && !plan.soldiers[index].equipment.armor && plan.soldiers[index].equipment.utility.every((u) => !u)) body.append(el('p', 'muted', t.base.provision.noGear));
  function apply(p: ExpeditionPlan | null): void {
    if (!p) return;
    sheet.close();
    onChange(p);
  }
}

/** Load bar: kg of capacity with the level written out (never colour alone). */
export function loadBar(kg: number, cap: number, level: LoadLevel, label: string): HTMLElement {
  const wrap = el('div', `shelter-load shelter-load--${level}`);
  wrap.setAttribute('role', 'meter');
  wrap.setAttribute('aria-valuemin', '0');
  wrap.setAttribute('aria-valuemax', String(cap));
  wrap.setAttribute('aria-valuenow', String(kg));
  wrap.setAttribute('aria-label', `${label}: ${kg} / ${cap} kg`);
  const track = el('div', 'shelter-load__track');
  const fill = el('div', 'shelter-load__fill');
  fill.style.width = `${Math.min(100, cap > 0 ? (kg / cap) * 100 : 0)}%`;
  track.append(fill);
  wrap.append(track, el('span', 'num', `${kg} / ${cap} kg`), el('span', 'shelter-load__level', label));
  return wrap;
}
