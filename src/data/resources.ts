import type { WeaponId } from './weapons';

/**
 * Stackable run resources (TASK 8c). A registry, so a new currency (scrap, fuel...) is a data change:
 * add an id here, a label in i18n (`t.resources`) and pick an icon.
 */
export type ResourceId = 'ammo.rifle' | 'ammo.dmr' | 'ammo.pdw' | 'medkit' | 'scrap' | 'parts' | 'rations' | 'intel';

export type ResourceIcon = 'ammo' | 'medkit' | 'scrap' | 'parts' | 'rations' | 'intel';

export type ResourceCategory = 'ammo' | 'medical' | 'material' | 'food' | 'intel';

export interface ResourceDef {
  id: ResourceId;
  /** Key into `t.resources` (src/i18n/en.ts). */
  labelKey: ResourceId;
  icon: ResourceIcon;
  /** Ammo and medical are carried into runs; the rest are banked materials (TASK 13b). */
  kind: ResourceCategory;
  /** Ammo: the weapon class it feeds. */
  weaponClass?: WeaponId;
  unit: 'mag' | 'item';
  /** Kilograms per unit (TASK 13b/13c). */
  weightKg: number;
  /** Banked: goes to the base stock as soon as a mission succeeds, even if the run is lost later. */
  banked: boolean;
  /** Base storage cap before Storage upgrades. */
  stockCap: number;
}

export const RESOURCES: readonly ResourceDef[] = [
  { id: 'ammo.rifle', labelKey: 'ammo.rifle', icon: 'ammo', kind: 'ammo', weaponClass: 'rifle', unit: 'mag', weightKg: 0.5, banked: false, stockCap: 12 },
  { id: 'ammo.dmr', labelKey: 'ammo.dmr', icon: 'ammo', kind: 'ammo', weaponClass: 'dmr', unit: 'mag', weightKg: 0.6, banked: false, stockCap: 10 },
  { id: 'ammo.pdw', labelKey: 'ammo.pdw', icon: 'ammo', kind: 'ammo', weaponClass: 'pdw', unit: 'mag', weightKg: 0.35, banked: false, stockCap: 10 },
  { id: 'medkit', labelKey: 'medkit', icon: 'medkit', kind: 'medical', unit: 'item', weightKg: 0.5, banked: false, stockCap: 6 },
  { id: 'scrap', labelKey: 'scrap', icon: 'scrap', kind: 'material', unit: 'item', weightKg: 2, banked: true, stockCap: 20 },
  { id: 'parts', labelKey: 'parts', icon: 'parts', kind: 'material', unit: 'item', weightKg: 1, banked: true, stockCap: 12 },
  { id: 'rations', labelKey: 'rations', icon: 'rations', kind: 'food', unit: 'item', weightKg: 1, banked: true, stockCap: 15 },
  { id: 'intel', labelKey: 'intel', icon: 'intel', kind: 'intel', unit: 'item', weightKg: 0.1, banked: true, stockCap: 10 },
];

/** Resources carried into runs (ammo, medkits): the run pack. */
export const CARRIED_IDS: readonly ResourceId[] = RESOURCES.filter((r) => !r.banked).map((r) => r.id);
/** Banked materials (scrap, parts, rations, intel). */
export const BANKED_IDS: readonly ResourceId[] = RESOURCES.filter((r) => r.banked).map((r) => r.id);

export const RESOURCE_IDS: readonly ResourceId[] = RESOURCES.map((r) => r.id);

export type Resources = Record<ResourceId, number>;

export function getResource(id: ResourceId): ResourceDef {
  const def = RESOURCES.find((r) => r.id === id);
  if (!def) throw new Error(`Unknown resource: ${id}`);
  return def;
}

/** All resources at zero. */
export function emptyResources(): Resources {
  const out = {} as Resources;
  for (const id of RESOURCE_IDS) out[id] = 0;
  return out;
}

/** The ammo resource for a weapon class. */
export function ammoResource(weapon: WeaponId): ResourceId {
  const def = RESOURCES.find((r) => r.kind === 'ammo' && r.weaponClass === weapon);
  if (!def) throw new Error(`No ammo resource for weapon: ${weapon}`);
  return def.id;
}

/** a + b, per resource. */
export function addResources(a: Readonly<Resources>, b: Readonly<Partial<Resources>>): Resources {
  const out = { ...a };
  for (const id of RESOURCE_IDS) out[id] += b[id] ?? 0;
  return out;
}

/** Sum of all ammo magazines. */
export function totalAmmo(r: Readonly<Resources>): number {
  return RESOURCES.filter((d) => d.kind === 'ammo').reduce((s, d) => s + r[d.id], 0);
}

/** Total weight in kg of a resource bag. */
export function resourcesWeight(r: Readonly<Partial<Resources>>): number {
  return RESOURCES.reduce((w, d) => w + (r[d.id] ?? 0) * d.weightKg, 0);
}
