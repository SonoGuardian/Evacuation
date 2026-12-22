import Phaser from 'phaser';

interface Fx {
  img: Phaser.GameObjects.Image;
  start: number;
  life: number;
  from: number;
}

/**
 * A capped pool of short-lived effect images (TASK 9e). Ages are counted in sim ticks, so effects
 * freeze with the pause and run faster at 2x. When the cap is hit, the oldest effect is reused.
 */
export class FxPool {
  private readonly live: Fx[] = [];
  private readonly free: Phaser.GameObjects.Image[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
    private readonly cap: number,
    private readonly blend: Phaser.BlendModes = Phaser.BlendModes.NORMAL,
  ) {}

  spawn(key: string, x: number, y: number, size: number, tick: number, life: number, opts: { angle?: number; alpha?: number } = {}): void {
    let img = this.free.pop();
    if (!img && this.live.length >= this.cap) img = this.live.shift()!.img;
    img ??= this.scene.add.image(0, 0, key).setDepth(this.depth).setBlendMode(this.blend);
    img.setTexture(key).setPosition(x, y).setDisplaySize(size, size).setAngle(opts.angle ?? 0).setAlpha(opts.alpha ?? 1).setVisible(true);
    this.live.push({ img, start: tick, life, from: opts.alpha ?? 1 });
  }

  /** Fade by age and recycle finished effects. */
  update(tick: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const f = this.live[i];
      const age = (tick - f.start) / f.life;
      if (age >= 1 || age < 0) {
        f.img.setVisible(false);
        this.free.push(f.img);
        this.live.splice(i, 1);
      } else f.img.setAlpha(f.from * (1 - age));
    }
  }

  get count(): number {
    return this.live.length;
  }
}
