import type { ArtPack } from './artPack';

/** The loaded image pack for this session (null = procedural only). Set once at boot. */
let current: ArtPack | null = null;

export function setLoadedPack(pack: ArtPack | null): void {
  current = pack;
}

export function loadedPack(): ArtPack | null {
  return current;
}
