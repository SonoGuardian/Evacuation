import type { NameError } from '../data/naming';

/** Callsigns, squad name and colour (TASK 12d/12e). */
export const enSquad = {
  naming: {
    errors: {
      tooShort: (min: number) => `At least ${min} characters.`,
      tooLong: (max: number) => `At most ${max} characters.`,
      badChars: 'Letters, digits, spaces, hyphens and apostrophes only.',
      taken: 'Someone in the squad already uses it.',
    } satisfies Record<NameError, string | ((n: number) => string)>,
  },
  rename: {
    title: (callsign: string) => `Rename ${callsign}`,
    label: 'Callsign',
    hint: (min: number, max: number) => `${min} to ${max} characters.`,
    save: 'Save',
    reset: (callsign: string) => `Reset to ${callsign}`,
    button: (callsign: string) => `Rename ${callsign}`,
    done: (callsign: string) => `Now called ${callsign}.`,
  },
  setup: {
    title: 'Squad',
    intro: 'Name your squad and pick its colour. It marks your soldiers on the map.',
    name: 'Squad name',
    color: 'Squad colour',
    soldiers: 'Soldiers',
    start: 'Start run',
    back: 'Back',
    save: 'Save',
    preview: 'Preview',
    open: 'Squad…',
    openHint: 'Name, colour and callsigns used by new runs and single missions.',
    defaultName: 'Squad',
    grounds: { asphalt: 'Asphalt', grass: 'Grass', fog: 'Fog' },
  },
  colors: {
    steel: 'Steel blue',
    teal: 'Teal',
    violet: 'Violet',
    sand: 'Sand',
    white: 'White',
    slate: 'Slate',
    orchid: 'Orchid',
    lime: 'Pale lime',
  } as Record<string, string>,
};
