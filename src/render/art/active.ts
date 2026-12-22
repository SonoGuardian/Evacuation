import type { ArtPack } from './artPack';

/** The loaded image pack for this session (null = procedural only). Set once at boot. */
let current: ArtPack | null = null;

export function setLoadedPack(pack: ArtPack | null): void {
  current = pack;
}

export function loadedPack(): ArtPack | null {
  return current;
}

/** Loaded character pack sheets by id (TASK 10c). Empty = procedural bodies only. */
let unitSheets: ReadonlyMap<string, HTMLImageElement> = new Map();

export function setLoadedUnitSheets(sheets: ReadonlyMap<string, HTMLImageElement>): void {
  unitSheets = sheets;
}

export function loadedUnitSheets(): ReadonlyMap<string, HTMLImageElement> {
  return unitSheets;
}
