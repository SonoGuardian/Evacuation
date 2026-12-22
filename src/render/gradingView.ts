import Phaser from 'phaser';
import { AMBIENT_TINT, GRADING, type Grading } from '../data/visuals';
import { gradingMatrix } from './art/grading';
import { DISPLAY_PREFS, type VisualStyle } from './displayPrefs';

/**
 * Applies the colour grade to the main camera (TASK 9b): a colour matrix plus a vignette as WebGL
 * post effects, re-applied when the Visual style setting changes. With the Canvas renderer the
 * textures are graded when they are made instead (see ArtLibrary), and there is no vignette.
 */
export class GradingView {
  private style: VisualStyle | null = null;
  private readonly matrix: Phaser.FX.ColorMatrix | null = null;
  private readonly vignette: Phaser.FX.Vignette | null = null;

  constructor(cam: Phaser.Cameras.Scene2D.Camera, webgl: boolean, private readonly tier = 0) {
    if (!webgl || !cam.postFX) return;
    this.matrix = cam.postFX.addColorMatrix();
    this.vignette = cam.postFX.addVignette(0.5, 0.5, 0.9, 0);
  }

  update(): void {
    const style = DISPLAY_PREFS.visualStyle;
    if (style === this.style) return;
    this.style = style;
    const g = activeGrading(style, this.tier);
    this.matrix?.set(gradingMatrix(g));
    if (this.vignette) this.vignette.strength = g.vignette;
  }
}

/** The grade for a style, with the mission tier's ambient tint multiplied in. */
export function activeGrading(style: VisualStyle, tier = 0): Grading {
  const base = GRADING[style];
  if (style === 'original') return base;
  const amb = AMBIENT_TINT[Math.min(tier, AMBIENT_TINT.length - 1)];
  return { ...base, tint: [base.tint[0] * amb[0], base.tint[1] * amb[1], base.tint[2] * amb[2]] };
}
