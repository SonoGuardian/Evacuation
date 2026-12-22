import { ACCENTS, HAIR_COLORS, HAIR_STYLES, HEADGEAR, LOOKS, SKIN_TONES, type SoldierLook, civilianUniforms, militaryUniforms } from '../data/units/looks';
import { deriveSeed } from './run/seed';

/**
 * A soldier's look from `deriveSeed(runSeed, 'look', soldierId)` (TASK 10d). Deterministic; civilians
 * (rescued survivors) wear civilian clothing and no helmet.
 */
export function generateLook(runSeed: string, soldierId: number, civilian = false): SoldierLook {
  const n = (part: string, mod: number) => deriveSeed(runSeed, 'look', soldierId, part) % mod;
  const uniforms = civilian ? civilianUniforms() : militaryUniforms();
  const headgear = civilian ? HEADGEAR.filter((h) => h !== 'helmet') : HEADGEAR;
  return {
    body: n('body', LOOKS.bodies),
    skin: n('skin', SKIN_TONES.length),
    hair: n('hair', HAIR_COLORS.length),
    hairStyle: n('style', HAIR_STYLES),
    headgear: headgear[n('head', headgear.length)],
    uniform: uniforms[n('uniform', uniforms.length)],
    accent: n('accent', ACCENTS.length),
  };
}
