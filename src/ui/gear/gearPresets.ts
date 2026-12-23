import type { NamedPreset, PresetId } from '../../sim/base/types';
import { PRESET_IDS } from '../../sim/base/presets';
import { t } from '../../i18n/en';
import { uiButton } from '../components/button';
import { toast } from '../components/toast';
import { el } from '../dom';
import type { InvModel } from '../inventory/model';

/** What the Gear screen needs to show presets (Prepare only: they live in the base). */
export interface PresetHooks {
  list(): readonly NamedPreset[];
  save(id: PresetId, m: InvModel): void;
  rename(id: PresetId, name: string): void;
  /** The model with the preset applied, and a text of what stock was missing (null when complete). */
  apply(id: PresetId, m: InvModel): { model: InvModel; missing: string | null };
}

/** Presets A B C (TASK 15e): save, apply (partial when stock is short), rename. */
export function presetsPanel(h: PresetHooks, m: InvModel, replace: (m: InvModel) => void): HTMLElement {
  const box = el('details', 'gear__presets');
  box.append(el('summary', '', t.inv.gear.presets));
  const G = t.inv.gear;
  const rows = el('div', 'gear__preset-rows');
  const draw = () => {
    const list = h.list();
    rows.replaceChildren();
    for (const id of PRESET_IDS) {
      const p = list.find((x) => x.id === id);
      const row = el('div', 'gear__preset');
      row.append(el('span', 'gear__preset-name', p ? G.preset(id, p.name) : `${G.preset(id, '')} (${G.presetEmpty})`));
      row.append(uiButton({ label: G.save(id), variant: 'secondary', onPress: () => { h.save(id, m); toast(G.saved(id)); draw(); } }).el);
      const apply = uiButton({
        label: G.apply(id),
        variant: 'secondary',
        disabled: !p,
        onPress: () => {
          const r = h.apply(id, m);
          replace(r.model);
          toast(r.missing ? G.missing(r.missing) : G.applied(id), r.missing ? 4000 : 2400);
        },
      });
      row.append(apply.el);
      if (p) {
        row.append(uiButton({
          label: G.rename,
          icon: 'pencil',
          variant: 'secondary',
          onPress: () => {
            const input = el('input', 'gear__preset-input');
            input.value = p.name;
            input.maxLength = 16;
            input.setAttribute('aria-label', G.renamePrompt);
            const ok = () => {
              h.rename(id, input.value);
              draw();
            };
            input.addEventListener('keydown', (e) => e.key === 'Enter' && ok());
            row.replaceChildren(input, uiButton({ label: t.inv.gear.done, variant: 'primary', onPress: ok }).el);
            input.focus();
          },
        }).el);
      }
      rows.append(row);
    }
  };
  draw();
  box.append(rows);
  return box;
}
