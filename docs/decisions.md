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
- **Quiet-route guarantee** (`src/sim/quietRoute.ts`): the *shortest* route spawn -> (case ->)
  extraction must stay >= `quietClearance` tiles from every zombie (stricter than the spec's "some route
  exists": the 4c playtest showed squads take the shortest route, not an arbitrary quiet one). Zombies
  too close are moved to the nearest free walkable tile at least clearance + 0.5 from that route; after
  5 rounds any remaining offenders are removed. No randomness, so it is deterministic from the seed.
  `quietClearance` is **4**, not 3: sneaking Runner idle detection is 2.5 tiles and a 4-soldier group
  spreads about a tile off the route. `tests/quietRun.test.ts` plays every block and district seed 1-20
  with sneak + Hold in 6-tile legs along the route and requires extraction with zero shots (60 seeds
  also passed during development).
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

### 4c. Gait and footstep noise

- **Gait** per soldier (`walk` default, `sneak`), data in `src/data/noise.ts`. `SetGait` command.
  Effective speed = role speed x gait speed factor x formation factor (`unitSpeed`).
- **Footsteps**: a moving soldier makes a sound every 0.4 s (first one the tick it starts moving) through
  the same `emitNoise` as gunshots, with `kind: 'step'`. Footsteps are not stored in `world.noises`
  (that log only feeds the renderer's gunshot rings), so they never draw.
- **Idle vs alerted**: a zombie is idle when it is neither chasing nor investigating a sound. Idle zombies
  notice a soldier within `idleSight x gait.detectionFactor` (Walker 4, Runner 5; halved when sneaking);
  alerted ones use the full `sightRange`. LOS is always required. A zombie that loses its target and
  finishes its path becomes idle again.
- **Existing tests**: three chase tests started zombies at 7-9 tiles and relied on 8-tile idle sight;
  they now start the zombie already alerted (`targetId` set). Their intent (chase speed, return fire)
  is unchanged.
- **Render**: sneaking soldiers are drawn 15% smaller with a darker shade.
- **Button**: "Move: Walk / Sneak" (hotkey C, was free). Shows the selection's gait or "Mixed".
- **Queued settings**: fire mode, gait and formation buttons read the value *including orders queued
  during pause* (`src/sim/pending.ts`), so pressing X twice while paused goes Free -> Return -> Hold
  (in 4b it would have queued Return twice).

### 4d. Formations

- **Slots** in `src/data/formations.ts` (8 per formation, so a larger roster still fits). Facing =
  squad centroid -> target, snapped to 8 directions. Diagonal facings use the unnormalized grid
  diagonal (1,1) so rounded slots never collide (tested for all formations and facings).
- **Role order** (`slotPriority`): column = Assault, Medic, Marksman; line = Assault, Marksman, Medic;
  wedge = Assault, Medic, Marksman. Ties go to the lowest id; the "lowest total distance" tie-break
  from the spec was dropped (id order is simpler and already deterministic).
- **Snapping**: each slot takes the nearest free tile among the first ~12 per unit walkable tiles found
  by BFS from the target. Because the BFS walks from the target, a slot behind a wall snaps to the near
  side instead of a tile inside the next building.
- **Synchronized arrival**: per-order speed factor = this unit's travel time / the slowest unit's travel
  time (path length / own speed incl. gait), clamped to 0.6..1. This uses time rather than raw path
  length because roles have different speeds. Reset to 1 on arrival or on any new move order.
- **Single-unit moves** ignore the formation. `free` keeps the old spread-around-the-target behaviour.
- **Preview**: on desktop, hovering the map with 2+ soldiers selected and a formation active draws faint
  circles where each soldier would stand. **No preview on touch** (no hover; a long-press-drag gesture
  would conflict with panning) - queued orders during pause still show each slot.
- **Button**: "Formation: Free / Column / Line / Wedge" (hotkey G); a squad setting, enabled without a
  selection.

### 4e. Information under fog

- **Events** (`src/sim/events.ts`): ring buffer of 32 in `world.events`, each with a running `seq`.
  Contact = first time any soldier sees a zombie (`spotted` flag on zombies, so once per zombie, also for
  dev spawns). OutOfAmmo once per soldier (reset by the dev refill). ObjectiveReady = "everyone is in the
  zone and the hold countdown started" (for reach missions all other conditions are always met, so this
  is the useful moment); it can fire again if the countdown breaks. The optional `Noise` event was
  skipped: footsteps would flood the log.
- **Auto-pause** is decided by a pure function (`checkAutoPause`) and applied by the SimController right
  after the tick that produced the event (remaining ticks of that frame are dropped). Defaults: Contact,
  SoldierDown, OutOfAmmo on; SoldierHit, ItemPickedUp, ObjectiveReady off. Contact cooldown 5 s of sim
  time. Tests and replays run with auto-pause off (`controller.autoPause = null`).
- **Settings**: checkboxes in the Help panel (in game and in the main menu), saved in `localStorage`,
  silently ignored if storage is unavailable.
- **Banner**: the paused banner adds "Auto-paused: <event>" and a Show button that centers the camera on
  the zombie (Contact) or the soldier.
- **Event log**: last 4 lines under the objective line, each hidden 8 s of *sim* time after its event (so
  they stay while paused). Narrow screens show only the newest line.
- **Ghosts** (`src/render/ghosts.ts`, not sim): a living zombie that leaves vision leaves a dashed "?"
  marker at the position where it vanished (its first unseen tick: using the last *seen* tile would
  remove the ghost at once, because that tile is still in view). Removed when it is seen again, its tile
  is seen without it, or after 20 s of sim time. Zombies killed in view leave none. Not clickable.
- **Hostiles left** is shown only in clear missions (part of the objective line since 4a).

### 4f. Dev tools

- `DevTeleport` (squad to free tiles around the extraction zone) and `DevCompleteObjective` (marks the
  objective done; in retrieve missions the first living soldier gets the case, so the end screen shows it
  recovered). Both are sim Commands, like the other dev tools, so replays stay exact.

### TASK 4 follow-up (feedback)

- **Contact auto-pause removed for now**: default off and no longer offered in the Help panel
  (`AUTOPAUSE_OPTIONS`). The event still appears in the log; the cooldown logic stays for later.
- **Formation menu** instead of cycling: the Formation button (and G) opens a list of all formations;
  picking one closes it. Scales to more formations. `FORMATION_CYCLE`/`nextFormation` became
  `FORMATION_LIST`.
- **Loud route vs quiet route** (replaces the 4a/4c rule): the shortest route is the obvious, *loud* way
  and is guarded: if fewer than 2 zombies are within 3 tiles of it, the highest-id zombies away from it
  are moved onto evenly spaced loud-route tiles (kept 8+ tiles from spawn and 5.5+ from the quiet route).
  The *quiet* route is a detour: A* where tiles within 3 of the loud route cost 6 extra. Zombies are
  pushed `quietClearance` = **5** tiles off the quiet route (raised from 4: a group at a waypoint
  spreads up to 2 tiles off the route). Where the map has no alternative (e.g. the case's doorway),
  the two routes overlap and that stretch stays clear. Tests: 20 seeds per mission complete sneaking
  along the quiet route with zero shots (60 passed during development); the loud route has at least one
  zombie near it on all 20 seeds. Zombie counts are unchanged (nobody was dropped on seeds 1-20).
- **Weapon names** on squad cards (`t.weapons`: M4 carbine, M14 EBR, MP7), visible on phones too.


## TASK 6 (run layer)

### Structure and state
- **Layers instead of a graph**: the run map is a list of 6 layers (`RUN_LAYOUT`); the player picks one
  node per layer, no edges. Simplest structure that still gives route choices.
- **First layer is always a "reach" mission** (tier 1) so a run opens with the gentlest objective.
- `RunState` is plain JSON in `src/sim/run/` (pure, covered by the architecture test). Extra fields
  beyond the spec: `lastResult` (result screen), `camp` (rest taken / medkits used at this camp, for the
  log) and `missionStart` (ammo/HP % at StartMission, for the log). Extra action `Back` (briefing,
  camp before acting, cache -> map) so a node can be reconsidered before committing to it.
- **Seeds**: `deriveSeed(runSeed, ...parts)` = FNV-1a over the joined parts plus a murmur fmix32
  finalizer (plain FNV gave correlated seeds for neighbouring indices). No RNG lives in the state.
- **Risk** (1-4 skulls) = ceil(tier x 0.75), +1 for a clear objective, +1 for a large zombie band
  (16+), clamped to 1-4. The final is always 4.
- Reward kinds are distinct within a layer when possible; cache offers ammo, medkits and survivor
  (survivor only below the roster cap).

### Economy
- **Ammo is lost with the dead**: a fallen soldier's magazines are not returned to the reserve.
- Loadout cap `startMags` = the weapon's `spareMagazines`. Top-up before each mission hands out reserve
  magazines one at a time, round-robin in roster order; a soldier with an empty magazine first gets a
  loaded one.
- `roundsSpent` = shots fired (one round per shot); `damageTaken` = damage dealt to soldiers.
- **Survivor over the roster cap** (6) turns into medkits (`survivorFallbackMedkits` = 1) so the reward is
  never wasted.
- Silent bonus: success with <= 2 shots, reward x1.5 rounded up. Retrieve gives +1 before the
  multiplier.
- The node log entry is written when the node is committed: at StartMission for missions, at
  ChooseNode for camp and cache (Back from a briefing leaves no trace).

### Missions in a run
- **Resume restarts the mission**: a mission in progress is not saved; after a reload it starts again
  with the same seed and roster snapshot. Known savescum: reloading a bad mission replays it from the
  start. Accepted for now.
- Reload of the page resumes the saved run directly (no menu). `?run=<seed>` resumes the saved run if
  it has the same seed, otherwise starts a new run, and is removed from the address bar so the next
  reload resumes.
- **No restart in run mode**: the mission end screen only has Continue.
- **Final (hold)**: squad spawns at the zone in the map centre (`FINAL_MAP`, generator param
  `spawnAtCenter`). The transport timer counts only while a soldier is in the zone; **waves follow
  mission time**, not the transport timer, so stalling does not stop the pressure. Waves spawn on edge
  tiles >= 14 from the zone and out of sight (any edge tile as a fallback) and start investigating
  the zone with the existing noise/path code. A few sleeper Walkers sit far from the zone.
- The `Noise` log event from the spec was skipped: shots already count noise; a per-shot log would only
  add volume.

### Medic field medkit (6f)
- `UseMedkit`: the Medic walks to the patient first, then channels 3 s (no shooting while channeling).
  Moving, being hit, or the patient dying interrupts it. **The medkit is consumed only when the heal
  completes.** Single missions have unlimited medkits (`world.medkits = null`).
- Hotkey E (free; no conflict). Heal button shows the medkit count (or infinity).

### Playtest (6g)
- No human playtest numbers yet. `npm run playtest` plays 12 runs with a scripted bot (three node-choice
  styles) and fills the protocol table; results are in the README and are an upper bound on ease.
  First result: 100% win rate, ~80% ammo at the final, medkits unused, ~1 min missions. Tuning is
  the next task, not part of TASK 6.

## TASK 7 (UI/UX pass)

- **Design system** is plain CSS custom properties (`src/ui/theme/tokens.css`) plus small DOM factory
  components (`src/ui/components/`); no UI framework, no new dependency. Dark theme only. Text sizes
  follow the UI scale setting (`--ui-scale`).
- **View-models are pure** (`src/ui/viewmodels/`) and tested in Node; DOM code only renders them.
- **Mission report** lives in the sim (`world.report`) because it needs per-tick data, but it never
  changes game rules. It is not saved with the run: only the end screen uses it, and the save stays small.
- **Shot heat** on the map recap is approximated from soldier positions during seconds with shots
  (exact shot origins would need a bigger report).
- **Awards and insights** are data (`src/data/reportRules.ts`): conditions on named metrics, so new
  ones need no code. At most 3 of each.
- **After a run mission** the new end screen replaces the old result screen; the old one only shows
  when a saved run is resumed on its result step.
- **Single mission end:** the primary action is Main menu on success and Retry on failure.
- **Briefing is a sheet** over the run map (it stays in context). Future nodes open read-only.
- **Memorial** says where a soldier fell (the node), not the clock time.
- **Help** is a sheet with tabs fed by one controls list (`src/data/controls.ts`), so How to play,
  the in-mission help and the `?` overlay cannot drift.
- **First-time hints**: one at a time, each once, in a fixed priority (selection, pause, contact, low
  ammo, hit on Free, run map). "Show first-time hints again" in Settings resets them.
- **HUD layout**: the PAUSED state is a small strip under the top bar, not a banner over the map. A
  tap on a queued move marker while paused cancels that order; Clear orders drops all.
- **Command bar** shows only actions that fit the selection: Formation needs 2+ soldiers, Heal needs
  a Medic in the selection and medkits left. There is no "More" group yet because there are no rare
  actions; it comes with abilities. On phones the group captions and button captions are hidden to
  fit one row; the icon, the state and the long-press description remain.
- **Edge arrows**: amber for the objective (the case until picked up, then the zone), red for at most
  4 known zombies (seen or ghosts) within 14 tiles of the squad. They stay out of the HUD areas.
- **Event log** merges consecutive identical lines ("Contact: Walker ×5"); tap shows the last 20.
- **Hit flash** on cards and map units is driven by SoldierHit events (render/UI only).
- **Dev tools** can be hidden from the HUD in Settings; the whole dev menu still depends on
  `DEV_TOOLS.enabled`.
- **Fixtures** for the preview route are produced by playing the real reducers with scripted results,
  so they cannot drift from real data shapes.
- **Timeline markers** in the mission end chart are small SVG targets; the Previous / Next buttons
  next to the caption are the full-size way to step through them.
- **Camera start** keeps the map edge at the screen edge (unchanged): the squad can sit near the left
  edge but stays visible.

## TASK 7 follow-up

- **Default fire mode is Return** at every mission start (`DEFAULT_FIRE_MODE`): on Free the squad opened
  fire at long range and the noise pulled in more zombies. X still cycles Free / Return / Hold.
- **Formations are shown as icons** (button and list); the name and description are in the tooltip and
  the accessible label.

## TASK 8 (maps worth exploring)

Summary of the main choices (details per step below):
- Doors are generated closed, open when stepped on and **never close again** (Engineer later).
- Windows block movement but not sight or shots; they are **not breakable**.
- Loot is **rolled at map generation** (seeded), so the same seed always has the same contents.
- The silent bonus (x1.5) applies to the **end reward only**, never to what was found.
- Found supplies go home only if the mission succeeds; a failed mission loses its stash.
- Run saves moved to version 2 (reserve by ammo type); **v1 saves are discarded** with the existing
  one-time notice.
- Blueprints support a `floors` array, but only the **layers format** with one floor is used now.
- Playtest bots know the real objective positions (a player has hint circles), so their numbers are
  a best case.

### 8a doors, windows, roofs
- Door state is `map.doorOpen` (one number per tile, 1 = open) inside the sim world, so it is part of
  the snapshot and determinism. Generated doors start **closed**. Walking onto a closed door opens it
  (no extra time) and makes a footstep-kind noise (`NOISE.doorNoiseRadius`, 3 tiles, no ring).
  Zombies open doors too. **Doors never close again** in this task (Engineer later).
- Closed doors block sight like walls; open doors, windows and cover do not.
- **Windows** block movement but never sight or shooting, and count as cover for the hit roll
  (the shooter fires through a frame). Not breakable.
- `map.buildingId` marks every footprint tile (walls included); `buildingAt(map, tile)` queries it.
  `world.visitedBuildings` (ascending ids) is updated in the sim when a living soldier stands inside.
- **Roofs** are render-only: a building's roof hides it until it is in `visitedBuildings`, then stays
  off; the fog dims it when nobody sees it. Doors and windows are drawn above roofs so entrances read.
  Visible zombies are drawn above roofs (seen through a window or an open door).
- **Known limitation:** walls and closed doors do not muffle noise (unchanged).
- Test fixtures: `asciiMap` `D` = open door (old behaviour), `d` = closed door, `W` = window.
- Fixed on the way: the quiet-route rule could move a zombie closer to the squad spawn than the
  mission's `minSpawnDistance`; it now respects it.

### 8b blueprints and the generator
- Blueprints live in `src/data/buildings/` (one file each, `BLUEPRINTS` in `index.ts`). Added fields
  beyond the spec: `sizeClass` (small/medium/large, drives composition), `roof` (parking has none) and
  a legend flag `outside` for props on the lot that are not part of the building (fuel pumps).
- An **entrance** is a door, or an open floor tile of the building, that touches outside ground; the
  `entrances` count is validated in every rotation/mirror. Parking structures count their open sides.
- Sizes were tuned so the large buildings fit one big block: supermarket 16x11, warehouse 16x11,
  school 18x9, police 13x10. Where no single block fits, two blocks merge across an alley (2x1).
- **Mission sizes moved to 8f values now** (block 40x28, district 72x48, final 56x40) because the
  generator is built around blocks big enough for blueprints; 8f adds the rest (minimap etc.).
- Lots: specials first (whole block, or two merged across an alley; never within 14 tiles of spawn,
  distinct types preferred), then medium buildings take a whole block (20% of blocks), other blocks
  split by 1-tile walkways (alley class) into lots: building 70%, parking lot, park, rubble, empty.
  A building lot is filled along its long side with up to three small buildings.
- Composition on 50 district seeds: about 64% small, 12% medium, 24% large (2-3 specials per map).
  Small maps (block) have no medium buildings: none fit its blocks.
- Interior cover (`c`) becomes furniture props; in parking structures it becomes cars.
- Through-routes: buildings whose blueprint has opposite entrances count; if a map has fewer than
  `minThroughBuildings`, a door is cut in the opposite wall of other buildings.
- Streets: the entry street (left edge) and `innerMainStreets` are main roads (4 wide), the rest
  alleys (2 wide); `map.streetClass` stores it per tile. Wrecked cars: per 100 street tiles by class;
  on main roads they stand across the road with an optional barrier, never closing the full width.
- Route length: the extraction zone is at least 0.7 of the map diagonal away **on foot** (one
  Dijkstra pass, `pathDistances`); items use 0.4 (otherwise they would always sit next to the zone).
- The final mission's central spawn is picked on a main road (main roads never become lots).

### 8c resources, containers and loot
- Resources are a registry (`src/data/resources.ts`); the run reserve is `Record<ResourceId, number>`.
  Run save `version` 2; a v1 save is discarded with the existing one-time "old save" notice.
  UI lists (squad panel, rewards table, change chips) iterate the registry: ammo of a class is shown
  while someone carries that weapon or the reserve holds it; other resources always.
- Containers come from blueprint `L` slots (kind picked from the building's loot table), trunks on 35%
  of outdoor wrecked cars, and dumpsters (new 1-tile cover prop against building walls). Contents roll
  at generation. Loot tables roll **one** entry per container; the generic `ammo` entry becomes a
  weapon class the squad carries, weighted by squad composition, so found ammo is always usable.
- A container is searched from its tile or any of the 8 neighbours (trunks and dumpsters block
  movement). The searcher is the selected soldier nearest to it; Search is one soldier's order.
  Containers inside a building can be targeted once the building has been entered (roof off).
- Search interrupts: a hit, a new move, Hold or a medkit order. The timer restarts on the next try.
- Field medkits use the brought reserve first, then medkits found in this mission (the stash).
- Rewards: end reward = tier amount x `endRewardFactor` 0.4, min 1, rounded (survivor rewards are not
  scaled). Tier base amounts were raised (ammo 3/4/6/7, medkits 2/2/3/4) so paid rewards are
  ammo 1/2/2/3 and medkits 1/1/1/2. Silent bonus multiplies the end reward only, never loot.
- Loot amount per map is set by `MissionConfig.lootFill` (chance a rolled container really holds
  it): block 0.55, district 0.35. On 40 seeds a full sweep finds about 3.8 items on the block map
  and 8 on the district, about 2.5-3x the end reward of the tiers they appear in.
- The briefing loot band generates the node's map and buckets the **expected** loot (not the rolled
  one): below 4 items Low, 4-8 Medium, 8+ High. Exact contents are never shown before searching.

### 8d exploration memory, hints, intel, collect
- Fog memory lives in the renderer (`render/fogMemory.ts`): never-seen tiles are black and drawn above
  roofs and doors (depth 16); remembered tiles are dimmed as before. Doors are drawn as last seen.
  Containers are drawn under the fog (their state is the squad's own doing, so no extra memory).
  Dev "Reveal map" marks everything as seen for the rest of the mission.
- The sim keeps its own `explored` grid, sampled every 10 ticks from squad vision (deterministic,
  for the 8h report); intel reveals are added to it and to `world.reveals` for the renderer.
- Hints: items (retrieve, collect) and the reach zone get a circle of radius 7 whose centre is
  25-60% of the radius away from the target (seeded at placement). A hint clears when a living
  soldier sees the target. Retrieve/collect missions show the zone exactly (only reach hints it).
- Intel: one loot entry (police, school, clinic). Searching it reveals radius 12 around the first
  active hint (items first, then the reach zone) and halves that hint's radius and offset. With no
  hint left it reveals the area around the extraction zone. Event "IntelFound".
- `ObjectiveState.item` became `items[]` + `need`: retrieve = 1 of 1, collect = 2 of 3. A soldier
  may carry several items; each item has its own search timer. Collect sites prefer distinct
  medium/large buildings, then small ones. Retrieve and collect both pay the +1 objective bonus.
- Missions: menu "District" is now collect (2 of 3); "District: the case" keeps retrieve. Runs roll
  block = reach/retrieve, district = collect/retrieve (clear is no longer rolled in runs; it stays
  in the single-mission list as "City block: sweep").
- `loudRouteAvoidRadius` 3 -> 6: the quiet route keeps clear of the loud one by the same distance a
  guard needs (`quietClearance` + 0.5). On open maps the two used to run side by side on one wide
  road, leaving no tile to guard (block seed 16 after the hint RNG draws shifted spawns).

### 8e populations
- Idle modes: `sleeping` (blueprint `S` slots and most outdoor zombies), `standing` (blueprint `Z`
  slots, route guards, waves and dev spawns), `wandering` (outdoor street zombies with a patrol).
- A sleeper wakes on any noise that reaches it (shots, footsteps, doors: the existing noise rules)
  or a soldier within `wakeRadius` (walker 2.5, runner 3; sneaking x0.5), walls or not. On waking by
  proximity it turns to investigate that soldier's tile; then normal rules apply. Sleepers lie flat
  on screen.
- Wanderers: 2-4 waypoints on street tiles of the same class, 4-12 tiles apart, looped; legs are A*
  paths computed at spawn (no pathfinding while patrolling). They walk at 60% (walker) / 30% (runner)
  speed. After losing a target or finishing an investigation they wait `giveUpSeconds` (6 / 4) and
  walk back to the nearest waypoint. Cap: 0.25 per 100 tiles, at most 10.
- Counts: density per 100 map tiles (walker 0.75, runner 0.18) +-15%, so block 7-10 + 2 and district
  22-30 + 5-7; the run tier factor still scales the band. Buildings get at most 60% of the walkers
  (large buildings, i.e. the specials, fill first); runners are always outdoors. Outdoor weight per
  tile: main road 3, alley 1, other open ground 0.4; half of street zombies try to wander.
- Quiet route: a wanderer offends if any tile of its patrol loop is within the clearance; it stops
  patrolling and is moved like the others. Wake radii (max 3) are inside the existing 5-tile
  clearance. Zombies that will be moved off the quiet route no longer count as loud-route guards,
  and guards placed on the loud route stand still.
- Few wanderers survive the quiet-route pass on the small map (0-2); the district usually keeps 1-4.

### 8f map sizes, minimap, camera hook, bench
- Map sizes are data only (block 40x28, district 72x48, final 56x40). The generator is tested on
  24x16 up to 90x60 (`tests/mapgen.test.ts`).
- Minimap (`src/ui/minimap.ts`): a DOM canvas in the top-right corner under the top bar, redrawn
  ~6 times a second from sim state plus the renderer's fog memory (passed through `ViewRequests`).
  Shows remembered ground/walls/doors, unsearched containers of entered buildings (and seen outdoor
  ones), the squad, hint circles / known items, the extraction zone (or its hint) and the camera's
  view rectangle. Tap/click centers the view. It starts collapsed on screens narrower than 700px;
  a map button toggles it, a soldier button jumps to the squad's centre.
- Camera hook `CAMERA.maxZoomOutTiles` (`src/data/camera.ts`) is `null` (off). When set, the camera
  cannot zoom out past that many tiles across.
- `npm run bench` runs the district sim for 3 seeds with 40 zombies: avg ~0.05 ms/tick,
  p99 < 1 ms (budget: avg < 4 ms).

### 8g reinforcement pressure
- `MissionConfig.pressure` (`src/data/pressure.ts`): block 90 s / every 75 s / 2-3 / max 8; district
  120 s / every 60 s / 3-4 / max 16; final, block-clear and test missions: none (block-clear would
  otherwise never be "clear").
- A group comes from one seeded edge tile (outer ring first, up to 3 tiles in, outdoors only) that
  no soldier sees and that is at least 10 tiles from every soldier. Members that the squad would see
  are dropped. If no tile qualifies, that group is skipped and the timer restarts.
- A quarter of each group (rounded down) are Runners, the rest Walkers.
- They investigate the last gunshot of the mission (`world.lastLoudNoise`), else a seeded random
  street tile.
- A "Reinforcements" log event fires (no camera target: the player doesn't know where they are).
  The HUD line "Reinforcements: next in M:SS" appears only after the first group and hides once
  `maxTotal` is reached.

### 8h report, HUD and UI hooks
- `MissionReport.explore` (`src/sim/reportExplore.ts`): explored %, buildings entered / total,
  containers searched / total, loot by resource and by container kind, doors opened, reinforcement
  groups, first contact second, and phase time. Phases are simple: `exfil` once the objective items
  are in hand (retrieve/collect only), else `interior` while any living soldier stands on a building
  tile, else `approach`. Time outside after the first entry counts as approach.
- New timeline kinds: Loot, BuildingEntered, Reinforcements (all capped by `REPORT.timelineCap`).
- Mission end: three more tiles (Explored, Containers, Loot found) on maps with buildings or
  containers. The loot tile shows the item count with the resource list as its note. New insights
  (data rules): most loot came from X (>= 3 items, >= 50% from one container kind), only N% explored
  (success, < 30%), reinforcements arrived at m:ss.
- HUD: a "Search" button (and R key) appears in Actions when a selected soldier stands within
  search range of a known, unsearched container. A toast "+1 M4 magazine" shows when a search finds
  something. Door states, container icons, the search ring, hint circles and the collect tracker
  came with 8a-8d.
- Briefing: building types present on the map (from the generated map, contents hidden) next to the
  loot band. The map size band is the existing area label ("Small area"), so no second size row.
- Run end totals: "Supplies found in missions" (items found, success only) and "Supplies paid at
  extraction" (ammo/medkit rewards). Older saves without these fields count as 0.
- Help: new "Exploring" tab (fog memory, hints, doors, searching, loot only goes home on success,
  reinforcements) plus Search and Minimap rows in the controls list.

### 8i docs, dev tools, playtest
- Dev menu: Open all doors, Give 1 of each resource (into the mission stash, counted as found),
  Teleport to building N (cycles through building ids), Spawn reinforcements now (next group
  arrives and the timer restarts; disabled when the mission has no pressure or it is used up).
  All are sim commands, so replays stay exact.
- Loot tuning from the playtest: `lootFill` block 0.55 -> 0.75, district 0.35 -> 0.55, which puts
  the explore bot's income share from containers at 63-71% (target 60-75%).
- `scripts/playtest/missionBots.ts`: explore bot (sneak, Hold fire, Free once chased, searches the
  nearest known containers for 120 s on a block / 200 s on a district, then the objective) and rush
  bot (walk, Free fire, shortest path, no searching). `npm run playtest` prints the protocol table
  (`playtest-maps.txt`); `tests/rushBot.test.ts` logs rush vs explore on 20 district seeds without
  failing CI.
- Open: rush is still too safe (it loses a soldier on about 10% of district seeds, target 50%) and
  very fast; the explore bot spends more ammo than the rush. Not tuned further here: the next
  balance pass needs human playtests (see README "Playtesting maps").

## TASK 9

### 9a: asset pipeline
- **No pack yet.** `art-source/` was empty, so nothing was downloaded (asset policy rule 4). Every ArtKind
  has a procedural drawer (`src/render/art/draw/`) and the game ships zero image files. The pipeline
  (mapping format, atlas pack, loader, coverage table, manifest tests) is ready for a pack.
- **ArtPack paints into a Canvas2D context**, not into Phaser objects. Procedural and atlas packs then
  share one path: `ArtLibrary` makes one Phaser canvas texture per `kind:variant:state`, lazily, asking
  the loaded pack first and falling back to procedural per kind (so a half-mapped pack works).
- **Texture resolution:** 64 px per tile (`VISUALS.textureTileSize`), drawn into 32 px world tiles.
  Crisp at DPR 2 up to 1x zoom; at 2-3x zoom procedural shapes soften slightly. Simplest option that
  stays inside the texture budget.
- **Mapping keys** are `kind`, `kind:state` or `kind:variant:state`, most specific first.
- **`scripts/build-atlas.ts` skipped** (optional in the spec): with no pack there is nothing to pack, and
  it would need an image dependency. Packs can be added as their own sheets for now.
- **Coverage:** `artCoverage()` is the data behind the dev console table (logged at boot in dev) and
  the art board (9i).
- **Manifest** `public/assets/manifest.json` holds `packs` and `files`, plus the 3 MB budget and the
  2048 px page limit that `tests/assets.test.ts` checks.

### 9b: rendering foundation
- **Draw order** lives in `src/render/art/layers.ts`. The static part (ground, decals, floors, shadows,
  props, walls, wall edges) is resolved by the pure `buildMapArt(map, seed)` and baked by `MapBake`.
- **Chunks:** 16 x 16 tiles per RenderTexture, baked at min(DPR, 2) px per world px. Pieces that cross a
  chunk border are stamped into each chunk they touch, so there are no seams. District at DPR 2 is
  15 chunks, about 57 MB of texture memory; City block about 18 MB (under the 96 MB budget).
- **DPR:** the canvas is min(devicePixelRatio, 2) x the CSS size (`Scale.NONE` + zoom 1/dpr, resized on
  window resize). Pointer and camera coordinates are game pixels; `CameraControl.zoom`, zoom limits and
  every "screen px" constant (drag threshold, pick radius, edge-arrow margins, keyboard pan) stay in CSS
  px. Checked tap-to-select at DPR 1, 2 and 3 (3 is capped to 2). `?dpr=1` forces a ratio for testing.
  `roundPixels` stays off: the art is not pixel art.
- **Grading:** WebGL uses a camera colour matrix (saturation -0.25, contrast +0.08, cool tint
  0.94/0.98/1.06) plus a 0.28 vignette. It also greys the markers a little; accepted, marker colours
  were picked to survive it. Canvas has no post effects: textures are graded when made (fixed for the
  mission, no vignette). Settings: "Visual style: Grim / Original colors", default Grim.
- Boot and bake times are logged in dev builds (`[boot]`, `[render]`).

### 9c: ground, floors, walls, doors, windows, roofs
- **Ground is decided in render** (`groundArt.ts`): the sim only has Street / Sidewalk / Interior.
  Street class Alley = cracked alley asphalt; pavement next to a street = sidewalk with a curb on the
  street side; other open ground = lot or grass (4 x 4 tile cells with a ragged edge, 40% grass; trees
  always stand on grass). Lane dashes on main roads at least 3 wide, crosswalks where a road meets a
  crossing, sparse cracks/stains/manholes/debris (9%).
- **Floors per building type** (`src/data/art/buildings.ts`); the parking garage uses parking asphalt.
- **Walls** are one neutral top-face texture multiplied by the building tint (pre-tinted textures, so it
  also works in Canvas), plus a light top/left edge and a dark bottom/right edge, and a baked shadow on
  the floor below/right of every wall.
- **Doors** are images (`DoorView`) that swap texture on open, using the fog-memory state. They now sit
  **below** the roofs (audit #15). The roof edge carries a light entrance mark at every door instead.
- **Roofs** (`RoofView`): one baked texture per building (roof kind and tint per type, parapet,
  entrance marks, type glyph in the centre). They fade out in 350 ms when the building is first
  entered (instant with reduced motion). Dev "Reveal map" still removes all roofs.
- **Depths** now all come from `LAYER`. Objective markers stay above the fog (deliberate deviation from
  the spec order) so the goal is readable in unexplored areas.
- Ground variants differ in detail and barely in tone: a stronger tone difference read as a checkerboard.

### 9d: props and containers
- **Vehicles** (sedan, van, pickup; compact for parking-garage bays) in 5 muted colours, 30% wrecked
  (burnt patches, dark glass, a wheel missing), lying along the street. A car with a searchable trunk
  is turned so its rear sits on the trunk tile; the trunk overlay faces the same way.
- **Cover height is visual only** (gameplay is unchanged: every prop can be shot over). Low pieces
  (jersey barriers, sandbags, rubble, tables) are lighter with a top highlight and a short shadow;
  bulky ones (vehicles, dumpsters, trees, pumps, shelves) are darker with a longer shadow
  (`src/data/art/props.ts`).
- **Interior furniture** comes from the building type's list (beds and desks in a clinic, lockers and
  cells in a police station...).
- **Containers** are images per kind with two states. Unsearched: bright rim and a warm corner mark,
  the one "search me" sign used everywhere (also the legend and the zoomed-out POI icon). Searched:
  open, dimmed, no mark.

### 9e: markers and effects
- **One marker language** (`MARKERS` in `src/data/visuals.ts`, drawn by `MarkerPen`): every stroke
  has a dark outline under the colour, line widths are in screen px, and marker sizes grow when
  zoomed out up to 1.6x. Orders amber (solid path + chevron; queued = dashed), focus white crosshair
  brackets (amber while queued; was red, which clashed with threat arrows, audit #18), extraction
  hatched green-grey with a helipad ring and a slow pulse (none with reduced motion), item a case on a
  cyan plinth ring, hint a dashed cyan circle with "?", container the warm corner mark, noise a thin
  red-orange ring (shots only), threats and reinforcements red-orange chevrons.
- **Hint fill is 12%, not the spec's 35%**: 35% hid the ground under a large hint circle.
- The spec's "1 px light edge" is left out: on the dark map the dark outline alone already separates
  markers, and a third stroke made thin lines look fuzzy.
- **Labels** keep a fixed 12 px screen size with a dark stroke (audit #10).
- **Effects** run on sim ticks (frozen by the pause): muzzle flash 2 ticks, impacts 4, hit flash 3
  (light disc over the zombie), door dust 8, death stains fading over 20 s with at most 40 kept. All
  from capped pools (`FxPool`). No screen shake.
- **Reinforcement direction:** render notices the new zombies when a Reinforcements event arrives and
  puts a red-orange chevron for 8 s on the map edge they came from (edge-of-screen arrow when off
  screen). The sim is not changed for this.

### 9f: fog and lighting
- **Soft fog:** a 1 px-per-tile alpha mask is upscaled with canvas smoothing to 4 px per tile and drawn
  with linear filtering, so edges fade over about one tile. Unseen 92%, remembered 55% (40% in high
  contrast), visible clear. Remembered ground is darkened, not desaturated: a desaturating overlay
  would need a second post pass; the grim grade already mutes it.
- **Outside the map** is darker than unseen fog, with a thin grey border on the map edge (audit #12).
- **Interiors** are darkened 12% in the baked map; **shots** light the ground around the shooter for
  3 ticks (additive glow, radius 2.2 tiles). Vignette and cool tint come from the grade (9b).
- `AMBIENT_TINT` has one tier for now; the hook takes the mission tier when tiers get their own light.

### 9g: reading the map
- **Legend** is generated from the art registry (`legendGroups()`): marker rows from `MARKERS`, kind rows
  from kinds flagged `legend`. Swatches are painted by the active pack, so a sprite pack updates the
  legend for free. Opened from a button in the minimap bar and from Help.
- **Inspect card** is HUD DOM, not a Phaser object, so it stays crisp and readable at any zoom. Hover
  400 ms or `I` on desktop; long press 500 ms on touch. The long press is timed in wall clock, not frame
  deltas: slow phones clamp frame deltas, which made the press take far longer than 500 ms. A long
  press never also moves the squad; a plain tap is still a move order. The card only describes what the
  squad has seen: unseen tiles read "Unexplored", and a zombie out of sight is not named.
- **Zoom LOD:** below 20 px per tile, unsearched seen containers, the objective item and the rough
  location get 18 px icons that crossfade in over `LOD.fadeMs`. Decals stay (they are baked into the
  map chunks and are cheap); hiding them would mean a second bake.
- **Roof labels** ("SHOPS", "CLINIC") show under the roof glyph above 26 px per tile, at a fixed screen
  size. They only show on roofs that are still on, so they disappear when the squad enters.
- **High contrast** also makes map markers 20% larger with a wider dark outline.
- **`?grayscale=1`** greys the whole page (CSS filter) to check that shapes, not colours, carry meaning.

### 9h: unit overlays
- **`UnitArt`** (`src/render/art/unitArt.ts`) draws bodies only. (TASK 10c replaced the 9h Graphics
  version with a texture-based one; see below.) Selection, hold, hit flash, badges, labels and health bars stay in the views, so a sprite set
  replaces bodies without touching the marker language.
- **Zombie badges** at a fixed screen size above the body: sleeping, wandering, investigating, chasing.
  Standing zombies, the default, get no badge to avoid clutter. The state comes from `zombieState()`,
  shared with the inspect card.
- **Soldier markers** use `MarkerPen`: the selection ring, hit ring and hold brackets are outlined strokes
  in screen px, like orders and objectives, so they read at any zoom.
- **Ghosts** keep the dashed outline and "?", now with a dark outline and a fixed screen size.

### 9i: art board, docs, summary
- **Art board** is a dev preview route (`?screen=artboard`), not a separate page, so it reuses the
  preview plumbing and needs no extra build entry. Grading on the board is applied to pixels with the
  same matrix as the game's post effect; the vignette is left out (it is a screen effect).
- **Summary of TASK 9:** every map object goes through the `ArtKind` registry and an `ArtPack`; no image
  file ships yet, so the procedural pack draws all 79 kinds and the manifest is empty. Swapping in a
  sprite pack is a mapping change, checked on the art board. `src/sim` is unchanged since the start of
  TASK 9 (`git diff` empty).

### 9i: manual check (done in headless Chromium, desktop 1280x720 and phone 390x844 / 844x390)
- [x] Map reads at start zoom and fully zoomed out on both missions (before/after screenshots).
- [x] Closed vs open doors, searched vs unsearched containers differ in greyscale (`?grayscale=1`).
- [x] Hover card after 0.4 s and with `I`; long press on touch opens the card and does not move the squad.
- [x] Legend opens from the minimap bar and from Help; every row has a swatch.
- [x] Zoomed out: container and objective icons at a fixed size; zoomed in: roof labels.
- [x] Zombie badges, ghost "?", selection and hold markers visible in combat.
- [x] Grim / Original switch in Settings; art board renders every kind with no console errors.
- [ ] Real phone check (DPR 3, low-end GPU): not possible here.

## TASK 10
- **No character pack:** `art-source/` has no packs, and the asset policy forbids downloading, so every
  unit is drawn by the procedural fallback. The sprite path is implemented against the mapping format
  and tested with fixtures; it lights up when a pack mapping is added.

### 10a: sim additions
- **Facing** is 0..15 (22.5 degrees), 0 = east, clockwise on screen. It is updated once per tick after
  movement (`stepFacing`): a soldier faces the zombie it targets, else its next waypoint, else keeps it.
  A zombie faces its next waypoint, else the soldier it is attacking. Nothing in the sim reads it, so
  balance is unchanged (all earlier tests pass untouched).
- **Timestamps:** `lastShotTick` (soldiers), `lastHitTick` (everyone), `lastAttackTick` (zombies, existed),
  `diedAt` (existed). Reload, search and heal progress are already in the state (`reloadLeft`, `search`,
  `heal`), so no extra start ticks were added.
- **Origin:** a zombie records `'street'` or the building type of the tile it spawned on.

### 10b: animation model
- `pickClip` (`src/render/units/animator.ts`) is pure and reads only sim state plus the previous
  position. "Moving" means the unit moved since the last frame by more than 0.005 tiles, not "has a
  path", so the clip switches to idle the tick a unit stops (no sliding feet).
- Looping clips use the sim tick plus a per-unit hashed phase offset; one-shot clips (shoot, hit,
  attack, death) count from their event tick. Both are sim ticks, so pause freezes and 2x doubles.
- Zombies got a separate `sleep` clip (falls back to `idle`), so a pack can draw a slumped pose.
- `hit` is an overlay flag (`hit: true`) on top of the base clip rather than a clip that replaces it:
  a 0.2 s flash should not interrupt a walk cycle.
- Runners use `run` always; walkers use `run` only while chasing (`shamble` otherwise).

### 10c: sprites and procedural bodies
- `UnitArt` now returns a texture + frame per unit and animation pick. `SpriteUnitArt` reads a character
  pack mapping (`src/data/art/unitPack.ts`); any kind or clip it lacks goes to `ProceduralUnitArt`, which
  paints one overhead body per appearance and pose (facing east) and is rotated by the sprite. No pack is
  mapped, so all bodies are procedural.
- The procedural motion layer (sway, recoil, attack lunge, death collapse) only runs for procedural
  frames; a sprite clip is assumed to carry its own motion.
- **Bodies are pooled `Image`s**, one per unit id, depth `units + y/mapHeight * 0.05` (y-sorted inside
  the units layer), corpses at `stains + 0.5` (below the living, above blood). Culled 2 tiles outside the
  camera. Newest 80 corpses kept.
- **No position interpolation:** the renderer never interpolated between ticks; adding it is separate
  from art. "Moving" for the animator is measured per sim tick, so the clip is stable between frames.
- **Outlines** are baked into each texture (8 offset copies of the silhouette): light for soldiers, dark
  red for zombies, so the two read apart in grayscale.
- **Role chip:** the role letter moved from the body centre (where the face is now) to a small
  role-coloured disc beside the body, at a fixed screen size.
- Overlays (selection, hold, hit ring, badges, focus brackets) stay in their views and are positioned from
  the unit position, which is the sprite anchor.

### 10d: individual soldiers
- `SoldierLook` (`src/data/units/looks.ts`) lives in the run save, the `SoldierDef` and the world `Unit`, so
  TASK 11 portraits can read it. Generated by `generateLook` (`src/sim/look.ts`) from
  `deriveSeed(runSeed, 'look', id)`; the starting four are hand-picked to read apart (helmet, cap,
  bandana, beanie; four uniform colours).
- **Old saves:** the run save version stays 2; `migrateRun` fills a missing `look` from the seed and id
  instead of discarding the save. Survivors in old saves get military looks (we can't tell they were
  survivors); only clothes differ.
- **Uniqueness** is measured as the share of soldier pairs that look identical (about 1 in 26 000 with
  the current palettes; threshold 0.1%), because with 10 000 ids some repeats are unavoidable.
- **Role** reads from gear, not colour: plate carrier (Assault), long scoped rifle (Marksman), backpack
  with a cross (Medic), plus the role chip. The look's accent colours the patch/vest.
- **Recolour by mask** (`recolor.ts`) is implemented for sprite packs and unit-tested on pixel arrays;
  procedural bodies are painted in the look's colours directly, one texture per look and pose.
- Tracers and muzzle flashes start at the weapon tip (`MUZZLE` per weapon) instead of the body centre.

### 10e: zombie variants
- Variant = `hash(zombieId, mapSeed) % perType` (6 Walker, 4 Runner). The variant index, the type and
  the outfit set seed the skin tone, the outfit from the set, torn clothes (40%) and a +-4% size jitter.
  Cosmetic only: a hash, never `Math.random`.
- **Context outfits** (`src/data/units/outfits.ts`): clinic -> medical, police -> police, warehouse and
  gas station -> workwear, school -> casual, everything else and the street -> civilian. Each outfit has
  a chest accent (badge, cross, stripe) so sets differ in shape detail too, not only colour.
- **Silhouettes** without a pack: Runner is smaller (0.9), narrower shoulders and leans forward with
  longer reaching arms; Brute (placeholder) is 1.4x with wide shoulders; Screamer (placeholder) leans
  back with arms down. Sleeping zombies are a curled oval; awake ones reach forward when moving.

### 10f: unit board and summary
- The unit board is a DOM page that paints with the same painter, poses and motion as the game, so it
  needs no Phaser scene. It shows the procedural bodies; with a pack it flags each kind "sprite".
- **Missing sprites:** every unit kind (`soldier.assault`, `soldier.marksman`, `soldier.medic`,
  `zombie.walker`, `zombie.runner`, plus the `zombie.brute` and `zombie.screamer` placeholders) is
  procedural, because no character pack is in `art-source/`.
- **Manual check** (headless Chromium, desktop and emulated phone): soldiers read apart by headgear,
  uniform and gear; facing and aiming are visible; pause freezes animation; sleeping zombies read as
  curled ovals with a badge; grayscale keeps the light vs dark-red outline. Not checked: frame rate on
  a real mid-range phone with 60 zombies, and a GIF.

## TASK 11

### 11a: soldier model
- New run fields: attributes (role template + seeded -1..+2), rank, xp, traits (0-2 rolled from active
  traits, 35% per slot), equipment, service record, background; `run.armory`. Save version 3.
  `migrateRun` upgrades v2 saves (also filling the TASK 10 look) instead of discarding them.
- **Migrated soldiers get no traits:** traits are rolled when a soldier joins; inventing them on load
  would hand out free power to old saves. Their record starts from the old kill and mission counts.
- Role templates stay close to 5 (each role +1/-1 in two attributes) so new squads are near today's
  balance; a soldier with all fives plays exactly as before (11b tests this).
- `equipment.utility` always has the maximum number of slots (2), with null for empty or locked slots;
  rank gates decide which can be filled (11c). Backgrounds are flavour only, and recruits prefer one that
  fits their role.

### 11b: stats pipeline
- `computeEffectiveStats` (`src/sim/stats.ts`) returns the stats and the list of modifier sources (for
  the sheet). The world stores them on each unit (`unit.stats`), and every sim path that used role or
  weapon numbers now reads them: sight, engage range, accuracy, reload, magazine, damage, damage taken,
  footstep noise, wake radius, shot noise, medkit time. With default inputs every multiplier is exactly
  1 and every addition 0, so single missions and default soldiers replay identically (tested).
- `SoldierState.maxHp` is the effective max HP. It is set when a soldier joins and recomputed with
  `refreshMaxHp` when rank or gear changes; damage taken is kept.
- **Perception's "idle-zombie detection" part** is computed (`detectMul`) but not used by the sim:
  soldiers already see every zombie in sight range, idle or not, so there is no separate spotting reach
  to scale. Perception therefore improves sight (+3% per point) for now.
- Clamp ranges are in `STAT_LIMITS`; zombie damage is rounded after the armour multiplier.

### 11c: items and equipment
- Items are separate from the resource registry: stackables (ammo, medkits) stay resources, gear is
  `run.armory: ItemId[]` plus each soldier's `equipment`. No durability.
- Weapons are listed as items but the weapon slot is not swappable yet (Equip on it is rejected).
- Gear sources: a new `item` loot entry in container tables (low weight, about 1-2% of house containers,
  higher in police, clinic and warehouse with their own pools); a fourth cache bundle "Gear" naming the
  piece; and a camp quartermaster who hands out one piece on arrival (no choice, to keep camps simple).
  Picks derive from the run seed (caches, camps) or the map RNG (containers), so they are deterministic.
- Found gear joins the armory on success only, like the stash. A fallen soldier's equipment stays on the
  memorial entry and is lost.
- Equip/Unequip are allowed in map, briefing and camp phases (not on the cache or result screens; the
  next map screen is one tap away). Swapping returns the old piece to the armory. Max HP is recomputed
  with `refreshMaxHp` (damage taken is kept). Every change is logged (`equip` / `gear` run-log entries).
- Adding the item entry changes which containers roll what for a given map seed (same seed still gives
  the same loot).

### 11d: XP and promotion
- XP numbers live in `src/data/xp.ts`. The kill "tier factor" is the run node's tier (1.0 at tier 1 up
  to 1.5 in the final), not a per-zombie-type value: Runners and Walkers give the same XP.
- Mission XP is computed by `missionXp` (`src/sim/run/xp.ts`) from the report's per-soldier stats. Two
  fields were added to the sim report for it: containers `searched` and objective items `carried` out.
- Survivors get "survived" XP on any outcome; objective, silent and carried XP need a success. Totals are
  rounded per mission. The dead get nothing; their final rank stays on the memorial.
- Leftover XP carries into the next rank; promotions can chain; at max rank XP is 0 and stops. Rank HP
  bonuses apply at once (`refreshMaxHp`, damage kept).
- The end screen shows an XP column only in run mode: total, breakdown on tap, and "→ Rank n" with the
  new bonuses (full "Promoted: ..." text in the tooltip and the copied summary).

### 11f: service record
- `updateRecord` (`src/sim/run/serviceRecord.ts`) runs in `CompleteMission` for every soldier who went
  in, dead or alive. A mission counts for the dead too (they were there). `missionIndex` is the run's
  mission number including failed ones.
- Events (rules in `src/data/recordEvents.ts`): joined (starting squad) / recruited, first kill, kill
  streak (5+ in a mission), wounded (25%+ of max HP taken), close call (alive at <= 10% HP), carried the
  objective item out, silent mission, promoted, fell (cause and mission second from the report).
- At most 30 events; when full, the oldest go but the joined/recruited line stays.

### 11e: character sheet
- One sheet component (`src/ui/sheets/soldierSheet.ts`) for all entry points: the i button on run-screen
  squad rows (map, briefing, camp, cache, result), the fallen list, mission end squad names (run mode),
  the run end roster and memorial, and in a mission U (selected soldier, else the first alive) or
  holding a squad card for 0.5 s. Single missions have no run, so the in-mission sheet shows a default
  soldier (rank 0, base attributes) built from the unit.
- Mission end squad names open the sheet only in run mode (single-mission end screens have no soldier
  records to show).
- The sheet keeps its own copy of the run and advances it with the same pure reducer as the screen
  behind, so Equip / Unequip / fire mode update both.
- In a mission the sheet is a snapshot taken when it opens (it does not live-update HP). It never pauses
  on its own; it has a Pause button and Select / Center camera quick actions. Fire mode is changed with
  the HUD's Fire button there; the sheet's fire mode buttons set the soldier's personal default for the
  next missions (new `SetFireMode` run action, used at mission start).
- Desktop (900 px+): a right-side panel, identity left and tabs right. Phones: the usual bottom sheet,
  one column. Better/worse uses ▲/▼ plus the words, not colour alone.
- Portrait: a front-facing bust painted on a canvas from SoldierLook (skin, hair, headgear, uniform,
  patch colour), darkened for the fallen.
- Hotkey U was free (I = inspect, E = heal).

### 11g: bestiary
- Dropped for now (optional in the spec). Zombie info stays in the inspect card and Help.

### 11h: tuning and dev tools
- `xpToNext` raised to 26 / 34 / 42 / 52 / 64. Bot playtest (6 runs, `npm run playtest`): about 16 XP
  per soldier per mission, one promotion per 2.6 soldier-missions; final ranks R0 5, R1 9, R2 13,
  R3 7. The bots play silent most of the time (75% silent missions), so a human will level a bit slower.
- Gear rates: containers hold gear about 0.2 times per small map and 0.45 per large map (20 seeds),
  plus one piece per camp and an optional cache bundle. The run bot does not search or equip, so its
  results say nothing about how much gear changes outcomes; that needs a human playtest.
- Dev tools live on the character sheet (Overview, run mode, when "Show dev tools" is on).

## TASK 12

### 12a: events for barks
- Bark-only events (`ReloadStart`, `LowAmmo`, `CommandApplied`, `SearchDone`, `NoiseBurst`) are a
  separate `BarkEventType`; the event log, auto-pause and their strings only cover the log events.
- `Contact` now names the nearest living soldier who sees the zombie (`unitId`) and the compass
  `bearing` from them. Bearing uses no trigonometry (exact on every engine); a delta exactly on a sector
  edge counts as the axis direction; (0, 0) is N. North is screen up.
- `LowAmmo` fires when a reload uses the last spare magazine (so once until refilled).
- `CommandApplied` is one event per order, for its first living soldier (not one per soldier, to keep
  the buffer small); walk/fire-mode/formation changes are not announced. No Retreat order exists yet, so
  the `retreat` kind is reserved.
- `SearchDone.found` is 1 when the container had anything (resources, intel or gear).
- `NoiseBurst` reuses the report's burst rule; the last soldier to fire answers for it.
- `SoldierDown` keeps `unitId` = victim and adds `params.victimId`; the bark layer picks the nearest
  living soldier.
- Event buffer raised from 32 to 64 (barks add events; 2x speed).

### 12b: bark selection
- Data in `src/data/barks.ts` (kinds, priorities, categories, rules), lines in `src/i18n/enBarks.ts`
  (2-3 variants each). Variant = FNV hash of soldier id, event tick and kind.
- Rules as specified: 4 s per-soldier cooldown (priority 90+ ignores it), same kind from the same
  soldier suppressed for 10 s, quiet first 3 s, at most 2 bubbles (a higher priority replaces the
  lowest), the dead are silent; a death is called by the nearest living soldier within 8 tiles.
- One bubble per soldier: a new line from the same soldier replaces their older one unless the older
  one has higher priority.
- "More than 3 candidates in one second": from the 4th candidate on, a line only gets in if it
  outranks a bubble on screen, so the top two stay.
- `ObjectiveReady` has no soldier in the event; the first living soldier says it.

### 12c: bubbles, log, settings
- Bubbles are drawn by `src/render/barkView.ts` (a pool of 3 Graphics+Text pairs) from a pure layout
  (`src/ui/barks/bubbleLayout.ts`). They sit on the overlay layer above fog and roofs, below badges,
  at a fixed screen size (13 px text, 15 px in high contrast), above the health bar.
- Timing is in sim ticks from the event tick: pause freezes a bubble, 2x shortens it.
- Text is the bare line only when the speaker is selected and no other bubble is close; otherwise
  "Callsign: line". Close bubbles stack upwards instead of overlapping.
- The bubble outline uses the squad colour once 12e adds it (neutral grey until then).
- Important barks are copied to the event log as "Callsign: line" in italic grey. When expanded, the
  log shows a "Voices" chip that filters to them. Hidden when barks are off or the log option is off.
- Settings: "Unit voices" Off / Important (default) / All and "Show voices in event log" (on).
- The canvas is already outside the accessibility tree; voice lines reach screen readers through
  the event log's polite live region instead.

### 12d: callsign rename
- Validation (`src/sim/run/naming.ts`, pure): trim, collapse spaces, 2-12 characters (counted as
  code points), letters/digits/space/hyphen/apostrophe (`\p{L}\p{N}`), unique ignoring case against
  everyone else in the run, the fallen included, so a fallen soldier's name is never reused.
- `SoldierState.defaultCallsign` is set on the first rename (absent = never renamed) and drives
  "Reset to ...". No save version bump: the field is optional.
- The run log gets `{ type: 'rename' }` entries without names; the count is the number of entries.
- Where: pencil in the soldier sheet header (run screens), pencil on each row of the run squad panel,
  and the squad setup screen (12e). Not offered during a mission or on the result screen; the reducer
  rejects it there too. The in-mission squad card long-press keeps opening the sheet (read-only names)
  so a long-press can't rename someone mid-fight.
- Single missions and new runs use overrides from `evacuation.squad.v1` keyed by soldier def id.
  Invalid or duplicate stored overrides are skipped, so the squad always loads.

### 12e: squad colour and name
- 8 colours in `src/data/squadColors.ts` (steel blue default). All are light pastels: the test
  checks 3:1 against every street/lot/grass ground colour and the fog. Mid-grey sidewalk is the
  hardest background, which is why none of them is saturated or dark.
- `RunState.squad` is optional (no save version bump); `squadIdentity()` fills defaults for old
  saves. `SetSquadIdentity` ignores invalid parts and is allowed in every phase.
- The colour is used for: selection ring (keeps its dark outline, so high contrast already gets
  a dark edge), minimap dots (role colour in the centre), squad card top bar, run squad panel header
  and name, mission-end squad table lines, sheet portrait frame and bark bubble outlines. It is set
  once per screen through `applySquadTheme` (CSS `--squad` plus a render pref).
- Soldier body outlines stay light grey (TASK 10 readability rule); the ring carries the colour.
- The setup screen opens after "New run" (Start run / Back) and from Settings → Squad (saves as you
  go). It edits the stored prefs that new runs and single missions start from; a run in progress
  keeps its own copy. The squad name default "Squad" is content data in `src/data/naming.ts`.

### 12f: wrap-up
- Dev "Trigger bark" uses the selected soldier (or the first living one) and skips every rule but
  the bubble cap; "Spam bark events" feeds 8 made-up events through the full rules.
- `src/sim` changed only in 12a (plus the run reducer's new actions, which live in `src/sim/run`).
- Bubbles are clamped to the screen edge so a soldier at the edge of the view keeps a readable line.

## TASK 13

### 13a: shelter state, run v4, settlement
- Work happens on branch `claude/base-resources` (maintainer's test branch for the shelter).
- `BaseState` (`src/sim/base/types.ts`) is stored under `evacuation.base.v1`. `parseBase` validates
  every field it relies on; anything else (wrong version, negative counts, unknown or missing core
  modules, slots out of range) discards the base, a fresh one is made and the UI shows a notice once.
- The base seed is made by the UI (`Date.now` + `Math.random`), never inside `src/sim`.
- `RunState.reserve` and `RunState.armory` became `pack.resources` / `pack.items` (save version 4).
  v2/v3 saves convert: reserve -> pack.resources, armory -> pack.items, no provisioned snapshot.
- `runCounters` (Workshop ammo bench, Infirmary medkits) live on the base and reset at
  StartExpedition.
- Settlement (`settleRun`) is pure and idempotent through `run.settled`; the summary is also kept on
  `run.settlement` so the debrief can be shown again after a reload.
- A soldier brings home their spare magazines plus the loaded one if it is at least half full
  (loose rounds are not tracked). The role weapon is not a stock item and never returns; armor and
  utility items go to the base armory.
- The resource registry already gets the 13b fields here (weight, banked, cap, category) because the
  base stock needs them; 13b adds the loot side.
- Watchpost L2/L3 costs were not specified: scrap 8 + parts 4, scrap 10 + parts 5.

### 13b: resources and loot
- Registry fields: `weightKg`, `banked`, `stockCap` and the category (kept in the existing `kind`
  field: ammo, medical, material, food, intel).
- Materials are a second, independent roll per container (`LootTable.materials`), made only in
  shelter runs (`MissionSetup.shelter`). The TASK 8 roll for ammo, medkits, maps and gear is unchanged
  and comes first, so single missions and runs without a base keep their loot exactly (acceptance:
  "TASK 1-12 behaviours unchanged when no base is used").
- The TASK 8 map-reveal loot kind was called `intel`; it is now `map` so it can't be confused with the
  intel resource.
- Mission-end rewards stay ammo/medkits/survivors/gear for now (the spec allows scrap/parts; left out
  to keep the reward screen unchanged until the bots show whether income needs it).

### 13c: carry weight
- Weight is tracked only in shelter runs (`MissionSetup.shelter`, set when the run has a
  `provisioned` snapshot). Single missions and runs without a base move and sound exactly as before.
- Encumbrance is squad-level: one load fraction (everything carried / capacity of the living
  soldiers) gives one speed and footstep-noise factor for all of them, so formations stay in step and
  the player manages one number. Speed factor multiplies the existing gait/formation speed.
- Magazines weigh what one unit of their ammo resource weighs (rifle 0.5, DMR 0.6, PDW 0.35 kg);
  loaded magazine counted as full. Medkits in the pack are counted live as the medic uses them.
- Searching takes contents unit by unit in registry order while they fit, then gear. Leftovers stay
  in the container (`partial`, still marked as unsearched on the map) and a "Too heavy" line is logged.
  Stats, intel and the report count a container on its first search only; piles and caches never.
- `DropLoot` drops at the first selected living soldier (or the first living one). Dropping onto a
  tile that already has an open pile adds to it.
- A fallen soldier's cache holds their spare magazines and worn gear (the loaded magazine is lost
  with the weapon). Recovered gear goes home like found gear. If the survivors are then over capacity,
  hauled resources are dropped heaviest first (ties by id), then found gear heaviest first.
- The haul is `world.stash` (renamed in docs only, to keep TASK 8 code unchanged).

### 13d: modules, slots, crafting
- `applyBaseAction` (src/sim/base/actions.ts) is pure; any invalid action returns the same object.
- Slots are numbered 1..`slots`; Build names the slot. Demolish refunds half of the scrap and parts
  spent over all levels (rounded down), clamped by the storage caps like any income.
- Workshop L3 discount: each cost x0.8 rounded, at least 1 (scrap 1 stays 1).
- Crafting refuses when the result would not fit under the stock cap (nothing is wasted silently).
  Gear goes to the armory, which has no cap.
- Ammo bench cap counts magazines (L1: 2 = one rifle/PDW craft). Counters reset in `startOfRun`,
  which also moves delayed builds one run closer (`buildDelayRuns` is 0 everywhere, so builds are instant).
- Infirmary medkits: the spec gives no cost, so a `medkit` recipe costs scrap 1, parts 1, rations 1,
  limited to 1 (L2) or 3 (L3) per run.
- Watchpost: the first reinforcement comes 20/40/60 s later; L3 makes the first group one zombie
  smaller (at least 1). Passed to the mission through `MissionSetup.watchpost`.

### 13e: provisioning (sim side)
- The loaded magazine comes from the stock too (one per soldier), so the stock is the whole truth about
  ammo. Spare magazines per soldier are capped by the weapon's spare cap; extra goes in the pack.
- Draft candidates: the first four cover every role (2 assault, marksman, medic, order shuffled by the
  seed), extra candidates are random roles. Names come from the survivor name lists; callsigns unique.
- Rations upkeep is paid after the pack's own rations are taken; each missing ration makes one soldier,
  from the end of the roster, start at 70% HP ("Weak").
- `lastLoadout` stores spare magazines and the pack by roster index; "Same as last run" applies it only
  when the stock covers it (items are not re-equipped automatically: the armory may have changed).
- Briefing redistribution is the `ShiftMags` run action (soldier <-> pack, same weapon class).
  Medkits are pack-only, items move with the existing Equip/Unequip actions.
- Module effects (Watchpost delay, Infirmary camp heal) are snapshotted into `run.provisioned.effects`
  at the start, so building during a run can't change it.

### 13f: banking, retreat, settlement (sim side)
- The run reducer stays base-free: on a successful mission it moves banked materials of the haul into
  `run.toBank`; the UI then applies `bankMissionLoot(base, run)` right away and saves both. That is
  BankMissionLoot. It clears `toBank`, so it can't bank twice. Settlement banks any leftover `toBank`
  first, so a won final mission's materials are banked even if the UI never got to it.
- Retreat is a run action, allowed on the run map only, and only in shelter runs. It ends the run like a
  loss (`phase: 'lost'`, `retreated: true`, end log outcome `retreated`); settlement treats it as
  "everything carried returns, no EP".
- Settlement overflow = overflow while banking during the run + overflow while returning/producing.
- Run log: `provisioning` (first entry), `banking` per mission, `retreat`, `settlement`, and the mission
  entries gain `haulPeakKg`, `lootRefusedKg` (counted once per container, when it is first left
  partial) and `encumbrance` time shares.

### 13g: UI
- Main menu: "The shelter" replaces "New run". `?run=<seed>` still starts a plain run without a base
  (old flow, for testing), and Single mission is unchanged.
- The squad name/colour setup no longer opens on the way into an expedition; it stays in
  Settings → Squad (the provisioning screen already has three steps).
- Shelter actions are applied and saved at once; there is no undo besides Demolish.
- The run store keeps the shelter in sync (bank after a successful mission, settle when the run ends),
  so the debrief always shows a settled run, also after a page reload.
- Load chip sits in the HUD top bar, only in shelter runs. Drop buttons issue `DropLoot` through the
  normal command path, so while paused the drop happens on resume like any order.
- Preview routes: `?screen=shelter&fixture=start|built`, `?screen=provision&fixture=...`,
  `?screen=debrief&fixture=won|lost|retreated`.

### 13h: balance, dev tools, summary
- **Summary of TASK 13 rules** (asked for by the spec):
  - Soldiers do not persist between runs: every expedition drafts a fresh squad (starter four without a
    Barracks). Persistent progress is the base: stock, modules, slots, armory, records.
  - Modules build and upgrade instantly (`buildDelayRuns` exists in data, kept at 0).
  - Encumbrance is squad-level: one load fraction for the whole squad sets speed and footstep noise,
    so the player manages one number instead of four.
  - Workshop ammo has a per-run bench cap (Workshop level), so crafting can't replace looting.
  - Overflow is lost: banking or returning above a stock cap discards the excess and the debrief and
    banking log list it.
  - Retreat: only from the run map and only in shelter runs (any layer); carried stock and gear
    return, no EP.
  - EP: +1 per won run; slots 4/5/6/7 cost 1/1/2/2 EP.
- **Emergency loaded magazine (new):** the shelter bot found a soft-lock: a lost run with an empty
  armory and no scrap/parts left the stock at 0 magazines, so no plan could start. Now the loaded
  magazine is drawn from the stock while it lasts and is free when the stock is out
  (`PROVISION.freeLoadedMagWhenShort`). Spare magazines always cost stock.
- **Loot tuning:** materials rolls had a high empty weight; a block map held ~18 kg of materials for
  ~50 kg of free haul, so the cap never bound. Lowered the materials `emptyWeight` per table, raised a
  few amounts and added parts to houses, shops, supermarkets, outdoor and dumpsters. Block maps now
  hold ~33 kg and district maps ~80 kg.
- **Shelter bot** (`scripts/playtest/shelter.bot.ts`, `shelterRun.ts`, `shelterMission.ts`): one base
  per campaign, five runs each. Between runs it builds in a fixed order (Workshop, Pantry, slot,
  Barracks, Storage, Watchpost, ...), expands slots with EP and crafts magazines to the bench cap.
  Provisioning is Auto-fill. Missions: sneak with Hold, Free once chased, search the nearest containers
  until the time budget (block 120 s, district 200 s) or the first "too heavy" refusal, then the
  objective. It retreats on the map from layer 2 if HP < 50%, the squad is under 3, or ammo is gone.
- "Materials banked per won run" is measured as banked plus overflow (what the squad brought home),
  because the bot doesn't spend fast enough and caps would hide the haul.
- Known gaps (bot numbers, not tuned further, wait for a human playtest): materials per won run are
  about half the target because won runs average under 2 looting missions; the first upgrade is always
  affordable after the first run (one mission banks ~10 scrap); spare mags brought is ~100% of stock because
  Auto-fill takes everything; retreats are rare because the bot's retreat rule is cautious.
- Dev tools: hub Fill stock / Empty stock / Add 1 EP / Reset base (confirm); run map Complete run (win)
  (`DevWinRun`); mission Fill haul (`DevFillHaul`, scrap up to the free capacity) and Set load
  50/80/95/110% (`DevSetLoad`, adjusts the pack weight; one button per encumbrance band). All go through
  the reducers or the sim command path, so replays stay exact.

### 13h: manual checklist (headless browser, scripted)
1. First launch -> shelter hub -> prepare -> start, at 360x640: see screenshots.
2. Overloaded plan can't start (review shows the error); Heavy slows and is louder (unit tests in
   `tests/load.test.ts`).
3. Partial search, drop, search again; corpse cache: unit tests (`tests/load.test.ts`).
4. Won/retreated/lost settlement: unit tests (`tests/banking.test.ts`) and the debrief fixtures.
5. Storage full and bench caps: `tests/modules.test.ts`, `tests/banking.test.ts`.
6. Reload persistence: base and run saved after every step; v3 run conversion covered in tests.
7. Single mission unaffected: TASK 1-12 tests unchanged and green; carry weight off without a base.
- **Starting stock lowered (Sono, after 13h):** scrap 10 -> 3, parts 4 -> 2, so a new shelter can't
  build or upgrade anything before the first expedition (the cheapest build, Pantry, needs scrap 5).
  Test: `tests/modules.test.ts` "a new shelter cannot afford any build or upgrade". Bot after the change:
  the first build is still affordable after every first run (one mission banks ~10 scrap).

## TASK 14

### 14a: layout and view-model
- Grid 3 x 3 as in the spec: row 0 Command post, Storage, slot 0; rows 1-2 slots 1-6. Slot cell
  `slotIndex` i is BaseState slot `i + 1`. Initial slots 0-2 are c2, c3, c4; digging out adds c5, c6,
  c7, c8, so locked rubble sits at the bottom right. The elevator shaft links the left column (c0-c3-c6);
  each row has corridors. `validateLayout` checks the unlock order grows one connected region.
- View context (UI memory, not base state): `newlyBuilt` module ids and `draftSeenAt` (runsStarted when
  the draft was last opened). Kept in the shelter view prefs (14b).
- Fill stages: Storage by total weight of all stock vs caps; Pantry rations; Command post ammo mags;
  Infirmary medkits; Barracks squad size out of 5 bunks. Amounts above a cap count as the cap.
- Badges are ordered newlyBuilt, storageNearCap, upgradeAffordable, craftAvailable, draftReady,
  needsPlacement, and cut to 2. Near cap uses the hub strip's 80% rule. `craftAvailable` counts Workshop
  recipes only (not the Infirmary medkit recipe).
- Note: the starting rations (12 of 15) already trip "near cap" on a fresh base; that's true and kept.
- Surface: time of day and weather from `deriveSeed(seed, 'shelter-fx', 'surface', runsStarted)`, so it
  changes between expeditions; weather is clear half of the time. Figures: squad size (4 without
  Barracks L2), one per room activity in shuffled rooms, the rest walk the corridors.

### 14b: scene and screen
- The shelter scene runs in the same Phaser game as missions (second scene key `shelter`); App stops it
  before any other screen (provisioning, run, mission, menu). The DOM chrome is a transparent overlay:
  top = title, EP chip and a one-line stock strip (labels hidden under 720 px, the icon and the title
  attribute stay); bottom = Prepare expedition, Armory / Workshop / Records / List view / Main menu, and
  the dev tools folded under "Dev". The canvas between them shows the cross-section.
- Rooms are baked once per look into canvas textures (backdrop + props + dressing + light), so a frame
  is about 9 room images + a few static layers + one Graphics each for ambient life and fx. Labels,
  plaques and badges are Phaser text on top, sized so they are at least 11 css px at any scale.
- Scale fits the width; on short screens it shrinks to fit the height only while cells stay >= 96 css
  px; otherwise the view scrolls vertically (drag with inertia, mouse wheel).
- Opening a cell uses the TASK 13 sheets: built/core room -> module sheet, empty -> build sheet,
  next rubble -> expand confirmation (or a toast with the EP shortfall). Badges open the matching sheet
  directly (craft -> Workshop, draft -> Barracks draft preview, others -> module sheet).
- The selected cell is the one whose sheet is open (`sheetOpen()`); others dim and the camera nudges the
  room above the sheet. Arrow keys move a focus frame, Enter opens it; Esc is the sheet's own.
- A hidden list of buttons mirrors the rooms with full labels for screen readers.
- List view: Settings "Shelter as a list" or the List view button (saved); the list has a "Shelter view"
  button back.

### 14c/14d: rooms and ambient
- Props are data (`roomProps(module, level)`), each with a manifest key `shelter.prop.<module>.<level>.<n>`
  and a procedural shape drawer. Every level lists its whole room, so levels add and swap props.
- Dressing: up to 4 items per room, one per fill stage (crates in Storage, ammo boxes in the Command post,
  cans in the Pantry, medkit boxes in the Infirmary, duffel bags in the Barracks).
- Figures are light capsules in a neutral uniform tone with a dark rim (dark silhouettes vanished on the
  dark walls). Walkers pace inside a room; others sit/lie at their room's spot.
- Particles (dust, Pantry L3 steam, Workshop sparks while a craft is available) are budgeted per room and
  capped at 40 in total. Lamp flicker dims a room for one 1/8 s slot now and then.
- Surface: two baked ruins strips drift a few pixels, a flag sways, fog banks drift, rain streaks fall,
  dusk/night tint, the hatch lamp blinks at night. The watchpost glows faint green at night.
- New setting "Shelter animations" (default on). `shouldAnimate` = setting on and reduced motion off;
  with it off the scene draws one static frame (no tweens, fx end at once).

### 14e/14f: departure, return, feedback
- Feedback is a pure mapping from (before, after, action) to events (`actionFx`); a no-op result gives
  nothing, so re-applying a result never replays. The queue (`FxQueue`) never blocks input for
  feedback (<= 0.6 s each); only departure and return are "moments" (<= 1.5 s) that a tap skips.
- With animations off every item ends at once and its callback runs (end state, no movement).
- Departure plays after StartExpedition (the plan is already committed), before the run map. Return
  plays once per debrief per page load, before the end screen; a reload on the debrief plays it again.
- Return parameters: group = survivors (won), at most 2 (retreated), 0 (lost: empty hatch, lamp blink);
  crates = loot stage 1-3 from banked + returned units (<10, <25, more); overflow leaves 2 crates outside.
  A won run with EP makes the next rubble cell glow once.
- Spent resources float up from the stock strip as "−6 Scrap, 2 Parts" (DOM; no motion under reduced
  motion). No audio assets; there are no sound hooks to call yet.

### 14g
- Shelter art keys are generated from the room data (`shelterArtKeys()`), so adding a prop adds its key; there is no hand-kept key list to drift.
- No shelter pack exists, so `ACTIVE_SHELTER_PACK = null` and everything is procedural. A pack maps keys to sheet rects; missing keys fall back per key. Surface, figures, fx, badges and the ghost state are fallback-only for now (animated or text-like, cheaper in code).
- The shelter art board bakes rooms straight to canvases (no Phaser), so it loads instantly and screenshots are exact.

### 14h
- View fixtures boot the real game straight into the shelter scene with an in-memory ("sandbox") base, because the cross-section needs Phaser; the old `start|built` fixtures keep the static card list. The sandbox never writes the player's save.
- Dev "Set slots" is a pure base action (`DevSetSlots`) that never drops below the start or below an occupied slot. Time, weather and fallback art are in-memory overrides only.
- Dev "Play departure / return" use fixed parameters (4 figures, heavy; won with 3 crates and overflow) so every effect can be checked without playing a run.

### TASK 14 manual checklist
- [ ] Phone portrait and landscape, desktop: every room, badge and the hatch is tappable (>= 44 px) and opens the right sheet.
- [ ] Build, upgrade, demolish, dig out, craft each play their effect once; with Shelter animations off they finish at once.
- [ ] Prepare -> Start shows the departure, then the run map; finishing a run shows the return, then the debrief.
- [ ] Fixtures fresh / mid / full / nearcap / locked / night / rain look right; `?screen=shelterboard` shows every room x level x stage.
- [ ] Keyboard: arrows move the focus frame, Enter opens; the hidden list reads every room.
- [ ] Frame rate on a real mid-range phone (not checked headless).

## TASK 15

### 15a
- Audit in `docs/ui-audit-2.md`. The expedition stepper (`Squad -> Loadout -> Map -> Briefing`) is a pure view-model (`flowVM.ts`) plus one component used on Prepare, the run map and Briefing.
- The old Review step of Prepare is folded into Loadout (Start is on Loadout; the stock "takes" list is a collapsible block there; the readiness checklist from 15f replaces the rest). Fewer steps, and the stepper matches the spec's four steps.
- Once the expedition started, Squad and Loadout show as done and are not tappable: the base already paid, so going back there would destroy committed state.
- The spec names `.tsx` files; the project has no JSX/React (plain DOM components, CLAUDE.md: no new dependencies), so the screens are `.ts` modules with the same names in kebab/camel case.

### 15b
- The run map uses the compact layout: no squad sidebar at any width, only the one-row strip (role badge + 5 HP pips + a heart mark when under 50% HP, load chip on shelter runs, medkits). Tapping it opens the old squad panel read-only (no rename, sheet without actions).
- "Weak" (no ration) is not a separate state in the sim (it is just lower HP at the start), so the strip shows it as HP and the Wounded mark; no new flag was added.
- Node cards show objective icon, area, length, hostiles and loot band. The loot band and building types need the node's map to be generated, so only nodes of the current layer compute them (future layers stay cheap).
- Threat is the existing 1-4 risk scale (`BRIEFING.threatMax = 4`), not 1-5: the run map generator produces 1-4 and changing it would be a balance change.
- Length is by map template (block = Short, district = Medium, final = Long), data in `src/data/briefing.ts`.
- Known intel is what the briefing already showed (building types, loot band). The Command Post has no intel effect in TASK 13 data, so nothing is gated by its level (adding that would be a rule change).
- Briefing is the screen for the `briefing` run phase. Its draft (`BriefingDraft`: formation, gait, moves) lives in UI storage (`evacuation.briefing.v1`) keyed by run seed and node; choosing another node discards it.
- `Deploy` is one new run action that replays the draft's moves through the normal reducer (refused moves are skipped), stores `missionSetup` (formation, gait) and runs `StartMission`. The mission applies formation and gait as ordinary commands on its first tick. Fire mode per soldier already existed (TASK 11e); the squad default sets every soldier.
- Medkits are squad-level in the sim (TASK 6f / 13a: the pack), so "move a medkit" has no per-soldier target during a run; the briefing shows the pack medkit count and the Gear screen (15e) shows medkits in the squad pack grid.
- `ShiftMags` (13e) had no UI before; it is now reachable from the briefing through the Gear screen. Note the existing rule that StartMission tops up spare magazines from the pack, so giving a soldier fewer mags only lasts until the mission starts; unchanged here.

### 15c
- Shared inventory layer in `src/ui/inventory/`: data (`src/data/itemDisplay.ts`, `src/data/equipmentSlots.ts`), pure rules (`doll.ts`, `planModel.ts`, `runModel.ts`, `transfer.ts`, `session.ts`, `cellView.ts`, `gridLayout.ts`) and DOM pieces (`itemCell.ts`, `itemGrid.ts`, `itemDetail.ts`, `moveSheet.ts`). All rule checks are pure and tested.
- Every item takes one cell (no shapes, no rotation). Magazines and medkits in packs are one per cell; storage stacks by `stackSize` (display only, no rule).
- The paper doll is a view over the sim slots: weapon = `equipment.weapon` (fixed per role, never empty), Body = armor slot, Weapon mod 1/2 and Feet and Utility 1/2 all map to the sim's rank-gated utility list. Head is shown but disabled: no head items exist (adding them would be content). A slot accepts a category; the sim's own fit rules (rank, role, utility count) still decide.
- The two models mirror the sim rules and never replace them: Prepare (`planModel`) reuses `checkPlan` and `planEquip`, so stock, spare cap, ammo class and overload give the same answers as the provisioning screen; an overloaded plan is refused only when the move adds weight. During a run (`runModel`) moves become the existing `ShiftMags` / `Equip` / `Unequip` actions; there is no base location and medkits stay in the squad pack.
- Drag and drop uses pointer events with a ghost; the drop target is found under the pointer. Every drag has a tap alternative (tap to pick, tap to place) and double tap quick-moves to the best place for the current soldier.
- Undo/redo keeps 20 steps per screen session (`History`), reset when the screen closes.

### 15d
- Storage opens as a large sheet (full height on phones, two columns on wide screens with details on the right), from the hub button "Storage", the Storage room in the cross-section and every stock chip (focused on that resource). The Storage room no longer opens the module sheet directly; the screen has a "Storage Ln" button for upgrades.
- Cells per resource = `ceil(cap / stackSize)`. If stock is above the cap (a cap can only drop through dev tools), extra cells are added rather than hiding stock. Stack sizes are display data in `src/data/itemDisplay.ts` (ammo 4, medkits 2, scrap 5, parts 4, rations 5, intel 5): small numbers keep one resource to one or two rows on a phone.
- "Needed for" lists the next level of every module whose cost uses the resource (also modules not built yet: their build cost) and every recipe open right now. Closed recipes are left out so the list matches what the player can do.
- Pins live in UI settings (`pinnedResources`). The shelter strip always shows every resource; pinned ones come first with a flag icon and an accent border.
- Gear has no cap (as asked): the section shows 12 cells and grows one cell per item.
- The "Equip…" action is wired by the Gear screen (15e); the Storage screen only shows it when a gear hook is given.

### 15e
- The Gear screen is a large sheet with a soldier switcher (buttons with callsign and role letter; swipe on the doll also switches), the paper doll with a stat strip and load bar, and pack tabs Soldier pack / Squad pack / Base storage (base only in Prepare). The tab choice is remembered while the page is open.
- Paper doll: a procedural silhouette (no art pack; `gear.doll.*` keys reserved) with slot cells in two columns joined to body anchors by thin lines. Cells are pushed down so they never overlap. Head stays dimmed ("No items yet"); the weapon is shown but cannot be moved.
- Stat strip: speed, footstep noise, capacity, accuracy and armor (armor = 100% minus damage taken) from `computeEffectiveStats`, with the change against the state when the screen opened (text, arrow and colour). The load bar is the same as in Prepare.
- Base storage shows ammo and medkits as stacks (it is the source, often 10+); packs show one magazine or medkit per cell. Picking a stack takes 1; "Move…" in the details asks how many.
- Presets: `BaseState.loadoutPresets` (A, B, C, optional name up to 16 characters), base save version 1 -> 2 with a migration that adds an empty list. A preset stores spare magazines and worn items by roster index plus the squad pack. Applying strips the soldiers to their weapons and then takes what the armory and stock still cover; the rest is listed in a toast.
- Prepare: each soldier card opens the Gear screen. The TASK 13e steppers stay inside a collapsed "Quick mode".
- Briefing and the run map: the Gear screen runs in transfer mode on the briefing preview. Every accepted move is logged as the existing reducer action (`ShiftMags`, `Equip`, `Unequip`); on close the log is added to the briefing draft, so Undo, Discard and Deploy work as before.
- Character sheet Gear tab: shows the same paper doll and stat strip look-only; slot cards remain only where they carry an action (Unequip) or the weapon stats, and the armory list with Equip buttons stays. The run map uses the character sheet for its read-only view.
- Storage "Equip…" from the shelter opens Prepare with that item picked on the first soldier who can wear it.

### 15f
- Readiness is one pure function, `buildReadiness`, fed by `prepareInput(base, plan)` or `briefingInput(run)`. Errors (only "overloaded") block the primary button; warnings (no Medic, no medkits, under 2 spare mags, wounded under 50% HP) and notes (heavy load with speed and noise numbers, hungry soldiers, affordable upgrades, storage near cap, armory items not equipped) never block. The shelter notes appear in Prepare only. The briefing counts spare magazines after the StartMission top-up, because that is what the squad will carry.
- `Fix` goes to the Gear screen (load, ammo, medkits), the Squad step (no Medic) or back to the shelter (upgrades, storage). The TASK 13 plan errors that readiness does not cover (stock, items, spare cap) stay as lines on Prepare.
- QoL done, in order: (1) one top bar (title, EP, Settings, stock strip that opens Storage) on the shelter hub, the cross-section view, Prepare and the screens of a shelter expedition (base stock is look-only there; classic runs from the main menu have no base, so no bar); (2) tap-and-hold shows the title of any chip, badge or stock item on touch; (3) last Storage filter and sort, Gear pack tab and character sheet tab are kept in UI settings; (4) Gear has Prev / Next buttons next to the soldier buttons, plus swipe; (6) inventory vibration hooks (`invFeedback`, setting "Inventory vibration", no audio).
- Not done: QoL 5 (mission end shortcuts). The run Continue already leads to the rewards screen and then the map, and changing that order would touch run flow; the squad and gear are one tap away from the squad strip on the next screen.

### 15g
- Fixtures: `?screen=briefing`, `?screen=storage&fixture=fresh|mid|full|nearcap`, `?screen=gear&fixture=light|heavy|overloaded|empty`. They use an in-memory base, so a saved shelter is never touched.
- Dev tools: the shelter dev row gained "Add item" (cycles through every gear item, one per press; "Fill stock to caps" already existed). The Gear screen in Prepare has "Set load to 50/80/95/110%", which sets the squad pack medkits to reach that share of capacity (dev only: it ignores the stock).
- Summary of TASK 15 choices: single-cell items, no shapes or "Tetris" (the weight bar is the real limit); Storage cells are a readable view over the TASK 13 caps; presets are the only new saved data (base v2); readiness rules and thresholds are data in `src/data/briefing.ts`; squad setup (formation, gait, fire mode, gear moves, renames) moved from the run map to the Briefing.

#### Manual checklist (TASK 15)
1. Run map at 360 x 640: no squad panel, only the compact strip; choose a node -> sheet -> Go to briefing -> Deploy works; Back keeps the draft.
2. Briefing: change formation and fire mode, rename a callsign, move a magazine and a medkit in Gear; readiness updates; Deploy applies everything once.
3. Storage: sections, filters, near-cap chips, "Needed for" tags; upgrading Storage adds cells; tapping a stock chip opens Storage on that resource.
4. Gear: pick an item in Base storage by tap and place it on a doll slot; drag with the mouse; hold on touch for details; an invalid place shows the reason.
5. Overload cannot be created; Heavy shows speed and noise numbers; stat deltas show text and arrows; Undo / Redo; presets save and apply with partial stock.
6. Prepare uses the Gear screen; Quick mode still works; briefing redistribution matches the Prepare loadout.
7. Keyboard: arrows in grids, Enter picks and places, Esc cancels; screen reader labels read item, count and weight.
8. Reload mid-briefing (draft kept per node) and mid-Prepare (a new plan is made, as before TASK 15).
