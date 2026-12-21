import type { RoleId } from '../data/roles';

/** Every player-facing string. Add a sibling file (e.g. de.ts) with the same shape to translate. */
export const en = {
  title: 'Evacuation',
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
