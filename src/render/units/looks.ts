import { ACCENTS, HAIR_COLORS, SKIN_TONES, type SoldierLook, UNIFORMS } from '../../data/units/looks';
import type { Unit } from '../../sim/unit';
import { type UnitAppearance, soldierAppearance, zombieAppearance } from './appearance';
import type { BodyColors } from './bodyPainter';
import type { BodyLookup } from './unitBodyView';
import { lookKey } from './lookKey';
import { zombieVariant } from './zombieVariants';

/** Body colours of a soldier look (TASK 10d). Also used by TASK 11 portraits. */
export function lookColors(look: SoldierLook): BodyColors {
  return {
    skin: SKIN_TONES[look.skin % SKIN_TONES.length],
    hair: HAIR_COLORS[look.hair % HAIR_COLORS.length],
    uniform: UNIFORMS[look.uniform % UNIFORMS.length].color,
    accent: ACCENTS[look.accent % ACCENTS.length],
    gear: 0x1c1e20,
  };
}

export function soldierLookAppearance(u: Unit): UnitAppearance {
  return soldierAppearance(u, lookColors(u.look), u.look.headgear, lookKey(u.look), u.look.hairStyle ?? 0);
}

/** Appearance per unit: soldiers by their look, zombies by their deterministic variant (TASK 10e). */
export function createLooks(mapSeed: number): BodyLookup {
  return {
    soldier: soldierLookAppearance,
    zombie: (z) => {
      const v = zombieVariant(z, mapSeed);
      return zombieAppearance(z, v.colors, v.torn, v.key, v.scale);
    },
  };
}
