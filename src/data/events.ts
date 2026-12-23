/**
 * Sim events shown in the HUD log and used for auto-pause.
 * Contact: a zombie is seen by the squad for the first time. SoldierHit / SoldierDown: a soldier
 * is struck / killed. OutOfAmmo: first time a soldier has no rounds left. ItemPickedUp: the case
 * was found. ObjectiveReady: everyone is in the extraction zone and the hold countdown started.
 * Healed: a field medkit was used on a soldier. Looted: a soldier finished searching a container.
 * IntelFound: intel marked part of the map and narrowed a hint.
 * Reinforcements: a group of zombies arrived at the map edge (TASK 8g).
 * TooHeavy: a search left items behind (params.left). LoadChanged: the squad's load level changed
 * (params.level = index in LOAD_LEVELS). LootDropped: a pile was dropped (params.kg) (TASK 13c).
 */
export type LogEventType =
  | 'Contact'
  | 'SoldierHit'
  | 'SoldierDown'
  | 'OutOfAmmo'
  | 'ItemPickedUp'
  | 'ObjectiveReady'
  | 'Healed'
  | 'Looted'
  | 'IntelFound'
  | 'Reinforcements'
  | 'TooHeavy'
  | 'LoadChanged'
  | 'LootDropped';

/**
 * Events for unit barks only (TASK 12a), never shown as log lines:
 * ReloadStart: a soldier starts reloading. LowAmmo: a soldier's spare magazines hit 0 (once until
 * refilled). CommandApplied: an order takes effect on a soldier (params.kind). SearchDone: a container
 * search finished (params.found 1/0). NoiseBurst: a burst of shots that carries (once per burst).
 */
export type BarkEventType = 'ReloadStart' | 'LowAmmo' | 'CommandApplied' | 'SearchDone' | 'NoiseBurst';
export type GameEventType = LogEventType | BarkEventType;

export const BARK_EVENT_TYPES: readonly BarkEventType[] = ['ReloadStart', 'LowAmmo', 'CommandApplied', 'SearchDone', 'NoiseBurst'];

export function isLogEvent(type: GameEventType): type is LogEventType {
  return !(BARK_EVENT_TYPES as readonly string[]).includes(type);
}

/** Compass bearing from a soldier to what they report (8 sectors, N = up / -y). */
export type Bearing = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
export const BEARINGS: readonly Bearing[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/** CommandApplied kinds (`retreat` is reserved for a future Retreat order). */
export type CommandKind = 'move' | 'focus' | 'hold' | 'sneak' | 'search' | 'retreat';

export const EVENT_TYPES: readonly LogEventType[] = [
  'Contact',
  'SoldierHit',
  'SoldierDown',
  'OutOfAmmo',
  'ItemPickedUp',
  'ObjectiveReady',
  'Healed',
  'Looted',
  'IntelFound',
  'Reinforcements',
  'TooHeavy',
  'LoadChanged',
  'LootDropped',
];

export const EVENT_LOG = {
  /** The sim keeps only the most recent events (ring buffer). 64 since TASK 12 (barks at 2x speed). */
  bufferSize: 64,
} as const;
