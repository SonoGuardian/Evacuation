import { ACTIVE_SHELTER_PACK, type ShelterPackMapping } from '../../data/art/shelterPack';
import { FALLBACK_ONLY, type ShelterArtSource } from './roomPainter';

/**
 * Shelter art source (TASK 14g): an image pack mapped by key, or nothing (procedural fallback).
 * Loading a pack's sheets goes through Vite's BASE_URL like the map pack; with no pack this is
 * instant and the shelter is fully drawn by the fallback.
 */
export function packSource(pack: ShelterPackMapping, images: ReadonlyMap<string, CanvasImageSource>): ShelterArtSource & { id: string } {
  return {
    id: pack.id,
    paint(c, key, x, y, w, h) {
      const s = pack.sprites[key];
      const img = s ? images.get(s.sheet) : undefined;
      if (!s || !img) return false;
      const [sx, sy, sw, sh] = s.rect;
      c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
      return true;
    },
  };
}

let loaded: (ShelterArtSource & { id: string }) | null = null;

/** Load the active shelter pack's sheets once (resolves to the fallback when there is none). */
export async function loadShelterArt(): Promise<ShelterArtSource> {
  const pack = ACTIVE_SHELTER_PACK;
  if (!pack) return FALLBACK_ONLY;
  if (loaded) return loaded;
  const images = new Map<string, CanvasImageSource>();
  await Promise.all(
    pack.sheets.map(
      (s) =>
        new Promise<void>((done) => {
          const img = new Image();
          img.onload = () => {
            images.set(s.id, img);
            done();
          };
          img.onerror = () => done();
          img.src = `${import.meta.env.BASE_URL}assets/${s.file}`;
        }),
    ),
  );
  loaded = packSource(pack, images);
  return loaded;
}

/** The art the scene should use now: the loaded pack, or the fallback when forced or absent. */
export function shelterArt(forceFallback: boolean): ShelterArtSource {
  return forceFallback || !loaded ? FALLBACK_ONLY : loaded;
}
