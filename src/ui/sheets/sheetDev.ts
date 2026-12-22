import { ATTRIBUTE_IDS, type AttributeId } from '../../data/attributes';
import { DEV_TOOLS } from '../../data/dev';
import { GEAR_IDS, type GearId } from '../../data/items';
import { t } from '../../i18n/en';
import type { RunAction, SoldierState } from '../../sim/run/types';
import { uiButton } from '../components/button';
import { sectionTitle } from '../components/card';
import { el } from '../dom';
import { loadUiSettings } from '../settings';

const XP_STEP = 10;

/** Dev tools on the sheet (TASK 11h): Add XP, Promote, Give item, Set attribute. Run mode only. */
export function devSection(s: SoldierState, act: (a: RunAction) => void): HTMLElement | null {
  if (!DEV_TOOLS.enabled || !loadUiSettings().devTools) return null;
  const D = t.soldier.sheet.dev;
  const root = el('div', 'sheet-dev');
  const row1 = el('div', 'sheet-segment');
  row1.append(
    uiButton({ label: D.addXp(XP_STEP), onPress: () => act({ type: 'DevAddXp', soldierId: s.id, amount: XP_STEP }) }).el,
    uiButton({ label: D.promote, onPress: () => act({ type: 'DevPromote', soldierId: s.id }) }).el,
  );
  const item = el('select', 'sheet-dev__select');
  item.setAttribute('aria-label', D.giveItem);
  for (const id of GEAR_IDS) item.append(new Option(t.soldier.items[id][0], id));
  const give = uiButton({ label: D.giveItem, onPress: () => act({ type: 'DevGiveItem', itemId: item.value as GearId }) });
  const row2 = el('div', 'sheet-segment');
  row2.append(item, give.el);
  const attr = el('select', 'sheet-dev__select');
  attr.setAttribute('aria-label', D.setAttribute);
  for (const id of ATTRIBUTE_IDS) attr.append(new Option(t.soldier.attributes[id][0], id));
  const value = el('select', 'sheet-dev__select');
  value.setAttribute('aria-label', D.setAttribute);
  for (let v = 1; v <= 10; v++) value.append(new Option(String(v), String(v)));
  value.value = String(s.attributes.aim);
  attr.addEventListener('change', () => (value.value = String(s.attributes[attr.value as AttributeId])));
  const set = uiButton({ label: D.apply, onPress: () => act({ type: 'DevSetAttribute', soldierId: s.id, attribute: attr.value as AttributeId, value: Number(value.value) }) });
  const row3 = el('div', 'sheet-segment');
  row3.append(attr, value, set.el);
  root.append(sectionTitle(D.title), row1, row2, row3);
  return root;
}
