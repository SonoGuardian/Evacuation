import { BARK_RULES, BARKS, type BarkCategory, type BarkKind, type BarkSetting } from '../../data/barks';
import type { Bearing } from '../../data/events';
import { t } from '../../i18n/en';
import type { GameEvent } from '../../sim/events';

/** A soldier as the bark layer sees it (no sim objects). */
export interface BarkSoldier {
  id: number;
  callsign: string;
  alive: boolean;
  x: number;
  y: number;
}

/** One line to show. */
export interface BarkLine {
  unitId: number;
  kind: BarkKind;
  key: string;
  text: string;
  priority: number;
  category: BarkCategory;
  /** Event tick (variant choice, cooldowns). */
  tick: number;
}

export interface BarkContext {
  tick: number;
  ticksPerSecond: number;
  setting: BarkSetting;
  soldiers: readonly BarkSoldier[];
  /** Last bark tick per soldier. */
  lastBark: ReadonlyMap<number, number>;
  /** Last tick per `${unitId}|${kind}`. */
  lastKind: ReadonlyMap<string, number>;
}

/** FNV-1a over the parts: deterministic variant choice (never Math.random). */
export function barkHash(...parts: readonly (string | number)[]): number {
  let h = 0x811c9dc5;
  const text = parts.join('|');
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Which bark kind an event asks for (params decide for orders and searches), or null. */
export function barkKindOf(e: GameEvent): BarkKind | null {
  switch (e.type) {
    case 'CommandApplied': {
      const k = e.params?.kind;
      return k === 'move' || k === 'focus' || k === 'hold' || k === 'sneak' ? k : null;
    }
    case 'SearchDone':
      return e.params?.found ? 'searchFound' : 'searchEmpty';
    case 'Contact':
    case 'SoldierHit':
    case 'SoldierDown':
    case 'OutOfAmmo':
    case 'LowAmmo':
    case 'ObjectiveReady':
    case 'NoiseBurst':
    case 'ReloadStart':
    case 'ItemPickedUp':
      return e.type;
    default:
      return null;
  }
}

/** The soldier who speaks: the event's soldier; for a death the nearest living one in range. */
function speaker(e: GameEvent, kind: BarkKind, ctx: BarkContext): BarkSoldier | null {
  if (kind === 'SoldierDown') {
    const victim = ctx.soldiers.find((s) => s.id === (e.params?.victimId ?? e.unitId));
    if (!victim) return null;
    let best: BarkSoldier | null = null;
    let bestD = BARK_RULES.downCallRange ** 2;
    for (const s of ctx.soldiers) {
      if (!s.alive || s.id === victim.id) continue;
      const d = (s.x - victim.x) ** 2 + (s.y - victim.y) ** 2;
      if (d <= bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }
  if (kind === 'ObjectiveReady' && e.unitId === undefined) return ctx.soldiers.find((s) => s.alive) ?? null;
  const s = ctx.soldiers.find((x) => x.id === e.unitId);
  return s && s.alive ? s : null;
}

/** Line text with `{dir}` filled. */
export function barkText(key: string, e: GameEvent): string {
  const raw = t.barks.lines[key] ?? '';
  const b = e.params?.bearing as Bearing | undefined;
  return raw.replace('{dir}', b ? t.barks.dir[b] : t.barks.dir.N);
}

/**
 * Pick a bark for one event (TASK 12b), or null: settings filter, quiet start, dead soldiers,
 * per-soldier cooldown (high priorities ignore it) and the same-kind repeat rule.
 * The global bubble cap is applied by the BarkDirector.
 */
export function selectBark(e: GameEvent, ctx: BarkContext): BarkLine | null {
  if (ctx.setting === 'off') return null;
  const kind = barkKindOf(e);
  if (!kind) return null;
  const def = BARKS[kind];
  if (ctx.setting === 'important' && def.category !== 'important') return null;
  const tps = ctx.ticksPerSecond;
  if (e.tick < BARK_RULES.quietStartSeconds * tps) return null;
  const who = speaker(e, kind, ctx);
  if (!who) return null;
  const last = ctx.lastBark.get(who.id);
  if (def.priority < BARK_RULES.cooldownBypassPriority && last !== undefined && e.tick - last < BARK_RULES.unitCooldownSeconds * tps) return null;
  const lastSame = ctx.lastKind.get(`${who.id}|${kind}`);
  if (lastSame !== undefined && e.tick - lastSame < BARK_RULES.sameKindSeconds * tps) return null;
  const key = def.keys[barkHash(who.id, e.tick, kind) % def.keys.length];
  return { unitId: who.id, kind, key, text: barkText(key, e), priority: def.priority, category: def.category, tick: e.tick };
}
