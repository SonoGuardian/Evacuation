import { activePack } from '../../data/art';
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

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(url));
    img.src = url;
  });
}
