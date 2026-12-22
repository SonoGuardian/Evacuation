import { ART_KIND_IDS, type ArtKind, artKind } from '../../data/art/kinds';
import { type ArtPackMapping, findSprite } from '../../data/art/types';

/** Per kind: how many variant/state combinations have a sprite vs procedural fallback (TASK 9a). */
export interface CoverageRow {
  kind: ArtKind;
  combos: number;
  sprites: number;
  source: 'sprite' | 'partial' | 'procedural';
}

export function artCoverage(pack: ArtPackMapping | null): CoverageRow[] {
  return ART_KIND_IDS.map((kind) => {
    const def = artKind(kind);
    const states = def.states.length ? def.states : [''];
    let combos = 0;
    let sprites = 0;
    for (let v = 0; v < Math.max(1, def.variants); v++) {
      for (const st of states) {
        combos++;
        if (findSprite(pack, kind, v, st)) sprites++;
      }
    }
    const source = sprites === 0 ? 'procedural' : sprites === combos ? 'sprite' : 'partial';
    return { kind, combos, sprites, source };
  });
}

/** Dev console table (logged once in dev builds). */
export function logCoverage(pack: ArtPackMapping | null): void {
  const rows = artCoverage(pack);
  const counts = { sprite: 0, partial: 0, procedural: 0 };
  for (const r of rows) counts[r.source]++;
  console.info(`[art] pack: ${pack?.id ?? 'none'}; kinds sprite ${counts.sprite}, partial ${counts.partial}, procedural ${counts.procedural}`);
  console.table(rows.map((r) => ({ kind: r.kind, source: r.source, sprites: `${r.sprites}/${r.combos}` })));
}
