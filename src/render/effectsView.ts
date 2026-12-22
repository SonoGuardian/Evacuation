import { DISPLAY_PREFS } from './displayPrefs';
import Phaser from 'phaser';
import { type Combatant, isAlive } from '../sim/unit';
import type { World } from '../sim/world';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { PALETTE, ZOMBIE_STYLES } from './palette';
import { LAYER } from './art/layers';

const T = RENDER_CONFIG.tileSize;

/** Tracers and health bars. Purely cosmetic; reads the sim's short shot log. */
export class EffectsView {
  private readonly tracers: Phaser.GameObjects.Graphics;
  private readonly bars: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.tracers = scene.add.graphics().setDepth(LAYER.effects);
    this.bars = scene.add.graphics().setDepth(LAYER.overlays);
  }

  draw(world: World, visibleZombies: ReadonlySet<number>): void {
    this.drawTracers(world);
    const b = this.bars;
    b.clear();
    for (const u of world.units) if (isAlive(u)) this.bar(u, PALETTE.hpSquad, RENDER_CONFIG.unitRadius);
    for (const z of world.zombies) {
      if (isAlive(z) && z.hp < z.maxHp && visibleZombies.has(z.id)) this.bar(z, PALETTE.hpZombie, ZOMBIE_STYLES[z.type].radius);
    }
  }

  private drawTracers(world: World): void {
    const g = this.tracers;
    g.clear();
    // Gunshot noise: one faint ring at the hearing radius, fading out. Shows how far shots carry.
    for (const n of DISPLAY_PREFS.noiseRings ? world.noises : []) {
      if (n.kind !== 'shot') continue; // footsteps are not drawn (clutter)
      const age = (world.tick - n.tick) / RENDER_CONFIG.noiseRingTicks;
      if (age >= 1) continue;
      const p = tileToWorld(n.pos);
      g.lineStyle(1, PALETTE.noise, 0.12 * (1 - age)).strokeCircle(p.x, p.y, n.radius * T * (0.6 + 0.4 * age));
    }
    for (const s of world.shots) {
      const age = world.tick - s.tick;
      if (age >= RENDER_CONFIG.tracerTicks) continue;
      const alpha = 0.8 * (1 - age / RENDER_CONFIG.tracerTicks);
      const a = tileToWorld(s.from);
      let b = tileToWorld(s.to);
      if (!s.hit) b = missPoint(a, b, s.tick * 7919 + s.shooterId * 104729);
      g.lineStyle(1.5, PALETTE.tracer, alpha).lineBetween(a.x, a.y, b.x, b.y);
    }
  }

  private bar(c: Combatant, color: number, radiusTiles: number): void {
    const p = tileToWorld(c.pos);
    const w = T * 0.8;
    const h = 4;
    const x = p.x - w / 2;
    const y = p.y - radiusTiles * T - 9;
    const frac = Math.max(0, c.hp / c.maxHp);
    this.bars.fillStyle(PALETTE.hpBack, 0.85).fillRect(x - 1, y - 1, w + 2, h + 2);
    this.bars.fillStyle(color).fillRect(x, y, w * frac, h);
  }
}

/** A miss flies past the target: extend the line and nudge it sideways (deterministic per shot). */
function missPoint(a: { x: number; y: number }, b: { x: number; y: number }, seed: number) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const side = ((seed % 1000) / 1000 - 0.5) * T * 1.2;
  const over = T * 1.5;
  return {
    x: b.x + (dx / len) * over - (dy / len) * side,
    y: b.y + (dy / len) * over + (dx / len) * side,
  };
}
