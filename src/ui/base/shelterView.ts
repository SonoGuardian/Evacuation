import { MODULES, OPTIONAL_MODULES, type ModuleId } from '../../data/modules';
import { RECIPES } from '../../data/recipes';
import { RESOURCES, type ResourceId } from '../../data/resources';
import { FILL_STAGES, MAX_BADGES, MAX_BUNKS, NEAR_CAP_SHARE, SHELTER_LAYOUT, type ShelterLayout } from '../../data/shelterLayout';
import { canAfford, nextLevelCost, nextSlotCost } from '../../sim/base/actions';
import { candidateCount, squadSizeCap, stockCaps } from '../../sim/base/effects';
import type { BaseState } from '../../sim/base/types';
import { Rng } from '../../sim/rng';
import { deriveSeed } from '../../sim/run/seed';
import { recipeRows } from '../viewmodels/shelterVM';

/**
 * Shelter view-model (TASK 14a): everything the cross-section scene draws, from the base alone plus a
 * little UI context. Pure and deterministic: the scene never reads BaseState itself.
 */
export type CellState = 'core' | 'built' | 'empty' | 'locked';
export type BadgeId = 'upgradeAffordable' | 'storageNearCap' | 'craftAvailable' | 'draftReady' | 'newlyBuilt' | 'needsPlacement';
export type FigureActivity = 'bunk' | 'bench' | 'rest' | 'map' | 'crates' | 'walk';
export type TimeOfDay = 'day' | 'dusk' | 'night';
export type Weather = 'clear' | 'fog' | 'rain';

export interface CellView {
  cellId: string;
  col: number;
  row: number;
  state: CellState;
  moduleId?: ModuleId;
  level?: number;
  /** Badges in priority order, at most MAX_BADGES. */
  badges: BadgeId[];
  /** Stock dressing stage 0..4 (rooms that show stock). */
  fill?: number;
  /** Workshop with something to craft: sparks. */
  working?: boolean;
  /** Locked: the next cell to dig out (brighter, shows the EP cost). */
  next?: boolean;
}

export interface ShelterView {
  cols: number;
  rows: number;
  hatchCol: number;
  cells: CellView[];
  surface: { time: TimeOfDay; weather: Weather };
  figures: { id: number; cellId: string; activity: FigureActivity }[];
  /** The next locked cell's dig-out hint; null when every slot is open. */
  expansion: { cellId: string; epCost: number; canAfford: boolean } | null;
  /** Bunks in use in the Barracks (squad size). */
  bunks: number;
}

/** UI-side memory the view needs (kept in prefs, never in the base). */
export interface ShelterViewCtx {
  /** Modules built or upgraded since their cell was last opened. */
  newlyBuilt?: readonly ModuleId[];
  /** runsStarted when the draft was last looked at (null = never). */
  draftSeenAt?: number | null;
  /** Cosmetic overrides (dev menu / fixtures). */
  time?: TimeOfDay;
  weather?: Weather;
}

const BADGE_ORDER: readonly BadgeId[] = ['newlyBuilt', 'storageNearCap', 'upgradeAffordable', 'craftAvailable', 'draftReady', 'needsPlacement'];
const TIMES: readonly TimeOfDay[] = ['day', 'dusk', 'night'];
const WEATHER: readonly Weather[] = ['clear', 'clear', 'fog', 'rain'];
const ACTIVITY: Partial<Record<ModuleId, FigureActivity>> = { barracks: 'bunk', workshop: 'bench', infirmary: 'rest', commandPost: 'map', storage: 'crates' };

/** Stage 0..4 for a share of a cap. Never NaN: a zero cap reads as empty. */
export function fillStage(amount: number, cap: number): number {
  const share = cap > 0 && Number.isFinite(amount) ? Math.max(0, amount) / cap : 0;
  const i = FILL_STAGES.findIndex((limit) => share <= limit);
  return i < 0 ? FILL_STAGES.length : i;
}

function shareOf(base: BaseState, ids: readonly ResourceId[], byWeight = false): [number, number] {
  const caps = stockCaps(base);
  let have = 0;
  let cap = 0;
  for (const r of RESOURCES) {
    if (!ids.includes(r.id)) continue;
    const w = byWeight ? r.weightKg : 1;
    have += Math.min(base.stock[r.id], caps[r.id]) * w;
    cap += caps[r.id] * w;
  }
  return [have, cap];
}

const AMMO: readonly ResourceId[] = ['ammo.rifle', 'ammo.dmr', 'ammo.pdw'];

function dressing(base: BaseState, id: ModuleId): number | undefined {
  switch (id) {
    case 'storage':
      return fillStage(...shareOf(base, RESOURCES.map((r) => r.id), true));
    case 'pantry':
      return fillStage(...shareOf(base, ['rations']));
    case 'commandPost':
      return fillStage(...shareOf(base, AMMO));
    case 'infirmary':
      return fillStage(...shareOf(base, ['medkit']));
    case 'barracks':
      return fillStage(squadSizeCap(base), MAX_BUNKS);
    default:
      return undefined;
  }
}

function canCraft(base: BaseState): boolean {
  const workshopRecipes = new Set(RECIPES.filter((r) => r.tier > 0).map((r) => r.id));
  return recipeRows(base, (id) => id).some((r) => workshopRecipes.has(r.id) && r.block === null);
}

function nearCap(base: BaseState): boolean {
  const caps = stockCaps(base);
  return RESOURCES.some((r) => caps[r.id] > 0 && base.stock[r.id] >= caps[r.id] * NEAR_CAP_SHARE);
}

function anyBuildAffordable(base: BaseState): boolean {
  return OPTIONAL_MODULES.some((id) => !base.modules.some((m) => m.id === id) && canAfford(base.stock, MODULES[id].cost[0]));
}

export function buildShelterView(base: BaseState, ctx: ShelterViewCtx = {}, layout: ShelterLayout = SHELTER_LAYOUT): ShelterView {
  const nextCost = nextSlotCost(base);
  const nextIndex = base.slots;
  const placeable = anyBuildAffordable(base);
  const cells = layout.cells.map((c): CellView => {
    const at = { cellId: c.id, col: c.col, row: c.row, badges: [] as BadgeId[] };
    const mod = c.kind === 'core' ? base.modules.find((m) => m.id === c.coreModule) : base.modules.find((m) => m.slot === (c.slotIndex ?? -1) + 1);
    if (c.kind === 'slot' && (c.slotIndex ?? 0) >= base.slots) return { ...at, state: 'locked', next: c.slotIndex === nextIndex && nextCost !== null };
    if (!mod) return { ...at, state: 'empty', badges: placeable ? ['needsPlacement'] : [] };
    const badges = new Set<BadgeId>();
    if (ctx.newlyBuilt?.includes(mod.id)) badges.add('newlyBuilt');
    const up = nextLevelCost(base, mod.id);
    if (up && canAfford(base.stock, up)) badges.add('upgradeAffordable');
    if (mod.id === 'storage' && nearCap(base)) badges.add('storageNearCap');
    const working = mod.id === 'workshop' && canCraft(base);
    if (working) badges.add('craftAvailable');
    if (mod.id === 'barracks' && candidateCount(base) > 0 && ctx.draftSeenAt !== base.stats.runsStarted) badges.add('draftReady');
    return {
      ...at,
      state: c.kind === 'core' ? 'core' : 'built',
      moduleId: mod.id,
      level: mod.level,
      badges: BADGE_ORDER.filter((b) => badges.has(b)).slice(0, MAX_BADGES),
      fill: dressing(base, mod.id),
      working,
    };
  });
  const nextCell = layout.cells.find((c) => c.kind === 'slot' && c.slotIndex === nextIndex);
  return {
    cols: layout.grid.cols,
    rows: layout.grid.rows,
    hatchCol: layout.surface.hatchCol,
    cells,
    surface: surfaceOf(base, ctx),
    figures: figuresOf(base, cells),
    expansion: nextCell && nextCost !== null ? { cellId: nextCell.id, epCost: nextCost, canAfford: base.expansionPoints >= nextCost } : null,
    bunks: squadSizeCap(base),
  };
}

/** Time of day and weather: cosmetic, from the seed and the run count (changes between expeditions). */
export function surfaceOf(base: Pick<BaseState, 'seed' | 'stats'>, ctx: ShelterViewCtx = {}): ShelterView['surface'] {
  const rng = new Rng(deriveSeed(base.seed, 'shelter-fx', 'surface', base.stats.runsStarted));
  const time = rng.pick(TIMES);
  const weather = rng.pick(WEATHER);
  return { time: ctx.time ?? time, weather: ctx.weather ?? weather };
}

/** Anonymous figures (squad size), one per room activity; the rest walk the corridors. */
export function figuresOf(base: BaseState, cells: readonly CellView[]): ShelterView['figures'] {
  const rng = new Rng(deriveSeed(base.seed, 'shelter-fx', 'figures', base.stats.runsStarted));
  const rooms = cells.filter((c) => c.moduleId && ACTIVITY[c.moduleId]);
  for (let i = rooms.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [rooms[i], rooms[j]] = [rooms[j], rooms[i]];
  }
  const walkable = cells.filter((c) => c.state !== 'locked');
  const out: ShelterView['figures'] = [];
  const count = squadSizeCap(base);
  for (let i = 0; i < count; i++) {
    const room = rooms[i];
    if (room?.moduleId) out.push({ id: i, cellId: room.cellId, activity: ACTIVITY[room.moduleId] as FigureActivity });
    else {
      const free = walkable.filter((c) => !out.some((f) => f.cellId === c.cellId && f.activity === 'walk'));
      const cell = free.length ? free[rng.int(0, free.length - 1)] : walkable[0];
      if (cell) out.push({ id: i, cellId: cell.cellId, activity: 'walk' });
    }
  }
  return out;
}
