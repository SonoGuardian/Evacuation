import type Phaser from 'phaser';
import { ACTIVE_UNIT_PACK } from '../../data/art/unitPack';
import { loadedUnitSheets } from '../art/active';
import type { UnitArt } from '../art/unitArt';
import { ProceduralUnitArt } from './proceduralUnitArt';
import { SpriteUnitArt } from './spriteUnitArt';

/** The active UnitArt: the character pack if one is mapped and loaded, procedural otherwise. */
export function createUnitArt(scene: Phaser.Scene, tileSize: number): UnitArt {
  const procedural = new ProceduralUnitArt(scene, tileSize);
  const sheets = loadedUnitSheets();
  if (!ACTIVE_UNIT_PACK || sheets.size === 0) return procedural;
  return new SpriteUnitArt(scene, ACTIVE_UNIT_PACK, sheets, procedural, tileSize);
}
