import { ART_KIND_IDS, type LegendSection, artKind } from '../../data/art/kinds';
import type { Swatch } from '../../data/art/types';
import { MARKERS } from '../../data/visuals';
import { t } from '../../i18n/en';


export interface LegendRow {
  id: string;
  swatches: Swatch[];
  name: string;
  rule: string;
}

export interface LegendGroup {
  section: LegendSection;
  title: string;
  rows: LegendRow[];
}

const ORDER: readonly LegendSection[] = ['objectives', 'enemies', 'containers', 'cover', 'terrain'];

/**
 * The map legend (TASK 9g), generated from the art registry (kinds with a legend section) and the
 * marker table, so new art or markers show up without touching the legend UI. States that must look
 * different (door open/closed, container searched, wrecked vehicle) get one swatch each.
 */
export function legendGroups(): LegendGroup[] {
  const strings = t.art.legend;
  const groups = new Map<LegendSection, LegendRow[]>(ORDER.map((s) => [s, []]));
  groups.get('objectives')!.push(...MARKERS.map((m) => ({ id: m.id, swatches: [{ marker: m.id }], name: strings.markers[m.id][0], rule: strings.markers[m.id][1] })));
  for (const kind of ART_KIND_IDS) {
    const def = artKind(kind);
    if (!def.legend) continue;
    const text = strings.kinds[kind];
    const states = def.states.length > 1 ? def.states : [def.states[0] ?? ''];
    groups.get(def.legend)!.push({ id: kind, swatches: states.map((state) => ({ kind, state })), name: text?.[0] ?? kind, rule: text?.[1] ?? '' });
  }
  return ORDER.map((section) => ({ section, title: strings.sections[section], rows: groups.get(section)! })).filter((g) => g.rows.length > 0);
}
