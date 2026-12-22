import Phaser from 'phaser';
import { UNIT_ART, UNIT_KIND_DEFS } from '../../data/units/unitKinds';
import { type Combatant, type Unit, type Zombie, isAlive } from '../../sim/unit';
import type { Vec2 } from '../../sim/types';
import type { World } from '../../sim/world';
import { LAYER } from '../art/layers';
import type { UnitArt } from '../art/unitArt';
import { RENDER_CONFIG } from '../config';
import { markerStyle } from '../displayPrefs';
import { type AnimPick, pickClip } from './animator';
import type { UnitAppearance } from './appearance';
import { motionOffset } from './motion';

const T = RENDER_CONFIG.tileSize;

interface Track {
  tick: number;
  pos: Vec2;
  prev: Vec2 | undefined;
}

export interface BodyLookup {
  soldier(u: Unit): UnitAppearance;
  zombie(z: Zombie): UnitAppearance;
}

/**
 * Soldier and zombie bodies as pooled sprites (TASK 10c): animated from sim state, rotated to facing,
 * depth-sorted by y inside the units layer, culled outside the camera. Corpses sit below the living;
 * at most UNIT_ART.maxCorpses are kept (the oldest fade out, their stain decal stays).
 */
export class UnitBodyView {
  private readonly sprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly tracks = new Map<number, Track>();
  /** Last pick per unit (overlays and the unit board read it). */
  readonly picks = new Map<number, AnimPick>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly art: UnitArt,
    private readonly looks: BodyLookup,
  ) {}

  draw(world: World, visibleZombies: ReadonlySet<number>, view: { x: number; y: number; w: number; h: number }, ticksPerSecond: number): void {
    const used = new Set<number>();
    const mapH = world.map.height;
    const margin = 2 * T;
    const inView = (p: Vec2) => p.x * T > view.x - margin && p.x * T < view.x + view.w + margin && p.y * T > view.y - margin && p.y * T < view.y + view.h + margin;
    const corpses = [...world.units, ...world.zombies].filter((c) => !isAlive(c)).sort((a, b) => (b.diedAt ?? 0) - (a.diedAt ?? 0));
    const keptCorpses = new Set(corpses.slice(0, UNIT_ART.maxCorpses).map((c) => c.id));
    const ms = markerStyle();
    const each = (c: Unit | Zombie, kind: 'soldier' | 'zombie') => {
      const track = this.track(c, world.tick);
      if (!isAlive(c) && !keptCorpses.has(c.id)) return;
      if (kind === 'zombie' && isAlive(c) && !visibleZombies.has(c.id)) return;
      if (!inView(c.pos)) return;
      const app = kind === 'soldier' ? this.looks.soldier(c as Unit) : this.looks.zombie(c as Zombie);
      const runs = UNIT_KIND_DEFS[app.kind].runs;
      const ctx = { tick: world.tick, ticksPerSecond, clips: this.art.clips(app.kind), directions: this.art.directions(app.kind) };
      const pick = pickClip(c, kind, ctx, track.prev, runs);
      this.picks.set(c.id, pick);
      const f = this.art.frame(app, pick);
      const img = this.sprite(c.id);
      img.setTexture(f.key, f.frame);
      const off = f.procedural ? motionOffset(pick, c.facing) : { dx: 0, dy: 0, scale: 1, alpha: 1 };
      const sneak = kind === 'soldier' && isAlive(c) && (c as Unit).gait === 'sneak';
      img
        .setPosition((c.pos.x + off.dx) * T, (c.pos.y + off.dy) * T)
        .setRotation(pick.rotation)
        .setScale(f.scale * off.scale * (app.scale ?? 1) * (sneak ? RENDER_CONFIG.sneakScale : 1) * ms.scale)
        .setAlpha(isAlive(c) ? off.alpha : Math.min(off.alpha, UNIT_ART.corpseAlpha))
        .setDepth(isAlive(c) ? LAYER.units + (c.pos.y / mapH) * 0.05 : LAYER.stains + 0.5)
        .setVisible(true);
      if (pick.hit) img.setTintFill(0xf4eee0);
      else if (sneak) img.setTint(0xa8a8a8);
      else img.clearTint();
      used.add(c.id);
    };
    for (const u of world.units) each(u, 'soldier');
    for (const z of world.zombies) each(z, 'zombie');
    for (const [id, img] of this.sprites) if (!used.has(id)) img.setVisible(false);
  }

  /** Position at the previous sim tick (so "moving" is per tick, not per frame). */
  private track(c: Combatant, tick: number): Track {
    let t = this.tracks.get(c.id);
    if (!t) {
      t = { tick, pos: { ...c.pos }, prev: undefined };
      this.tracks.set(c.id, t);
    } else if (t.tick !== tick) {
      t.prev = t.pos;
      t.pos = { ...c.pos };
      t.tick = tick;
    }
    return t;
  }

  private sprite(id: number): Phaser.GameObjects.Image {
    let img = this.sprites.get(id);
    if (!img) {
      img = this.scene.add.image(0, 0, '__DEFAULT');
      this.sprites.set(id, img);
    }
    return img;
  }
}

