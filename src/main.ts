import Phaser from 'phaser';
import { FIRST_MISSION } from './data/missions';
import { SIM_CONFIG } from './data/sim';
import { STARTING_SQUAD } from './data/soldiers';
import { t } from './i18n/en';
import { DevState } from './input/devState';
import { Selection } from './input/selection';
import { GameScene, type GameSceneDeps } from './render/GameScene';
import { PALETTE } from './render/palette';
import { SimController } from './sim/controller';
import { seedFromString } from './sim/rng';
import { createWorld } from './sim/world';
import { Hud } from './ui/hud';

/** ?seed=anything picks a different map; the default seed gives the same map every time. */
function readSeed(): number {
  const raw = new URLSearchParams(window.location.search).get('seed');
  if (!raw) return SIM_CONFIG.defaultSeed;
  return /^\d+$/.test(raw) ? Number(raw) >>> 0 : seedFromString(raw);
}

const world = createWorld(readSeed(), FIRST_MISSION, STARTING_SQUAD);
const controller = new SimController(world, SIM_CONFIG);
const selection = new Selection();
const dev = new DevState();
document.title = t.title;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: PALETTE.background,
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  render: { antialias: true },
  input: { activePointers: 3 },
});

const deps: GameSceneDeps = { controller, selection, dev };
game.scene.add('game', GameScene, true, deps);

const hudRoot = document.getElementById('hud');
if (hudRoot) new Hud(hudRoot, controller, selection, dev);
