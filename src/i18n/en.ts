import type { MissionId } from '../data/missions';
import type { RoleId } from '../data/roles';
import type { ZombieTypeId } from '../data/zombies';

/** Every player-facing string. Add a sibling file (e.g. de.ts) with the same shape to translate. */
export const en = {
  title: 'Evacuation',
  menu: {
    subtitle: 'Squad tactics in a dead city',
    chooseMission: 'Choose mission',
    seed: 'Map seed',
    newSeed: 'New',
    newSeedHint: 'Roll a new random seed',
    seedHint: 'Same seed + same mission = same map. Numbers or any text.',
    controls: 'Controls',
    quitToMenu: 'Quit to menu',
  },
  missions: {
    block: { name: 'City block', description: 'Small map. 6-8 Walkers, 2 Runners.' },
    district: { name: 'District', description: 'Large map. 14-18 Walkers, 4-5 Runners.' },
  } satisfies Record<MissionId, { name: string; description: string }>,
  zombies: {
    walker: 'Walker',
    runner: 'Runner',
  } satisfies Record<ZombieTypeId, string>,
  end: {
    cleared: 'AREA CLEAR',
    failed: 'SQUAD LOST',
    clearedText: 'All hostiles in the area are down.',
    failedText: 'No one made it out.',
    time: 'Time',
    kills: 'Kills',
    shots: 'Shots fired',
    accuracy: 'Accuracy',
    casualties: 'Casualties',
    seed: 'Map seed',
    restart: 'Restart mission',
    menu: 'Main menu',
  },
  hud: {
    pause: 'Pause',
    resume: 'Resume',
    speed: (x: number) => `Speed ${x}x`,
    hold: 'Hold',
    selectAll: 'All',
    pausedBanner: 'PAUSED',
    queuedOrders: (n: number) => (n === 1 ? '1 order queued' : `${n} orders queued`),
    ordersOnResume: 'Orders execute on resume',
    squad: 'Squad',
    hostiles: (n: number) => `Hostiles left: ${n}`,
    help: 'Help',
    close: 'Close',
  },
  roles: {
    assault: { name: 'Assault', letter: 'A' },
    marksman: { name: 'Marksman', letter: 'M' },
    medic: { name: 'Medic', letter: 'D' },
  } satisfies Record<RoleId, { name: string; letter: string }>,
  stance: {
    normal: '',
    hold: 'Holding',
  },
  status: {
    moving: 'Moving',
    idle: 'Idle',
    queued: 'Order queued',
    engaging: 'Engaging',
    reloading: 'Reloading',
    dead: 'KIA',
    noAmmo: 'Out of ammo',
  },
  /** Rounds in magazine | spare magazines, e.g. "24 | 3"; the word is hidden on narrow screens. */
  ammo: (rounds: number, mags: number) => `${rounds} | ${mags}`,
  magsLabel: (mags: number) => (mags === 1 ? ' mag' : ' mags'),
  dev: {
    open: 'Dev',
    title: 'Dev tools',
    placeZombie: (name: string) => `Place ${name}`,
    nearSquad: (name: string) => `${name} near squad`,
    reveal: 'Reveal map',
    refillAmmo: 'Refill ammo',
    hint: 'While a "Place" mode is on (Dev button lit), each left click or tap on the map spawns one. Orders and spawns given during pause happen on resume.',
  },
  helpText: {
    desktopTitle: 'Mouse and keyboard',
    desktop: [
      'Left click a soldier to select. Shift+click to add.',
      'Left drag on the ground for box select.',
      'Right click to move. Right click a zombie to focus fire.',
      'Right drag or middle drag to pan.',
      'Mouse wheel to zoom. Arrow keys to pan.',
      'Space: pause. F: speed. H: hold. A: select all. 1-4: select soldier. Esc: clear.',
    ],
    touchTitle: 'Touch',
    touch: [
      'Tap a soldier to select. Tap ground to move. Tap a zombie to focus fire.',
      'Drag with one finger to pan. Pinch with two fingers to zoom.',
      'Use the squad list and the buttons for everything else.',
    ],
  },
} as const;

export type Strings = typeof en;
export const t: Strings = en;
