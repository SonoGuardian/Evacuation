import { activePack } from '../../data/art';
import { ACTIVE_UNIT_PACK, type UnitPackMapping } from '../../data/art/unitPack';
import type { ArtPackMapping } from '../../data/art/types';
import type { ArtPack } from './artPack';
import { createAtlasPack } from './atlasPack';

/**
 * Loads the active pack's sheets (TASK 9a) from `import.meta.env.BASE_URL + 'assets/'`, so the game
 * works under /Evacuation/ on GitHub Pages. A failed sheet only drops the kinds that use it; with no
 * pack (the current state) this resolves at once with null and everything is procedural.
 */
export async function loadArtPack(mapping: ArtPackMapping | null = activePack(), onProgress?: (done: number, total: number) => void): Promise<ArtPack | null> {
  if (!mapping || mapping.sheets.length === 0) return null;
  const sheets = new Map<string, CanvasImageSource>();
  let done = 0;
  await Promise.all(
    mapping.sheets.map(async (sheet) => {
      try {
        sheets.set(sheet.id, await loadImage(assetUrl(sheet.file)));
      } catch {
        console.warn(`[art] sheet ${sheet.file} failed to load; its kinds use procedural art`);
      }
      onProgress?.(++done, mapping.sheets.length);
    }),
  );
  return createAtlasPack(mapping, sheets);
}

export function assetUrl(file: string): string {
  return `${import.meta.env.BASE_URL}assets/${file}`;
}

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(url));
    img.src = url;
  });
}

/** Loads the character pack's sheets and masks (TASK 10c). No pack = empty map, procedural bodies. */
export async function loadUnitSheets(mapping: UnitPackMapping | null = ACTIVE_UNIT_PACK): Promise<Map<string, HTMLImageElement>> {
  const out = new Map<string, HTMLImageElement>();
  if (!mapping) return out;
  const files = new Set<string>();
  for (const k of Object.values(mapping.kinds)) {
    if (!k) continue;
    files.add(k.sheet);
    if (k.recolorMask) files.add(k.recolorMask);
    for (const c of Object.values(k.clips)) if (c?.sheet) files.add(c.sheet);
  }
  await Promise.all(
    [...files].map(async (f) => {
      try {
        out.set(f, await loadImage(assetUrl(f)));
      } catch {
        console.warn(`[art] unit sheet ${f} failed to load; those units use procedural bodies`);
      }
    }),
  );
  return out;
}
