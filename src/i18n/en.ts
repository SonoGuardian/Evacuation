import { enHelp } from './enHelp';
import { enReport } from './enReport';
import { enRun } from './enRun';
import type { WeaponId } from '../data/weapons';
import type { GameEventType } from '../data/events';
import type { FormationId } from '../data/formations';
import type { MissionId } from '../data/missions';
import type { RoleId } from '../data/roles';
import type { ZombieTypeId } from '../data/zombies';

/** Every player-facing string. Add a sibling file (e.g. de.ts) with the same shape to translate. */
export const en = {
  run: enRun,
  report: enReport,
  help: enHelp,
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
    block: { name: 'City block', description: 'Small map. Reach the extraction point. 6-8 Walkers, 2 Runners.' },
    district: {
      name: 'District',
      description: 'Large map. Retrieve the case and extract. 14-18 Walkers, 4-5 Runners.',
    },
    'block-clear': { name: 'City block: sweep', description: 'Small map. Kill every zombie. 6-8 Walkers, 2 Runners.' },
    final: { name: 'Evacuation point', description: 'Hold the landing zone in the city center until the transport arrives.' },
  } satisfies Record<MissionId, { name: string; description: string }>,
  zombies: {
    walker: 'Walker',
    runner: 'Runner',
  } satisfies Record<ZombieTypeId, string>,
  /** Weapon display names (shown on squad cards). */
  weapons: {
    rifle: 'M4 carbine',
    dmr: 'M14 EBR',
    pdw: 'MP7',
  } satisfies Record<WeaponId, string>,
  fireMode: {
    caption: 'Fire',
    label: (mode: string) => `Fire: ${mode}`,
    free: 'Free',
    return: 'Return',
    hold: 'Hold',
    mixed: 'Mixed',
    /** Small glyph on squad cards: full / half / no fire. */
    glyph: { free: '●', return: '◐', hold: '○' },
    hint: 'Fire mode (X): Free = shoot any zombie. Return = only zombies attacking the squad. Hold = never on their own.',
  },
  gait: {
    caption: 'Move',
    walk: 'Walk',
    sneak: 'Sneak',
    mixed: 'Mixed',
    hint: 'Sneak (C): half speed, quiet footsteps, idle zombies notice you only up close.',
  },
  formation: {
    caption: 'Formation',
    free: 'Free',
    column: 'Column',
    line: 'Line',
    wedge: 'Wedge',
    hint: 'Formation (G) for group moves: Free, Column, Line, Wedge.',
    descriptions: {
      free: 'Spread around the target',
      column: 'Single file: point man first, marksman at the rear',
      line: 'Side by side, facing the move direction',
      wedge: 'V shape with an assault at the tip',
    } satisfies Record<FormationId, string>,
  },
  intel: {
    ghostMark: '?',
  },
  events: {
    Contact: (zombie: string) => `Contact: ${zombie}`,
    SoldierHit: (name: string) => `${name} is hit`,
    SoldierDown: (name: string) => `${name} is down`,
    OutOfAmmo: (name: string) => `${name} is out of ammo`,
    ItemPickedUp: (name: string) => `${name} has the case`,
    ObjectiveReady: 'Squad in the zone. Extracting',
    Healed: (name: string) => `${name} was patched up`,
  },
  autoPause: {
    banner: (reason: string) => `Auto-paused: ${reason}`,
    show: 'Show',
    settingsTitle: 'Auto-pause on',
    labels: {
      Contact: 'Contact (new zombie seen)',
      SoldierHit: 'Soldier hit',
      SoldierDown: 'Soldier down',
      OutOfAmmo: 'Soldier out of ammo',
      ItemPickedUp: 'Case picked up',
      ObjectiveReady: 'Squad in extraction zone',
      Healed: 'Soldier healed',
    } satisfies Record<GameEventType, string>,
  },
  objective: {
    clear: 'Clear the area',
    reach: 'Reach the extraction point',
    retrieve: (have: number) => `Retrieve the case ${have}/1`,
    searching: (pct: number) => `Searching for the case ${pct}%`,
    extract: (inZone: number, alive: number) => `Extract ${inZone}/${alive} in zone`,
    transport: (clock: string) => `Transport arrives in ${clock}`,
    returnToZone: 'Return to the zone!',
    zoneLabel: 'EXTRACTION',
    itemLabel: 'CASE',
  },
  end: {
    cleared: 'AREA CLEAR',
    extracted: 'SQUAD EXTRACTED',
    failed: 'SQUAD LOST',
    clearedText: 'All hostiles in the area are down.',
    extractedText: 'The squad reached the extraction point.',
    failedText: 'No one made it out.',
    objective: 'Objective',
    objectiveResult: {
      clear: 'Area cleared',
      reach: 'Extraction reached',
      retrieve: 'Case recovered and extracted',
      hold: 'Evacuation point held',
      failed: 'Failed',
    },
    survivors: 'Survivors extracted',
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
    teleport: 'Teleport squad to extraction',
    complete: 'Complete objective',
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
      'Space: pause. F: speed. H: hold position. X: fire mode. C: sneak. G: formation menu. E: field medkit. A: select all. 1-4: select soldier. Esc: clear.',
      'With a formation and 2+ soldiers selected, hovering the map shows where each soldier will stand.',
    ],
    touchTitle: 'Touch',
    touch: [
      'Tap a soldier to select. Tap ground to move. Tap a zombie to focus fire.',
      'Drag with one finger to pan. Pinch with two fingers to zoom.',
      'Use the squad list and the buttons for everything else.',
      'Fire button: Free (shoot anything) / Return (only attackers) / Hold (never on their own).',
      'Move button: Walk or Sneak (half speed, quiet, idle zombies notice you only up close).',
      'Formation button: opens a list; pick how a group lines up on a move order (Free, Column, Line, Wedge).',
      'Heal button: select the Medic and a wounded soldier; the Medic walks over and uses a medkit (3 s, interrupted by moving or being hit).',
    ],
  },
} as const;

export type Strings = typeof en;
export const t: Strings = en;
