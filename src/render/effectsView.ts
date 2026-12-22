import { DISPLAY_PREFS } from './displayPrefs';
import Phaser from 'phaser';
import { type Combatant, isAlive } from '../sim/unit';
import type { World } from '../sim/world';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { PALETTE, ZOMBIE_STYLES } from './palette';
import { LAYER } from './art/layers';
import { muzzleOffset } from './units/poses';
import type { ArtLibrary } from './art/library';
import { EFFECTS, FOG, MARKER_COLORS } from '../data/visuals';
import { SIM_CONFIG } from '../data/sim';
import { FxPool } from './fxPool';

const T = RENDER_CONFIG.tileSize;
const TRANSIENT_CAP = 48;
const LIGHT_KEY = 'fx:light';

/**
 * Effects (TASK 9e): muzzle flashes, tracers, impacts, hit flashes, death stains (fade over 20 s, at
 * most 40) and door dust, plus noise rings and health bars. No screen shake. Purely cosmetic; reads
 * the sim's short shot log and state, keyed to sim ticks so the pause freezes them.
 */
export class EffectsView {
  private readonly tracers: Phaser.GameObjects.Graphics;
  private readonly bars: Phaser.GameObjects.Graphics;
  private readonly flashes: FxPool;
  private readonly stains: FxPool;
  private readonly lights: FxPool;
  private lastShotTick = -1;
  private readonly dead = new Set<string>();
  /** Zombie ids hit in the last few ticks (ZombieView draws a brief light flash). */
  readonly hitFlash = new Set<number>();

  constructor(scene: Phaser.Scene, private readonly lib: ArtLibrary) {
    this.tracers = scene.add.graphics().setDepth(LAYER.effects);
    this.bars = scene.add.graphics().setDepth(LAYER.overlays);
    this.flashes = new FxPool(scene, LAYER.effects, TRANSIENT_CAP);
    this.stains = new FxPool(scene, LAYER.stains - 0.1, EFFECTS.maxStains);
    this.lights = new FxPool(scene, LAYER.effects - 0.1, 16, Phaser.BlendModes.ADD);
    if (!scene.textures.exists(LIGHT_KEY)) {
      const tex = scene.textures.createCanvas(LIGHT_KEY, 64, 64)!;
      const c = tex.getContext();
      const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255,226,170,1)');
      grad.addColorStop(1, 'rgba(255,226,170,0)');
      c.fillStyle = grad;
      c.fillRect(0, 0, 64, 64);
      tex.refresh();
    }
  }

  /** Dust where a door was just seen opening. */
  doorDust(world: World, tiles: readonly number[]): void {
    for (const i of tiles) {
      const x = (i % world.map.width) + 0.5;
      const y = Math.floor(i / world.map.width) + 0.5;
      this.flashes.spawn(this.lib.key('effect.dust'), x * T, y * T, T * 1.2, world.tick, EFFECTS.dustTicks, { alpha: 0.8 });
    }
  }

  draw(world: World, visibleZombies: ReadonlySet<number>): void {
    this.spawnShotFx(world, visibleZombies);
    this.spawnStains(world);
    this.flashes.update(world.tick);
    this.stains.update(world.tick);
    this.lights.update(world.tick);
    this.drawTracers(world);
    const b = this.bars;
    b.clear();
    for (const u of world.units) if (isAlive(u)) this.bar(u, PALETTE.hpSquad, RENDER_CONFIG.unitRadius);
    for (const z of world.zombies) {
      if (isAlive(z) && z.hp < z.maxHp && visibleZombies.has(z.id)) this.bar(z, PALETTE.hpZombie, ZOMBIE_STYLES[z.type].radius);
    }
  }

  private spawnShotFx(world: World, visible: ReadonlySet<number>): void {
    this.hitFlash.clear();
    for (const s of world.shots) {
      if (s.hit && world.tick - s.tick <= EFFECTS.hitFlashTicks) this.hitFlash.add(s.targetId);
      if (s.tick <= this.lastShotTick) continue;
      const a = muzzle(world, s);
      let b = tileToWorld(s.to);
      if (!s.hit) b = missPoint(a, b, s.tick * 7919 + s.shooterId * 104729);
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      const v = (s.tick + s.shooterId) % 3;
      // A shot briefly lights the ground around the shooter (TASK 9f).
      this.lights.spawn(LIGHT_KEY, a.x, a.y, FOG.shotLight.radius * 2 * T, s.tick, FOG.shotLight.ticks, { alpha: FOG.shotLight.alpha });
      this.flashes.spawn(this.lib.key('effect.muzzle', v), a.x + Math.cos((angle * Math.PI) / 180) * T * 0.12, a.y + Math.sin((angle * Math.PI) / 180) * T * 0.12, T * 0.7, s.tick, EFFECTS.muzzleTicks, { angle });
      if (s.hit ? visible.has(s.targetId) : true) this.flashes.spawn(this.lib.key('effect.impact', s.hit ? 0 : 1), b.x, b.y, T * 0.6, s.tick, EFFECTS.impactTicks, { angle: v * 40 });
    }
    for (const s of world.shots) this.lastShotTick = Math.max(this.lastShotTick, s.tick);
  }

  /** A stain decal when a body is first seen dead; it fades over EFFECTS.stainFadeSeconds. */
  private spawnStains(world: World): void {
    const life = EFFECTS.stainFadeSeconds * SIM_CONFIG.ticksPerSecond;
    const all: [string, Combatant][] = [...world.zombies.map((z) => [`z${z.id}`, z] as [string, Combatant]), ...world.units.map((u) => [`u${u.id}`, u] as [string, Combatant])];
    for (const [key, c] of all) {
      if (isAlive(c) || this.dead.has(key)) continue;
      this.dead.add(key);
      const p = tileToWorld(c.pos);
      this.stains.spawn(this.lib.key('effect.stain', key.length + c.id), p.x, p.y + 2, T * 1.3, world.tick, life, { angle: (c.id * 67) % 360, alpha: 0.9 });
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
      g.lineStyle(1.5, MARKER_COLORS.danger, 0.22 * (1 - age)).strokeCircle(p.x, p.y, n.radius * T * (0.6 + 0.4 * age));
    }
    for (const s of world.shots) {
      const age = world.tick - s.tick;
      if (age >= RENDER_CONFIG.tracerTicks) continue;
      const alpha = 0.8 * (1 - age / RENDER_CONFIG.tracerTicks);
      const a = muzzle(world, s);
      let b = tileToWorld(s.to);
      if (!s.hit) b = missPoint(a, b, s.tick * 7919 + s.shooterId * 104729);
      g.lineStyle(3, MARKER_COLORS.dark, alpha * 0.35).lineBetween(a.x, a.y, b.x, b.y);
      g.lineStyle(1.2, PALETTE.tracer, alpha).lineBetween(a.x, a.y, b.x, b.y);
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

/** Tracer and flash origin: the shooter's weapon tip (TASK 10d), in world px. */
function muzzle(world: World, s: World['shots'][number]): { x: number; y: number } {
  const shooter = world.units.find((u) => u.id === s.shooterId);
  const angle = Math.atan2(s.to.y - s.from.y, s.to.x - s.from.x);
  const off = shooter ? muzzleOffset(shooter.weaponId, angle) : { dx: 0, dy: 0 };
  return tileToWorld({ x: s.from.x + off.dx, y: s.from.y + off.dy });
}
