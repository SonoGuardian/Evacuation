import { RESOURCE_IDS, type ResourceId, type Resources } from '../data/resources';
import { t } from '../i18n/en';

/** "2 M4 magazines" */
export function resourceAmount(id: ResourceId, n: number): string {
  const name = t.resources[id];
  return `${n} ${n === 1 ? name.one : name.many}`;
}

/** "1 M4 magazine, 1 medkit", or "nothing". Registry order. */
export function resourceList(r: Readonly<Partial<Resources>>): string {
  const parts = RESOURCE_IDS.filter((id) => (r[id] ?? 0) > 0).map((id) => resourceAmount(id, r[id] ?? 0));
  return parts.length ? parts.join(', ') : t.nothingFound;
}
