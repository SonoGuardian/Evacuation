# Design decisions

Simplest-option choices made where the spec left room. Revisit when a later task needs more.

## TASK 1 (foundation)

- **Phaser 3.90, not Phaser 4.** CLAUDE.md asks for Phaser 3; 3.90 is its last release line.
- **Sim rate 20 ticks/s**, speeds 1x and 2x (`src/data/sim.ts`). A frame never runs more than
  10 ticks (x speed); any backlog beyond that is dropped so a background tab does not "fast forward".
- **Commands always apply at the next tick**, paused or not. While paused no ticks run, so
  orders stay queued (drawn as dashed amber lines) and apply on resume. This also makes replays
  exact: same seed + same commands at the same ticks = same state.
- **Several orders to the same unit while paused**: all are applied in order on resume, so the
  last one wins.
- **Pause state lives in `SimController`**, not in `World`, because it is about the loop, not the
  game state. Same for speed.
- **Positions are continuous in tile units** (tile center = x + 0.5). Logic is grid-based
  (pathfinding, map), movement is smooth between tile centers.
- **A\*** is 8-directional with octile heuristic; no diagonal corner cutting past walls.
- **Units do not block each other while moving.** Group moves spread soldiers over the nearest
  free tiles around the target (BFS), so they do not stack at the destination. Local avoidance
  can come later if overlap while walking matters.
- **Ordering a move onto a wall/cover** sends the unit(s) to the nearest walkable tiles.
- **Cover tiles block movement** (cars, concrete barriers) and are drawn as objects. Doors are
  always open and walkable for now; door state comes with the Engineer.
- **HoldPosition is a stub**: it stops the unit at the next tile center and sets stance `hold`
  (shown as a square outline). Real behaviour comes with combat.
- **Map generator**: 30x20, 3x2 blocks separated by 3-tile streets (street also along the left edge,
  where the squad spawns), 1-tile sidewalk ring per lot, 85% of lots get a building with 1-2 doors
  and maybe a partition wall with a doorway. Wrecked cars and barriers are placed on streets and
  sidewalks only if the whole map stays connected (checked by flood fill). Spawn area kept clear.
- **Selection is UI state** (`src/input/selection.ts`), not in the sim.
- **HUD is DOM over the canvas** (not Phaser UI) for crisp text, easy 44px+ touch targets and
  responsive layout. On narrow screens the squad cards show only callsign and status.
- **Mouse drag**: left drag = box select, right/middle drag = pan (a right click without drag is
  the move order). **Touch**: one-finger drag pans, pinch zooms; there is no touch box select,
  the All button and squad cards cover multi-select.
- **Tapping the only selected soldier deselects it** (touch has no "click empty ground" deselect,
  because tapping ground is the move order).
- **Role letters**: A = Assault, M = Marksman, D = Medic ("Doc"), so Marksman and Medic differ.
  Letters and role names are in `src/i18n/en.ts`; role colors in `src/render/palette.ts`.
- **Soldier names and callsigns are content data** (`src/data/soldiers.ts`), not UI strings.
- **Starting view**: fit the whole map if a tile stays at least 28 px on screen; otherwise (phones in
  portrait) zoom to that size and center on the squad.
- **Architecture is enforced**: `tsconfig.sim.json` type-checks `src/sim` and `src/data` with no DOM
  types, and `tests/architecture.test.ts` rejects Phaser/DOM imports and `Math.random` in `src/sim`.
- **Dependencies**: `phaser` (rendering/input), `vite`, `vitest`, `typescript` (requested stack), and
  `@types/node` (dev only, so the architecture test that reads source files type-checks).
- **Known limitation**: Phaser 3 renders the canvas at CSS resolution, so on high-DPI phones the map
  looks slightly soft. Fine for shapes; revisit with pixel art.

## TASK 2 (combat basics)

- **Soldiers and zombies are separate arrays** (`world.units`, `world.zombies`) sharing a `Combatant`
  shape. Ids are unique across both (`world.nextId`), so commands can name any target.
- **Weapons are per role** (`src/data/weapons.ts`): Assault = rifle, Marksman = DMR, Medic = PDW.
  Shooting range is `min(weapon range, role sight range)`.
- **Line of sight**: exact grid traversal between unit centers. Walls block; cover and doors don't.
  A line passing exactly through a corner checks both side tiles, so it can't slip between walls.
- **Cover**: the target counts as in cover if the line of fire crosses a cover tile within 1.6 tiles of
  it. It halves hit chance. Only soldiers shoot right now, so cover mostly protects zombies behind cars;
  it will matter for soldiers once ranged enemies or ability effects exist.
- **Hit roll**: weapon accuracy x range curve, x0.5 in cover, x0.75 while walking, clamped to 5..95%.
  One seeded RNG roll per shot. (Superseded by the accuracy curve below.)
- **Damage** falls off linearly past `falloffStart` to `minDamageFactor` at max range.
- **Soldiers shoot while moving** (with the penalty). Target choice: FocusFire target if it is visible
  and in range, otherwise the nearest visible zombie. Focus is kept until the target dies.
- **Walker**: chases the nearest soldier it can see (sight 8), re-plans its path every 0.5 s, keeps
  walking to the last seen position when it loses sight, strikes within 1.5 tiles. Idle Walkers stand
  still until the noise system gives them a reason to move.
- **Zombies don't block each other** (same as soldiers). Local separation can come later.
- **Death**: units stay in the world with `diedAt` set; the renderer draws a death marker. Dead soldiers
  drop out of the selection; their squad card shows KIA.
- **Tracers** come from a short shot log in the sim (`world.shots`, last 0.5 s). Misses are drawn flying
  past the target with a deterministic offset; this is cosmetic only.
- **Tick order**: zombies decide, soldiers shoot, then everyone moves. Matters for determinism.
- **No win/lose yet**: the mission doesn't end when all zombies or all soldiers are dead.

## TASK 2 follow-up (accuracy curve, ammo, fog, dev menu)

- **Accuracy curve per weapon** (`optimalRange`, `closeFactor`, `farFactor`, `farExponent` in
  `src/data/weapons.ts`): full accuracy inside the optimal band; closer than that it drops linearly to
  `closeFactor` at point blank (mild); past the band it drops as t^farExponent (quadratic for rifle/DMR),
  so the loss accelerates with distance, reaching `farFactor` at max range. Damage falloff is separate.
- **Retuned ranges**: rifle 12 (optimal 3-7), DMR 16 (6-12, clumsy up close), PDW 9 (1-4).
  Assault sight 12, Marksman sight 16 so the weapons can reach their range.
- **Ammo**: rounds in the magazine plus whole spare magazines (rifle 4, DMR 5, PDW 3). Reload only
  when the magazine is empty; it takes one spare. With no spares left the soldier stops firing
  ("Out of ammo"). No partial-magazine tactical reloads yet.
- **Timers snap to 0** within 1e-9 so "2.5 s" is exactly 50 ticks (float drift used to add a tick).
- **Fog of war**: the player only sees zombies that a living soldier sees (sight range + LOS).
  Tiles outside the squad's view are darkened; walls at the edge of view count as seen. Hidden
  zombies can't be targeted with focus fire. Corpses stay visible (we know where they fell).
  Zombies are not remembered once out of sight ("last known position" can come later).
- **Dev menu** (`src/ui/devMenu.ts`, toggle in `src/data/dev.ts`): Place Walker mode (each left
  click/tap spawns one), Walker near squad, Reveal map (render only, no sim change), Refill ammo.
  Spawns and refills are sim Commands (`DevSpawnZombie`, `DevRefillAmmo`), so they obey pause and keep
  replays deterministic.

## TASK 3 (noise, Runner, mission end, menu, second map)

- **Noise** (`src/sim/noise.ts`): every shot emits noise with the weapon's `noiseRadius` (rifle 14,
  DMR 18, PDW 10). Living zombies inside the radius that aren't chasing a soldier path to the shot's
  tile and investigate; when they see a soldier on the way they switch to chasing. Straight-line
  distance; walls don't muffle sound yet. A zombie already heading to a sound within 3 tiles of the
  new one doesn't re-plan, so sustained fire doesn't run A* for every round.
- **Noise rings**: a faint ring at the hearing radius shows how far a shot carries. Only one ring is
  logged per spot at a time to avoid clutter. Easy to remove if it feels too "gamey".
- **Runner**: same behaviour code as the Walker; only data differs (3.6 tiles/s, 45 HP, quicker and
  weaker hits). Drawn smaller and browner. City block has exactly 2 Runners.
- **Outcome**: checked at the end of each tick. Squad dead = failed (checked first), all zombies dead =
  cleared. Once set, the sim stops advancing. A mission with no zombies never ends (tests).
- **Stats** (shots, hits, kills) are counted in the sim; time comes from ticks; casualties from units.
- **Hostiles left** counter in the HUD, so the player knows the area isn't clear yet. It shows the
  count only, not positions.
- **Main menu** lists missions from `src/data/missions.ts` and has a seed field (pre-filled with a
  random seed, "New" rolls another, any text works). Originally each start used a fresh random seed
  (chosen in the browser, outside the sim); Restart reuses the same seed. `?mission=` skips the menu,
  `?seed=` fixes the seed. "Quit to menu" is in the Help panel to keep the top bar short on phones.
- **One Phaser scene reused** across missions (`scene.start` restarts it); per-mission state is reset
  in `create()`. The DOM HUD is rebuilt per mission.
- **District map**: 48x32, 4x3 blocks, 14-18 Walkers and 4-5 Runners, spawn distance 13.

## TASK 4

### 4a. Mission objectives

- **Outcomes**: `cleared` (clear objective), `extracted` (reach/retrieve), `failed` (squad dead). Kept
  `cleared` as-is so the old clear behaviour and its tests are unchanged.
- **Objective state** lives in `world.objective` (`src/sim/objective.ts`): zone tile, item
  `{pos, carriedBy}`, `holdTimer`, `searchTimer`, `complete`. It is updated once per tick after movement,
  then the outcome is checked: squad dead first, then objective complete.
- **Reach**: every living soldier within `radius` of the zone tile's center for `holdSeconds`.
  Dead soldiers don't count. The timer resets as soon as one living soldier is outside.
- **Retrieve - search**: any living soldier within `radius` of the case keeps the search timer running
  (it doesn't matter which one); the lowest-id soldier in range picks it up when it completes. The timer
  resets when nobody is in range. Extraction then needs the case carried (so the carrier is alive).
- **Carrier death**: the case drops at the carrier's position on the next tick and can be picked up again.
- **Zone placement**: the walkable street tile on a map edge farthest (straight line) from spawn; any
  walkable edge tile if no street touches an edge. Ties: first in row-major order. Cover props touching
  the zone radius are removed so the whole squad fits.
- **Item placement**: random (seeded) interior floor tile at least 10 tiles from spawn; any floor tile at
  that distance if the map has no interiors. Reachability comes from the generator's connectivity
  guarantee (tested on 50 seeds).
- **Quiet-route guarantee** (`src/sim/quietRoute.ts`): a route must exist (8-way moves, no corner cutting,
  the same moves units make) that stays >= `quietClearance` (3) tiles from every zombie. If not, zombies
  within 3 tiles of the shortest route are moved to the nearest free walkable tile at least 3.5 tiles
  from that route; after 5 rounds any remaining offenders are removed. No randomness, so it is
  deterministic from the seed. **Note:** until 4c adds `idleSight`, zombies still notice soldiers at
  8 tiles, so a 3-tile quiet route is guaranteed to exist but walking it doesn't guarantee staying
  unseen yet. 4c makes it a real stealth route.
- **Generation order**: map -> objective placement (uses RNG for the item) -> zombie spawns -> quiet
  route fix. Adding the objective changes zombie positions for a given seed compared with TASK 3.
- **HUD objective line** replaces the hostiles counter: clear shows "Clear the area · Hostiles left N";
  reach shows "Reach the extraction point" or "Extract 2/4 in zone"; retrieve shows "Retrieve the case
  0/1", "Searching for the case 40%" while searching, then "Retrieve the case 1/1 · Extract ...".
- **Render**: zone = faint filled circle + dashed ring + "EXTRACTION" label; case = small brown box with
  "CASE" label; search and hold progress drawn as an arc. Both are above the fog. A carried case is
  drawn small at the carrier's shoulder.
- **Missions**: `block` (reach), `district` (retrieve), `block-clear` (the old kill-all City block,
  listed third in the menu as "City block: sweep").

### 4b. Fire discipline

- **Modes** in `src/data/fireModes.ts`; per soldier, default `free`. `SetFireMode` command.
- **Return**: a zombie qualifies if it is chasing (has a soldier target) and is within 5 tiles of any
  living soldier, or if it hit a soldier in the last 2 s (`lastAttackTick` on zombies). Investigating a
  noise is not chasing, so return fire doesn't shoot it.
- **Hold**: no automatic targets at all.
- **FocusFire** always wins for its target until it dies; after that the mode applies again.
- **Button**: "Fire: Free / Return / Hold" in the command column (under All and Hold). It cycles from the
  first selected soldier's mode and applies the next mode to the whole selection; shows "Mixed" when
  the selection disagrees. With nothing selected it is disabled and shows the squad's shared mode.
- **Hotkey X** (was free; existing keys: Space, F, H, A, 1-9, Esc, arrows).
- **Card glyph**: ● free, ◐ return, ○ hold (top-right corner of each squad card).
