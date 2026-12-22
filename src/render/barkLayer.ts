import type Phaser from 'phaser';
import { BARKS, type BarkKind } from '../data/barks';
import { BEARINGS } from '../data/events';
import type { Selection } from '../input/selection';
import type { ViewRequests } from '../input/viewRequests';
import type { GameEvent } from '../sim/events';
import { isAlive } from '../sim/unit';
import { soldierOf, type World } from '../sim/world';
import { BarkDirector } from '../ui/barks/barkDirector';
import { layoutBubbles } from '../ui/barks/bubbleLayout';
import { type BarkSoldier, barkHash, barkText } from '../ui/barks/selectBark';
import { BarkView } from './barkView';
import { DISPLAY_PREFS } from './displayPrefs';

/** Voice lines kept for the event log. */
const VOICE_KEEP = 40;
/** Bark kinds "Spam events" draws from, with the event that asks for each. */
const SPAM: readonly { type: GameEvent['type']; params?: GameEvent['params'] }[] = [
  { type: 'Contact', params: { bearing: 'N' } },
  { type: 'SoldierHit' },
  { type: 'ReloadStart' },
  { type: 'CommandApplied', params: { kind: 'move' } },
  { type: 'SearchDone', params: { found: 1 } },
  { type: 'NoiseBurst' },
  { type: 'LowAmmo' },
];

/**
 * Glue between the sim event stream and the bark bubbles (TASK 12c): one director per mission,
 * fed every frame; important lines go to the event log through ViewRequests. Never touches the sim.
 */
export class BarkLayer {
  private readonly director: BarkDirector;
  private readonly view: BarkView;
  private voiceId = 0;

  constructor(scene: Phaser.Scene, private readonly tps: number) {
    this.director = new BarkDirector(tps);
    this.view = new BarkView(scene);
  }

  update(world: World, selection: Selection, req: ViewRequests, zoom: number, color: number | null): void {
    const soldiers: BarkSoldier[] = world.units.map((u) => ({ id: u.id, callsign: soldierOf(world, u)?.callsign ?? '', alive: isAlive(u), x: u.pos.x, y: u.pos.y }));
    const setting = DISPLAY_PREFS.barks;
    if (req.devBark) this.devBark(req.devBark, world, selection, soldiers);
    req.devBark = null;
    if (req.devSpam > 0) this.director.inject(spam(req.devSpam, world.tick, soldiers), world.tick, soldiers, 'all');
    req.devSpam = 0;
    const bubbles = this.director.update(world.events, world.tick, soldiers, setting);
    for (const line of this.director.takeLogged()) {
      if (!DISPLAY_PREFS.barkLog) continue;
      const who = soldiers.find((s) => s.id === line.unitId);
      req.voices.push({ id: this.voiceId++, tick: line.tick, text: who ? `${who.callsign}: ${line.text}` : line.text });
    }
    if (req.voices.length > VOICE_KEEP) req.voices.splice(0, req.voices.length - VOICE_KEEP);
    const pos = (id: number) => {
      const s = soldiers.find((x) => x.id === id);
      return s ? { x: s.x, y: s.y, callsign: s.callsign } : null;
    };
    this.view.draw(layoutBubbles(bubbles, pos, selection.selected, world.tick, this.tps, DISPLAY_PREFS.reduceMotion), zoom, color);
  }

  private devBark(kind: BarkKind, world: World, selection: Selection, soldiers: readonly BarkSoldier[]): void {
    const id = [...selection.selected][0] ?? soldiers.find((s) => s.alive)?.id;
    if (id === undefined) return;
    const def = BARKS[kind];
    const key = def.keys[barkHash(id, world.tick, kind) % def.keys.length];
    const e: GameEvent = { seq: -1, tick: world.tick, type: 'Contact', unitId: id, params: { bearing: 'NE' } };
    this.director.force({ unitId: id, kind, key, text: barkText(key, e), priority: def.priority, category: def.category, tick: world.tick });
  }
}

/** Made-up bark events for every living soldier (dev "Spam events"), deterministic per tick. */
function spam(n: number, tick: number, soldiers: readonly BarkSoldier[]): GameEvent[] {
  const alive = soldiers.filter((s) => s.alive);
  if (!alive.length) return [];
  return Array.from({ length: n }, (_, i) => {
    const pick = SPAM[barkHash(tick, i) % SPAM.length];
    const s = alive[i % alive.length];
    const params = pick.type === 'Contact' ? { bearing: BEARINGS[barkHash(i, tick) % BEARINGS.length] } : pick.params;
    return { seq: -1, tick, type: pick.type, unitId: s.id, params };
  });
}
