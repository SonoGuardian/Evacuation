import Phaser from 'phaser';
import { GRADING, VISUALS } from '../data/visuals';
import type { World } from '../sim/world';
import { loadedPack } from './art/active';
import { gradingMatrix } from './art/grading';
import { ArtLibrary } from './art/library';
import { buildMapArt } from './art/mapArt';
import { MapBake } from './art/mapBake';
import { DISPLAY_PREFS } from './displayPrefs';
import { RENDER_DPR } from './dpr';
import { GradingView } from './gradingView';

/** The art library, the baked static map and the colour grade for one mission (TASK 9b). */
export interface MapLayer {
  lib: ArtLibrary;
  bake: MapBake;
  grading: GradingView;
}

export function createMapLayer(scene: Phaser.Scene, world: World): MapLayer {
  const t0 = performance.now();
  const webgl = scene.game.renderer.type === Phaser.WEBGL;
  // Canvas has no post effects: grade the textures themselves (fixed for the mission).
  const preGrade = !webgl && DISPLAY_PREFS.visualStyle === 'grim' ? gradingMatrix(GRADING.grim) : null;
  const lib = new ArtLibrary(scene, loadedPack(), VISUALS.textureTileSize, preGrade);
  const res = Math.min(RENDER_DPR, VISUALS.chunkResolution);
  const bake = new MapBake(scene, world.map.width, world.map.height, buildMapArt(world.map, world.seed, world.containers.filter((c) => c.kind === 'trunk')), lib, res);
  const grading = new GradingView(scene.cameras.main, webgl);
  if (import.meta.env.DEV) {
    const mb = (bake.bytes / 1048576).toFixed(1);
    console.info(`[render] map baked in ${Math.round(performance.now() - t0)} ms: ${bake.chunks.length} chunks, ~${mb} MB, ${webgl ? 'WebGL' : 'Canvas'}, dpr ${RENDER_DPR}`);
  }
  return { lib, bake, grading };
}
