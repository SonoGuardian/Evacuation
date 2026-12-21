import type { FormationId } from '../../data/formations';
import type { IconName } from './icons';

/** Each formation is shown as its icon (names go to tooltips and screen readers). */
export const FORMATION_ICONS: Record<FormationId, IconName> = {
  free: 'formationFree',
  column: 'formationColumn',
  line: 'formationLine',
  wedge: 'formationWedge',
};
