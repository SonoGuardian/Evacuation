import type { GameEventType } from './events';

/**
 * Unit barks (TASK 12b): short spoken lines above soldiers, chosen from sim events. Purely cosmetic:
 * they live in the UI/render layers and never touch the sim. Line text is i18n (`t.barks.lines`),
 * referenced here by key. A key may later get voice variants (`<key>.calm`, `<key>.terse`); only the
 * default voice is filled now.
 */
export type BarkKind =
  | 'SoldierDown'
  | 'SoldierHit'
  | 'OutOfAmmo'
  | 'LowAmmo'
  | 'Contact'
  | 'ObjectiveReady'
  | 'NoiseBurst'
  | 'ReloadStart'
  | 'move'
  | 'focus'
  | 'hold'
  | 'sneak'
  | 'searchFound'
  | 'searchEmpty'
  | 'ItemPickedUp';

export type BarkCategory = 'important' | 'all';
export type BarkVoice = 'default' | 'calm' | 'terse';
export type BarkSetting = 'off' | 'important' | 'all';

export interface BarkDef {
  /** i18n keys in `t.barks.lines`, 2-4 variants where it makes sense. */
  keys: readonly string[];
  priority: number;
  category: BarkCategory;
}

export const BARKS: Record<BarkKind, BarkDef> = {
  SoldierDown: { keys: ['manDown1', 'manDown2'], priority: 100, category: 'important' },
  SoldierHit: { keys: ['hit1', 'hit2', 'hit3'], priority: 90, category: 'important' },
  OutOfAmmo: { keys: ['outOfAmmo1', 'outOfAmmo2'], priority: 85, category: 'important' },
  Contact: { keys: ['contact1', 'contact2', 'contact3'], priority: 80, category: 'important' },
  LowAmmo: { keys: ['lowAmmo1', 'lowAmmo2'], priority: 70, category: 'important' },
  ObjectiveReady: { keys: ['ready1', 'ready2'], priority: 60, category: 'important' },
  NoiseBurst: { keys: ['noise1', 'noise2'], priority: 50, category: 'all' },
  ItemPickedUp: { keys: ['gotIt1', 'gotIt2'], priority: 45, category: 'important' },
  ReloadStart: { keys: ['reload1', 'reload2'], priority: 40, category: 'all' },
  searchFound: { keys: ['found1', 'found2'], priority: 30, category: 'all' },
  searchEmpty: { keys: ['empty1', 'empty2'], priority: 30, category: 'all' },
  focus: { keys: ['engaging1', 'engaging2'], priority: 25, category: 'all' },
  move: { keys: ['moving1', 'moving2', 'moving3'], priority: 20, category: 'all' },
  hold: { keys: ['holding1', 'holding2'], priority: 20, category: 'all' },
  sneak: { keys: ['quiet1', 'quiet2'], priority: 20, category: 'all' },
};

/**
 * Every sim event either maps to bark kinds (resolved by params in the selector) or is explicitly
 * silent. `CommandApplied` and `SearchDone` pick the kind from their params.
 */
export const EVENT_BARKS: Record<GameEventType, readonly BarkKind[] | 'silent'> = {
  Contact: ['Contact'],
  SoldierHit: ['SoldierHit'],
  SoldierDown: ['SoldierDown'],
  OutOfAmmo: ['OutOfAmmo'],
  ItemPickedUp: ['ItemPickedUp'],
  ObjectiveReady: ['ObjectiveReady'],
  ReloadStart: ['ReloadStart'],
  LowAmmo: ['LowAmmo'],
  CommandApplied: ['move', 'focus', 'hold', 'sneak'],
  SearchDone: ['searchFound', 'searchEmpty'],
  NoiseBurst: ['NoiseBurst'],
  Healed: 'silent',
  Looted: 'silent',
  IntelFound: 'silent',
  Reinforcements: 'silent',
  TooHeavy: 'silent',
  LoadChanged: 'silent',
  LootDropped: 'silent',
};

export const BARK_RULES = {
  /** Seconds between two barks of one soldier (priority >= cooldownBypassPriority ignores it). */
  unitCooldownSeconds: 4,
  cooldownBypassPriority: 90,
  /** The same kind from the same soldier is suppressed this long. */
  sameKindSeconds: 10,
  /** No barks at the very start of a mission. */
  quietStartSeconds: 3,
  /** Bubbles on screen at once; a higher priority replaces the lowest. */
  maxBubbles: 2,
  /** More candidates than this in one second: only higher priorities than what is shown get in. */
  burstCandidates: 3,
  /** SoldierDown is called by the nearest living soldier within this many tiles of the victim. */
  downCallRange: 8,
  /** Bubble timing in seconds of sim time (driven by ticks: pause freezes, 2x shortens). */
  showSeconds: 1.8,
  fadeInSeconds: 0.15,
  fadeOutSeconds: 0.4,
} as const;

export const BARK_SETTING_DEFAULT: BarkSetting = 'important';
