import { FIRE_MODE_CYCLE, type FireMode } from '../../data/fireModes';
import { FORMATION_LIST, type FormationId } from '../../data/formations';
import type { Gait } from '../../data/noise';
import { SQUAD_COLORS } from '../../data/squadColors';
import { t } from '../../i18n/en';
import { squadIdentity } from '../../sim/run/squadIdentity';
import type { RunAction, RunState } from '../../sim/run/types';
import { attachTooltip } from '../components/tooltip';
import { openSheet } from '../components/sheet';
import { uiButton } from '../components/button';
import { cssColor, el } from '../dom';
import { openRunRename } from '../run/runSheet';
import { FORMATION_ICONS } from '../theme/formationIcons';
import { iconSvg } from '../theme/icons';

/** A row of toggle buttons (radio-like, >= 44 px, the current one is pressed and says so in text). */
function choiceRow<T extends string>(label: string, items: readonly { id: T; text: string; html?: string; tip?: string }[], current: T | null, pick: (id: T) => void): HTMLElement {
  const wrap = el('div', 'brief-choice');
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', label);
  wrap.append(el('span', 'brief-choice__label', label));
  const row = el('div', 'brief-choice__row');
  for (const it of items) {
    const b = el('button', `ui-btn brief-choice__btn${it.id === current ? ' is-on' : ''}`);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(it.id === current));
    if (it.html) {
      b.innerHTML = it.html;
      b.setAttribute('aria-label', it.text);
      if (it.tip) attachTooltip(b, it.tip);
    } else b.textContent = it.text;
    b.addEventListener('click', () => pick(it.id));
    row.append(b);
  }
  wrap.append(row);
  return wrap;
}

export function formationRow(current: FormationId, pick: (f: FormationId) => void): HTMLElement {
  return choiceRow(
    t.flow.briefing.formation,
    FORMATION_LIST.map((id) => ({ id, text: t.formation[id], html: iconSvg(FORMATION_ICONS[id]), tip: `${t.formation[id]}: ${t.formation.descriptions[id]}` })),
    current,
    pick,
  );
}

export function fireModeRow(current: FireMode | null, pick: (m: FireMode) => void): HTMLElement {
  const F = t.fireMode;
  return choiceRow(t.flow.briefing.fireMode, FIRE_MODE_CYCLE.map((id) => ({ id, text: `${F.glyph[id]} ${F[id]}` })), current, pick);
}

export function gaitRow(current: Gait, pick: (g: Gait) => void): HTMLElement {
  return choiceRow(t.flow.briefing.gait, (['walk', 'sneak'] as const).map((id) => ({ id, text: t.gait[id] })), current, pick);
}

/**
 * Identity sheet (TASK 15b, [T12]): callsigns (renames go into the draft) and the squad colour
 * (cosmetic, applied at once like in Settings -> Squad).
 */
export function openIdentity(preview: RunState, draftSend: (a: RunAction) => void, send: (a: RunAction) => void): void {
  const body = el('div', 'squad-setup');
  const list = el('ul', 'squad-setup-list');
  for (const s of preview.roster) {
    const li = el('li', 'squad-setup-soldier');
    li.append(el('strong', '', s.callsign), el('span', 'muted', t.roles[s.role].name));
    li.append(uiButton({ label: t.squad.rename.button(s.callsign), icon: 'pencil', onPress: () => openRunRename(preview, s.id, (a) => (sheet.close(), draftSend(a))) }).el);
    list.append(li);
  }
  const current = squadIdentity(preview).colorId;
  const swatches = el('div', 'squad-swatches');
  swatches.setAttribute('role', 'radiogroup');
  swatches.setAttribute('aria-label', t.squad.setup.color);
  for (const c of SQUAD_COLORS) {
    const b = el('button', 'squad-swatch');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(c.id === current));
    const label = (t.squad.colors as Record<string, string>)[c.id] ?? c.id;
    b.setAttribute('aria-label', label);
    b.title = label;
    b.style.setProperty('--swatch', cssColor(c.color));
    b.addEventListener('click', () => {
      sheet.close();
      send({ type: 'SetSquadIdentity', colorId: c.id });
    });
    swatches.append(b);
  }
  body.append(el('h3', 'ui-section-title', t.squad.setup.color), swatches, el('h3', 'ui-section-title', t.flow.briefing.squad), list);
  const sheet = openSheet(t.flow.briefing.identity, body);
}
