import { describe, expect, it } from 'vitest';
import { SIM_CONFIG } from '../src/data/sim';
import { moveTo, devRefillAmmo, setGait } from '../src/sim/commands';
import type { GameEvent } from '../src/sim/events';
import { lastHitTicks } from '../src/sim/events';
import { cardState, commandBarVM, groupLog, queuedOrderCount, type CardInput } from '../src/ui/viewmodels/hudVM';
import { edgeArrow } from '../src/render/edgeMath';
import { makeController } from './helpers';

const TPS = SIM_CONFIG.ticksPerSecond;

function input(over: Partial<CardInput> = {}): CardInput {
  const unit = { ...makeController().world.units[0] };
  return { unit, selected: false, queued: false, fireMode: 'free', gait: 'walk', carrying: false, ticksSinceHit: null, ticksPerSecond: TPS, ...over };
}

describe('squad card view-model', () => {
  it('healthy soldier: full HP, mag pips, fire mode icon, idle', () => {
    const s = cardState(input());
    expect(s.dead).toBe(false);
    expect(s.hpShare).toBe(1);
    expect(s.hpLow).toBe(false);
    expect(s.magPips).toBe(s.spareMags);
    expect(s.icons).toEqual(['fire-free']);
    expect(s.status).toBe('idle');
  });

  it('low HP, low ammo, sneak, carrying and hit flash', () => {
    const base = input();
    const unit = { ...base.unit, hp: base.unit.maxHp * 0.2, ammo: 2, spareMags: 0 };
    const s = cardState({ ...base, unit, gait: 'sneak', carrying: true, ticksSinceHit: 3 });
    expect(s.hpLow).toBe(true);
    expect(s.ammoLow).toBe(true);
    expect(s.icons).toEqual(['sneak', 'carrying', 'fire-free']);
    expect(s.hit).toBe(true);
    expect(cardState({ ...base, ticksSinceHit: TPS * 5 }).hit).toBe(false);
  });

  it('reloading and out of ammo are status icons', () => {
    const base = input();
    expect(cardState({ ...base, unit: { ...base.unit, reloadLeft: 1 } }).icons[0]).toBe('reloading');
    const dry = cardState({ ...base, unit: { ...base.unit, ammo: 0, spareMags: 0 } });
    expect(dry.icons[0]).toBe('noAmmo');
    expect(dry.status).toBe('noAmmo');
  });

  it('KIA: not selectable-looking, no icons, no low warnings', () => {
    const base = input({ selected: true });
    const s = cardState({ ...base, unit: { ...base.unit, hp: 0, diedAt: 10 } });
    expect(s).toMatchObject({ dead: true, selected: false, status: 'dead', icons: [], hpLow: false, ammoLow: false });
  });

  it('caps mag pips and reports the overflow', () => {
    const base = input();
    const s = cardState({ ...base, unit: { ...base.unit, spareMags: 9 } });
    expect(s.magPips).toBe(6);
    expect(s.magOverflow).toBe(3);
  });

  it('queued order wins over other statuses', () => {
    expect(cardState(input({ queued: true })).status).toBe('queued');
  });
});

describe('command bar view-model', () => {
  const units = makeController().world.units;
  const medic = units.find((u) => u.roleId === 'medic')!;
  const assault = units.find((u) => u.roleId === 'assault')!;
  const ids = (g: ReturnType<typeof commandBarVM>) => g.map((x) => `${x.id}:${x.buttons.map((b) => b.id).join(',')}`);

  it('shows nothing without a selection', () => {
    expect(commandBarVM({ selected: [], medkits: 3, canHeal: false })).toEqual([]);
  });

  it('one soldier: stance and movement, no formation, no heal without a medic', () => {
    expect(ids(commandBarVM({ selected: [assault], medkits: 3, canHeal: false }))).toEqual(['stance:hold,fire', 'movement:gait']);
  });

  it('group with a medic: formation and heal (disabled until someone is wounded)', () => {
    const g = commandBarVM({ selected: [assault, medic], medkits: 3, canHeal: false });
    expect(ids(g)).toEqual(['stance:hold,fire', 'movement:gait,formation', 'actions:heal']);
    expect(g[2].buttons[0].enabled).toBe(false);
  });

  it('no heal when the run has no medkits left', () => {
    expect(ids(commandBarVM({ selected: [medic, assault], medkits: 0, canHeal: true }))).not.toContain('actions:heal');
  });
});

describe('queued orders and log grouping', () => {
  it('counts player orders, not dev commands', () => {
    expect(queuedOrderCount([moveTo([1], { x: 1, y: 1 }), setGait([1], 'sneak'), devRefillAmmo([1])])).toBe(2);
  });

  it('merges repeated lines, drops old ones, limits the count', () => {
    const ev = (seq: number, tick: number, type: GameEvent['type'], unitId = 1): GameEvent => ({ seq, tick, type, unitId });
    const events = [ev(0, 0, 'Contact'), ev(1, 100, 'SoldierHit'), ev(2, 101, 'SoldierHit'), ev(3, 102, 'SoldierHit'), ev(4, 103, 'SoldierHit', 2), ev(5, 104, 'Healed')];
    const text = (e: GameEvent) => `${e.type}#${e.unitId}`;
    const lines = groupLog(events, text, { tick: 110, maxAgeTicks: 50, limit: 4 });
    expect(lines.map((l) => [l.text, l.count])).toEqual([['SoldierHit#1', 3], ['SoldierHit#2', 1], ['Healed#1', 1]]);
    expect(lines[0].key).toBe(3);
    expect(groupLog(events, text, { tick: 110, maxAgeTicks: null, limit: 2 }).map((l) => l.text)).toEqual(['SoldierHit#2', 'Healed#1']);
  });

  it('last hit tick per soldier', () => {
    const m = lastHitTicks([{ seq: 0, tick: 5, type: 'SoldierHit', unitId: 1 }, { seq: 1, tick: 9, type: 'SoldierHit', unitId: 1 }]);
    expect(m.get(1)).toBe(9);
  });
});

describe('pause order editing', () => {
  it('cancelPending removes one queued order, clearPending removes all', () => {
    const c = makeController();
    c.togglePause();
    c.issue(moveTo([c.world.units[0].id], { x: 2, y: 2 }));
    c.issue(moveTo([c.world.units[1].id], { x: 3, y: 3 }));
    c.cancelPending(0);
    expect(c.pendingCommands).toHaveLength(1);
    expect(c.clearPending()).toBe(1);
    expect(c.pendingCommands).toHaveLength(0);
  });
});

describe('edge arrows', () => {
  const view = { x0: 0, y0: 0, x1: 100, y1: 50 };
  it('none for a target on screen', () => {
    expect(edgeArrow(view, { x: 10, y: 10 })).toBeNull();
  });
  it('clamps to the border toward the target', () => {
    const a = edgeArrow(view, { x: 250, y: 25 })!;
    expect(a.x).toBeCloseTo(100);
    expect(a.y).toBeCloseTo(25);
    expect(a.angle).toBeCloseTo(0);
    const b = edgeArrow(view, { x: 50, y: -100 })!;
    expect(b.y).toBeCloseTo(0);
  });
});
