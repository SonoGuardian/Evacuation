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
