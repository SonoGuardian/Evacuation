import { MODULE_IDS } from '../modules';
import { DRESSING, roomProps } from '../shelterRooms';

/**
 * Shelter art keys (TASK 14g). Every key the shelter view can draw, grouped as in the manifest
 * naming: `shelter.backdrop.*`, `shelter.prop.<module>.<level>.<n>`, `shelter.dress.<module>.<stage>`,
 * `shelter.surface.*`, `shelter.figure.*`, `shelter.fx.*`, `shelter.state.*`, `shelter.badge.*`.
 * `fallbackOnly` keys are always drawn procedurally (a pack cannot replace them yet).
 */
export interface ShelterArtKey {
  key: string;
  /** P0 = backdrops + rubble + empty + surface, P1 = core room props, P2 = other rooms, P3 = fx/figures. */
  priority: 0 | 1 | 2 | 3;
  fallbackOnly: boolean;
}

/** One sprite of a shelter pack: a rect on a sheet listed in public/assets/manifest.json. */
export interface ShelterSprite {
  sheet: string;
  rect: [number, number, number, number];
}

export interface ShelterPackMapping {
  id: string;
  sheets: { id: string; file: string; width: number; height: number }[];
  sprites: Record<string, ShelterSprite>;
}

/** The active shelter pack. None yet: the procedural fallback draws everything (TASK 14g). */
export const ACTIVE_SHELTER_PACK: ShelterPackMapping | null = null;

/** Size budget for shelter sheets (bytes), checked against the manifest. */
export const SHELTER_ATLAS_BUDGET = 600 * 1024;

export const SURFACE_LAYERS = ['sky.day', 'sky.dusk', 'sky.night', 'ruins.far', 'ruins.near', 'ground', 'hatch', 'flag'] as const;
export const FIGURE_ACTIVITIES = ['bunk', 'bench', 'rest', 'map', 'crates', 'walk', 'climb', 'carry'] as const;
export const FX_NAMES = ['dust', 'sparks', 'steam', 'scaffold', 'flash', 'rubble', 'pickaxe', 'rain', 'fog', 'lamp'] as const;
export const STATE_KEYS = ['empty', 'locked', 'ghost'] as const;
export const BADGE_KEYS = ['upgradeAffordable', 'storageNearCap', 'craftAvailable', 'draftReady', 'newlyBuilt', 'needsPlacement'] as const;

function core(id: string): boolean {
  return id === 'commandPost' || id === 'storage';
}

export function shelterArtKeys(): ShelterArtKey[] {
  const out: ShelterArtKey[] = [];
  const add = (key: string, priority: ShelterArtKey['priority'], fallbackOnly = false) => out.push({ key, priority, fallbackOnly });
  add('shelter.backdrop.room', 0);
  add('shelter.backdrop.bare', 0);
  for (const s of STATE_KEYS) add(`shelter.state.${s}`, 0, s === 'ghost');
  for (const l of SURFACE_LAYERS) add(`shelter.surface.${l}`, 0, true);
  for (const id of MODULE_IDS)
    for (let level = 1; level <= 3; level++) for (const p of roomProps(id, level)) add(p.key, core(id) ? 1 : 2);
  for (const id of Object.keys(DRESSING)) for (let stage = 0; stage <= 4; stage++) add(`shelter.dress.${id}.${stage}`, core(id) ? 1 : 2);
  for (const a of FIGURE_ACTIVITIES) add(`shelter.figure.${a}`, 3, true);
  for (const f of FX_NAMES) add(`shelter.fx.${f}`, 3, true);
  for (const b of BADGE_KEYS) add(`shelter.badge.${b}`, 3, true);
  return out;
}
