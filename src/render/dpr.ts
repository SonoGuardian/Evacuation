import { VISUALS } from '../data/visuals';

/**
 * Render pixel ratio (TASK 9b): the canvas is min(devicePixelRatio, VISUALS.maxDpr) times the CSS
 * size, so the map is crisp on phones without paying for 3x. Pointer and camera coordinates are in
 * these game pixels; CameraControl.zoom and all "screen px" constants are in CSS pixels.
 * `?dpr=1` forces a ratio (dev check of picking at 1/2/3).
 */
function readDpr(): number {
  if (typeof window === 'undefined') return 1;
  const forced = Number(new URLSearchParams(window.location.search).get('dpr'));
  const raw = forced > 0 ? forced : window.devicePixelRatio || 1;
  return Math.max(1, Math.min(raw, VISUALS.maxDpr));
}

export const RENDER_DPR = readDpr();
