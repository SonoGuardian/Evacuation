import type { ModuleId } from './modules';

/**
 * Shelter view data (TASK 14b/14c): sizes in world units (logical px at 1x) and room composition.
 */
export const SHELTER_GEOM = {
  cellW: 192,
  cellH: 128,
  gap: 10,
  shaftW: 44,
  margin: 16,
  /** Sky and ruins above ground level. */
  surfaceH: 150,
  /** Soil band between the surface and the first row. */
  groundH: 26,
  hatchW: 64,
  hatchH: 18,
  /** Hatch tap area (world units); at the phone scale this is >= 44 css px. */
  hatchHitW: 110,
  hatchHitH: 90,
  /** How far the hatch tap area reaches below ground level. */
  hatchHitBelow: 22,
  /** Smallest cell width (css px) when shrinking to fit the height. */
  minCellCss: 96,
  /** Largest scale (css px per world unit). */
  maxScale: 1.5,
  /** Velocity kept per 60 Hz frame of drag inertia. */
  scrollFriction: 0.92,
  /** A pointer that moves less than this (css px) is a tap. */
  tapSlopCss: 8,
  /** Share of the view a bottom sheet covers; the selected room is nudged above it. */
  sheetShare: 0.55,
  /** Smallest label size on screen (css px). */
  labelCss: 11,
} as const;


/**
 * A prop in cell space (0..cellW, 0..cellH; y = top edge, props usually stand on the floor at
 * FLOOR_Y). `shape` picks the procedural drawer; `key` is the art manifest key an image pack may fill.
 */
export interface PropDef {
  key: string;
  shape: PropShape;
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PropShape =
  | 'table' | 'radio' | 'lamp' | 'map' | 'pins' | 'board' | 'antenna' | 'monitor'
  | 'crate' | 'tarp' | 'shelf' | 'rack' | 'pallet'
  | 'bench' | 'vice' | 'machine' | 'toolwall' | 'partsrack' | 'welder'
  | 'bunk' | 'duffel' | 'locker' | 'bed' | 'rug' | 'smalltable'
  | 'cot' | 'boxes' | 'cabinet' | 'curtain' | 'medshelf'
  | 'cans' | 'jars' | 'coldbox'
  | 'ladder' | 'lens' | 'periscope' | 'sandbag' | 'binoculars';

/** Floor line inside a cell (props stand on it). */
export const FLOOR_Y = 112;

type P = [PropShape, number, number, number, number];
const stand = (shape: PropShape, x: number, w: number, h: number): P => [shape, x, FLOOR_Y - h, w, h];
const hang = (shape: PropShape, x: number, y: number, w: number, h: number): P => [shape, x, y, w, h];

/** Signature props per module and level (the 14c table). Each level lists its whole room. */
const ROOMS: Record<ModuleId, [P[], P[], P[]]> = {
  commandPost: [
    [stand('table', 52, 70, 26), hang('map', 60, 72, 52, 14), stand('radio', 128, 24, 20), hang('lamp', 88, 8, 16, 26)],
    [hang('pins', 30, 22, 70, 44), stand('table', 52, 70, 26), stand('radio', 128, 24, 20), stand('radio', 156, 22, 32), hang('board', 112, 22, 50, 36), hang('lamp', 88, 8, 16, 26)],
    [hang('pins', 18, 20, 64, 40), stand('table', 40, 104, 30), hang('map', 48, 68, 88, 14), hang('antenna', 150, 0, 30, 76), stand('monitor', 150, 26, 30), hang('board', 92, 22, 46, 30), hang('lamp', 84, 8, 16, 26)],
  ],
  storage: [
    [stand('crate', 24, 34, 28), stand('crate', 62, 28, 22), stand('tarp', 100, 56, 30), hang('lamp', 88, 8, 16, 26)],
    [stand('shelf', 18, 60, 74), stand('crate', 92, 34, 28), stand('crate', 96, 28, 22), stand('shelf', 134, 46, 74), hang('lamp', 88, 8, 16, 26)],
    [stand('rack', 12, 62, 96), stand('rack', 118, 62, 96), stand('pallet', 78, 38, 10), hang('lamp', 52, 8, 16, 26), hang('lamp', 124, 8, 16, 26)],
  ],
  workshop: [
    [stand('bench', 40, 80, 30), hang('vice', 56, 70, 18, 12), hang('lamp', 88, 8, 16, 26)],
    [stand('bench', 22, 72, 30), hang('vice', 34, 70, 18, 12), stand('machine', 112, 46, 52), hang('toolwall', 24, 22, 64, 30), hang('lamp', 88, 8, 16, 26)],
    [stand('bench', 14, 66, 30), stand('bench', 98, 66, 30), hang('vice', 26, 70, 18, 12), stand('partsrack', 168, 20, 80), hang('welder', 86, 34, 10, 48), hang('toolwall', 18, 22, 60, 30), hang('lamp', 88, 8, 16, 26)],
  ],
  barracks: [
    [stand('bunk', 18, 70, 46), stand('duffel', 98, 26, 14), stand('bunk', 120, 62, 46), hang('lamp', 88, 8, 16, 26)],
    [stand('bunk', 14, 66, 62), stand('locker', 86, 22, 60), stand('locker', 110, 22, 60), stand('bunk', 136, 50, 62), hang('lamp', 88, 8, 16, 26)],
    [stand('bunk', 10, 60, 62), stand('bunk', 74, 54, 62), stand('bed', 134, 50, 26), stand('smalltable', 140, 24, 18), stand('rug', 60, 70, 4), hang('lamp', 88, 8, 16, 26)],
  ],
  infirmary: [
    [stand('cot', 30, 76, 22), stand('boxes', 124, 34, 22), hang('lamp', 88, 8, 16, 26)],
    [stand('cot', 14, 66, 22), stand('cot', 86, 66, 22), stand('cabinet', 160, 24, 56), hang('lamp', 88, 8, 16, 26)],
    [hang('curtain', 82, 20, 10, 92), stand('cot', 14, 64, 22), stand('cot', 100, 56, 22), stand('medshelf', 160, 26, 70), hang('lamp', 44, 8, 16, 26), hang('lamp', 128, 8, 16, 26)],
  ],
  pantry: [
    [stand('shelf', 40, 70, 56), stand('cans', 120, 30, 14), hang('lamp', 88, 8, 16, 26)],
    [stand('shelf', 18, 70, 70), stand('shelf', 100, 70, 70), stand('jars', 174, 12, 20), hang('lamp', 88, 8, 16, 26)],
    [stand('rack', 10, 64, 96), stand('rack', 80, 64, 96), stand('coldbox', 150, 34, 40), hang('lamp', 88, 8, 16, 26)],
  ],
  watchpost: [
    [stand('ladder', 80, 24, 104), hang('lens', 82, 4, 20, 12), hang('lamp', 130, 8, 16, 26)],
    [stand('ladder', 40, 22, 104), hang('periscope', 96, 0, 18, 90), stand('smalltable', 130, 30, 20), hang('lamp', 150, 8, 16, 26)],
    [stand('ladder', 30, 22, 104), hang('periscope', 92, 0, 20, 92), stand('sandbag', 130, 56, 24), stand('binoculars', 140, 16, 8), hang('lamp', 160, 8, 16, 26)],
  ],
};

/** Props of a module at a level (1..3), with their manifest keys. */
export function roomProps(id: ModuleId, level: number): PropDef[] {
  const lv = Math.max(1, Math.min(3, level));
  return ROOMS[id][lv - 1].map(([shape, x, y, w, h], n) => ({ key: `shelter.prop.${id}.${lv}.${n}`, shape, x, y, w, h }));
}

/** Rooms whose stock dressing is drawn (14c "Dressing" column), with the shape repeated per stage. */
export const DRESSING: Partial<Record<ModuleId, { shape: PropShape; slots: [number, number, number, number][] }>> = {
  // Ammo racks along the back wall of the Command post.
  commandPost: { shape: 'boxes', slots: [[16, 100, 22, 12], [16, 88, 22, 12], [16, 76, 22, 12], [16, 64, 22, 12]] },
  storage: { shape: 'crate', slots: [[78, 86, 26, 26], [104, 92, 20, 20], [82, 64, 22, 22], [104, 72, 20, 20]] },
  infirmary: { shape: 'boxes', slots: [[126, 98, 14, 12], [142, 98, 14, 12], [126, 86, 14, 12], [142, 86, 14, 12]] },
  pantry: { shape: 'cans', slots: [[22, 30, 30, 10], [56, 30, 30, 10], [104, 30, 30, 10], [138, 30, 30, 10]] },
  barracks: { shape: 'duffel', slots: [[24, 54, 20, 10], [128, 54, 20, 10], [50, 54, 20, 10], [150, 54, 20, 10]] },
};

/** Dressing items drawn for a stage 0..4 (one per stage step, so stage 4 shows all four). */
export function dressingProps(id: ModuleId, stage: number): PropDef[] {
  const d = DRESSING[id];
  if (!d) return [];
  return d.slots.slice(0, Math.max(0, Math.min(4, stage))).map(([x, y, w, h]) => ({ key: `shelter.dress.${id}.${stage}`, shape: d.shape, x, y, w, h }));
}

/** Idle animation per module (14d): which light/fx the room runs. */
export const ROOM_IDLE: Record<ModuleId, readonly ('flicker' | 'dust' | 'sparks' | 'steam' | 'glow')[]> = {
  commandPost: ['flicker', 'dust'],
  storage: ['dust'],
  workshop: ['flicker', 'sparks'],
  barracks: ['dust'],
  infirmary: ['flicker'],
  pantry: ['dust', 'steam'],
  watchpost: ['glow'],
};
