import type { AttributeId } from '../data/attributes';
import type { BackgroundId } from '../data/backgrounds';
import type { ItemId } from '../data/items';
import type { TraitId } from '../data/traits';
import type { XpSource } from '../data/xp';

/** Soldier sheet strings (TASK 11): attributes, ranks, traits, items, backgrounds. */
export const enSoldier = {
  attributes: {
    aim: ['Aim', 'Accuracy'],
    reflex: ['Reflex', 'Reload speed'],
    toughness: ['Toughness', 'Max HP'],
    perception: ['Perception', 'Sight and spotting idle zombies'],
    stealth: ['Stealth', 'Own footstep noise and waking sleepers'],
  } as Record<AttributeId, [string, string]>,
  /** One name per rank index; more titles can be added later. */
  ranks: ['Rank 0', 'Rank 1', 'Rank 2', 'Rank 3', 'Rank 4', 'Rank 5'] as readonly string[],
  xp: {
    column: 'XP',
    gained: (n: number) => `+${n} XP`,
    none: '-',
    sources: { kills: 'Kills', survived: 'Survived', objective: 'Objective', silent: 'Silent mission', searched: 'Searched', carried: 'Carried the objective' } as Record<XpSource, string>,
    line: (label: string, n: number) => `${label} +${n}`,
    promoted: (from: string, to: string) => `Promoted: ${from} → ${to}`,
    promotedShort: (to: string) => `→ ${to}`,
    maxRank: 'Max rank',
    progress: (xp: number, need: number) => `${xp} / ${need} XP`,
    rankBonus: (hpPct: number, accPct: number) => `+${hpPct}% HP, +${accPct}% accuracy`,
    unlockUtility: 'second utility slot',
    unlockArmor: 'armor slot',
  },
  traits: {
    sharpEyed: ['Sharp-eyed', '+1 tile sight.'],
    tough: ['Tough', '+8% max HP.'],
    steadyHands: ['Steady hands', '+4% accuracy.'],
    lightFooted: ['Light-footed', '-10% footstep noise.'],
    quickHands: ['Quick hands', '-8% reload time.'],
    nervous: ['Nervous', 'Not active yet.'],
    steadyNerves: ['Steady nerves', 'Not active yet.'],
  } as Record<TraitId, [string, string]>,
  items: {
    rifle: ['M4 carbine', 'Assault rifle. Balanced range and fire rate.'],
    dmr: ['M14 EBR', 'Designated marksman rifle. Long range, slow, loud.'],
    pdw: ['MP7', 'Compact PDW. Short range, quiet, fast.'],
    'vest-light': ['Light vest', '-12% damage taken, -3% speed.'],
    'vest-heavy': ['Heavy vest', '-22% damage taken, -8% speed, +4% footstep noise.'],
    suppressor: ['Suppressor', 'Shots are heard 45% less far; -8% damage.'],
    scope: ['Scope', '+1.5 tiles range, +4% accuracy at long range.'],
    'ext-mag': ['Extended magazine', '+25% rounds per magazine, +6% reload time.'],
    'boots-quiet': ['Quiet boots', '-20% footstep noise.'],
    'field-bandage': ['Field bandage kit', 'Medkit treatment 1 s faster. Medic only.'],
  } as Record<ItemId, [string, string]>,
  backgrounds: {
    paramedic: 'Paramedic. Worked the night ambulance until the hospitals closed.',
    nurse: 'Nurse. Kept a ward running for nine days without power.',
    patrolOfficer: 'Patrol officer. Stayed at the checkpoint after the radio went quiet.',
    veteran: 'Army veteran. Two deployments; thought that was the last war.',
    hunter: 'Hunter. Knows how to wait and when not to shoot.',
    mechanic: 'Mechanic. Can start anything with a battery and a reason.',
    student: 'Engineering student. Learned the rest on the way out of the city.',
    courier: 'Courier. Knows every back street in the district.',
  } as Record<BackgroundId, string>,
};
