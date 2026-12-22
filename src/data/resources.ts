import type { WeaponId } from './weapons';

/**
 * Stackable run resources (TASK 8c). A registry, so a new currency (scrap, fuel...) is a data change:
 * add an id here, a label in i18n (`t.resources`) and pick an icon.
 */
export type ResourceId = 'ammo.rifle' | 'ammo.dmr' | 'ammo.pdw' | 'medkit';

export type ResourceIcon = 'ammo' | 'medkit';

export interface ResourceDef {
  id: ResourceId;
  /** Key into `t.resources` (src/i18n/en.ts). */
  labelKey: ResourceId;
  icon: ResourceIcon;
  kind: 'ammo' | 'medical' | 'currency';
  /** Ammo: the weapon class it feeds. */
  weaponClass?: WeaponId;
  unit: 'mag' | 'item';
}

export const RESOURCES: readonly ResourceDef[] = [
  { id: 'ammo.rifle', labelKey: 'ammo.rifle', icon: 'ammo', kind: 'ammo', weaponClass: 'rifle', unit: 'mag' },
  { id: 'ammo.dmr', labelKey: 'ammo.dmr', icon: 'ammo', kind: 'ammo', weaponClass: 'dmr', unit: 'mag' },
  { id: 'ammo.pdw', labelKey: 'ammo.pdw', icon: 'ammo', kind: 'ammo', weaponClass: 'pdw', unit: 'mag' },
  { id: 'medkit', labelKey: 'medkit', icon: 'medkit', kind: 'medical', unit: 'item' },
];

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
