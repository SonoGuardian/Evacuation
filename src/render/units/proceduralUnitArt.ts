import Phaser from 'phaser';
import { UNIT_ART, UNIT_KIND_DEFS } from '../../data/units/unitKinds';
import { VISUALS } from '../../data/visuals';
import type { UnitArt, UnitFrame } from '../art/unitArt';
import type { AnimPick } from './animator';
import type { UnitAppearance } from './appearance';
import { outlineCanvas, paintSoldier, paintZombie } from './bodyPainter';
import { soldierPose, zombiePose } from './poses';

/** Canvas size per body in tiles (room for arms, weapon and outline) at kind scale 1. */
const BOX_TILES = 1.5;

/**
 * Procedural bodies (TASK 10c): one canvas texture per appearance and pose, painted facing east and
 * rotated by the sprite. Always available; the fallback for any kind or clip a pack lacks.
 */
export class ProceduralUnitArt implements UnitArt {
  readonly id = 'procedural';
  private readonly px = VISUALS.textureTileSize;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly tileSize: number,
  ) {}

  directions(): 'rotate' {
    return 'rotate';
  }

  clips(): Record<string, never> {
    return {};
  }

  frame(app: UnitAppearance, pick: AnimPick): UnitFrame {
    const pose = app.soldier ? soldierPose(pick.wanted) : zombiePose(pick.wanted);
    const key = `unit:${app.kind}:${app.key}:${pose}`;
    const k = UNIT_KIND_DEFS[app.kind];
    if (!this.scene.textures.exists(key)) {
      const size = Math.ceil(BOX_TILES * k.scale * this.px);
      const body = document.createElement('canvas');
      body.width = size;
      body.height = size;
      const c = body.getContext('2d');
      if (c) {
        c.translate(size / 2, size / 2);
        const s = this.px * k.scale * (UNIT_ART.footprint / 0.9);
        c.scale(s, s);
        if (app.soldier) paintSoldier(c, { ...app.soldier, pose: soldierPose(pick.wanted) }, k);
        else paintZombie(c, { ...app.zombie, pose: zombiePose(pick.wanted) }, k);
      }
      const outline = app.soldier ? UNIT_ART.outline.soldier : UNIT_ART.outline.zombie;
      const tex = this.scene.textures.addCanvas(key, outlineCanvas(body, outline, 2));
      tex?.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    return { key, scale: this.tileSize / this.px, procedural: true };
  }
}
