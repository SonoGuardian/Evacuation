import type { ContainerKind } from '../containers';
import type { ArtKind } from './kinds';

/**
 * Map props and containers -> art kinds (TASK 9d). Gameplay is unchanged: every prop is a Cover tile
 * (blocks movement, never blocks sight, gives cover). `height` only changes how it is drawn: `low`
 * pieces are lighter with a top highlight and a short shadow, `bulky` ones darker with a longer
 * shadow. Walls and closed doors are the only things that block sight.
 */
export type CoverHeight = 'low' | 'bulky';

export interface PropArt {
  /** Candidates; one is picked by tile hash. Furniture uses the building's list instead. */
  kinds: readonly ArtKind[];
  height: CoverHeight;
}

export const PROP_ART: Readonly<Record<'car' | 'barrier' | 'furniture' | 'pump' | 'tree' | 'rubble' | 'dumpster', PropArt>> = {
  car: { kinds: ['prop.sedan', 'prop.sedan', 'prop.van', 'prop.pickup'], height: 'bulky' },
  barrier: { kinds: ['prop.jersey', 'prop.sandbags', 'prop.jersey', 'prop.fence'], height: 'low' },
  furniture: { kinds: ['prop.table'], height: 'low' },
  pump: { kinds: ['prop.pump'], height: 'bulky' },
  tree: { kinds: ['prop.tree', 'prop.tree', 'prop.bush'], height: 'bulky' },
  rubble: { kinds: ['prop.rubble'], height: 'low' },
  dumpster: { kinds: ['prop.dumpster'], height: 'bulky' },
};

/** Cover height for each prop art kind (legend, inspect card, shadow length). */
export function propHeight(kind: ArtKind): CoverHeight {
  for (const p of Object.values(PROP_ART)) if (p.kinds.includes(kind)) return p.height;
  return kind === 'prop.shelf' || kind === 'prop.locker' || kind === 'prop.cell' || kind === 'prop.compact' ? 'bulky' : 'low';
}

/** Share of street cars drawn as wrecks (by tile hash). */
export const WRECK_SHARE = 0.3;

export const CONTAINER_ART: Readonly<Record<ContainerKind, ArtKind>> = {
  crate: 'container.crate',
  cabinet: 'container.cabinet',
  medcabinet: 'container.medcabinet',
  locker: 'container.locker',
  shelf: 'container.shelf',
  trunk: 'container.trunk',
  dumpster: 'container.dumpster',
  pile: 'container.pile',
  cache: 'container.cache',
};
