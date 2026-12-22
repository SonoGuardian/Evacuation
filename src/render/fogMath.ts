import { FOG } from '../data/visuals';

/** Fog alpha per tile (0..255) for visibility and memory; pure, tested. */
export function fogAlpha(visible: number, seen: number, highContrast = false): number {
  if (visible) return 0;
  if (!seen) return Math.round(FOG.unseen * 255);
  return Math.round((highContrast ? FOG.rememberedHighContrast : FOG.remembered) * 255);
}
