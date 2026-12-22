import type { BarkSetting } from '../data/barks';

/**
 * Display preferences the renderer reads every frame. Set by the UI settings (src/ui/settings.ts);
 * render-only, never seen by the sim.
 */
export const DISPLAY_PREFS = {
  noiseRings: true,
  /** Stronger outlines and bigger unit markers. */
  highContrast: false,
  /** No expanding pings or flashes, only static markers. */
  reduceMotion: false,
  /** Colour grading: the grim look (default) or the art's original colours. */
  visualStyle: 'grim' as VisualStyle,
  /** Unit barks (TASK 12c). */
  barks: 'important' as BarkSetting,
  /** Important barks are copied to the event log. */
  barkLog: true,
  /** Squad colour (TASK 12e): selection ring, minimap dots, bubble outlines. */
  squadColor: 0xa8cdf0,
};

export type VisualStyle = 'grim' | 'original';

/** Unit marker scale and outline width for the current contrast mode. */
export function markerStyle(): { scale: number; outline: number } {
  return DISPLAY_PREFS.highContrast ? { scale: 1.2, outline: 3.5 } : { scale: 1, outline: 2 };
}
