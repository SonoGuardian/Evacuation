import { applyBaseAction } from '../../sim/base/actions';
import { createBase } from '../../sim/base/base';
import { stockCaps } from '../../sim/base/effects';
import type { BaseState } from '../../sim/base/types';
import { shelterFixture } from './shelterFixtures';

/** Storage screen fixtures (TASK 15d/15g): `fresh`, `mid`, `full`, `nearcap`. */
export function storageFixture(name: string | null): BaseState {
  if (name === 'mid') return shelterFixture('built');
  if (name === 'full' || name === 'nearcap') {
    let b = shelterFixture('built');
    b = applyBaseAction({ ...b, stock: { ...b.stock, scrap: 40, parts: 20 } }, { type: 'Upgrade', moduleId: 'storage' });
    const caps = stockCaps(b);
    const share = name === 'full' ? 1 : 0.85;
    const stock = Object.fromEntries(Object.entries(caps).map(([k, c]) => [k, Math.floor(c * share)])) as BaseState['stock'];
    return { ...b, stock, armory: [...b.armory, 'scope', 'vest-heavy', 'ext-mag', 'field-bandage', 'suppressor'] };
  }
  return createBase('preview-storage');
}
