/**
 * Squad colours (TASK 12e): the player's accent for the selection ring, squad cards, minimap dots
 * and panels. All are light enough for 3:1 contrast against every ground colour and the fog
 * (checked by a test). Names are i18n (`t.squad.colors`).
 */
export interface SquadColor {
  id: string;
  color: number;
}

export const SQUAD_COLORS: readonly SquadColor[] = [
  { id: 'steel', color: 0xa8cdf0 },
  { id: 'teal', color: 0x7fd6c8 },
  { id: 'violet', color: 0xcdbdf6 },
  { id: 'sand', color: 0xe0c98f },
  { id: 'white', color: 0xf2f2ee },
  { id: 'slate', color: 0xc0ccd6 },
  { id: 'orchid', color: 0xefb6e6 },
  { id: 'lime', color: 0xcfe39a },
];

export const DEFAULT_SQUAD_COLOR = 'steel';
export const SQUAD_CONTRAST_MIN = 3;

/** A colour by id; unknown ids fall back to the default. */
export function squadColor(id: string | undefined): SquadColor {
  return SQUAD_COLORS.find((c) => c.id === id) ?? SQUAD_COLORS[0];
}
