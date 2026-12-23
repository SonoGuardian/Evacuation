# Evacuation

Browser real-time tactics roguelike with active pause: lead a small squad through a
zombie-infested modern city. Runs on desktop (mouse + keyboard) and phones (touch).

Current state (TASK 8): a roguelike **run**: a persistent squad moves through a route of missions,
supply caches and camps to a final "hold the evacuation point" mission. Ammo (per weapon type) and
medkits come from a shared reserve, soldiers who die stay dead, survivors can join. Single missions
are still available.

Mission features so far: procedurally generated city maps built from building blueprints (houses,
shops, apartments, a clinic, police station, warehouse, school, supermarket, gas station, parking),
closed doors, windows and roofs, fog of war that remembers what was seen, a minimap, A* movement,
pause with queued orders, 1x/2x speed, camera pan/zoom, autonomous shooting (line of sight, cover,
accuracy curve, limited ammo), gunshot and footstep noise, Walker and Runner zombies (sleeping,
standing or wandering), objectives with rough hint areas (reach extraction, retrieve the case,
collect components, clear the area, hold the zone), containers to search for magazines, medkits and
intel, reinforcements that arrive from the map edge the longer a mission takes, fire discipline
(Free / Return / Hold), sneaking, formations, an event log with auto-pause, Medic field medkits, a
detailed mission report, and a dev menu for testing. Every reach / retrieve mission can be finished
without a shot: the shortest route is guarded, a quieter detour is kept free.

Single missions (main menu, "Single mission"):
- **City block** (40x28): reach the extraction point at the map edge. 7-10 Walkers, 2 Runners;
  reinforcements from 1:30.
- **District** (72x48): collect 2 of 3 components hidden in buildings, then extract. 22-30 Walkers,
  5-7 Runners; reinforcements from 2:00.
- **District: retrieve** (72x48): find the case inside a building, then extract with it.
- **City block: sweep** (40x28): kill every zombie (no reinforcements).
- The run's final mission (56x40) is a hold against waves.

## Requirements

- Node.js 22 (or 20.19+) and npm.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173/) and pick a mission in the main menu. The
map seed field is pre-filled with a random seed; type your own (numbers or text) or press New.
URL options: `?mission=block` or `?mission=district` skips the menu; `?seed=123` (or any text) fixes
the map, otherwise every start gets a new random seed (shown on the end screen).

## Test and build

```bash
npm test        # Vitest: sim logic (pathfinding, movement, pause, combat, LOS, zombies, determinism)
npm run playtest # automated bot runs; prints the playtest table (see "Playtesting the run")
npm run bench    # sim performance check (avg ms per tick on the district map)
npm run build   # type-checks sim without DOM types, the game, the tests, then builds to dist/
npm run preview # serves dist/ at http://localhost:4173/Evacuation/
```

## Controls

| Action | Mouse + keyboard | Touch |
| --- | --- | --- |
| Select soldier | Left click (Shift+click adds) or keys 1-4 | Tap soldier or squad card |
| Box select | Left drag on the ground | (use the All button) |
| Select all | A, or the All button | All button |
| Move | Right click on the ground | Tap the ground |
| Focus fire | Right click on a zombie | Tap a zombie |
| Search a container (crate, cabinet, car trunk...) | Right click on it (the nearest selected soldier searches), or R / the Search button when standing next to it | Tap it, or the Search button next to it |
| Minimap | Click to move the view; map button hides it, soldier button jumps to the squad | Same (hidden by default on phones) |
| Fire mode (Free / Return / Hold) | X, or the Fire button | Fire button |
| Walk / Sneak | C, or the Move button | Move button |
| Formation (Free / Column / Line / Wedge) | G or the Formation button opens the list (preview on hover) | Formation button |
| Medkit (Medic treats a wounded ally) | E, or the Heal button (select the Medic and the wounded soldier) | Heal button |
| Hold position | H, or the Hold button | Hold button |
| Pause / resume | Space, or the Pause button | Pause button |
| Speed 1x/2x | F, or the Speed button | Speed button |
| Cancel one queued order | While paused, click its marker | While paused, tap its marker |
| Cancel all queued orders | Clear orders in the PAUSED strip | Clear orders |
| Center on a soldier | Click a selected squad card again | Tap a selected squad card again |
| Event history | Click the event log (last 20 lines) | Tap the event log |
| Button descriptions | Hover or focus a command button | Long-press it |
| Keyboard shortcuts | ? | - |
| Character sheet | U (selected soldier), or the i button on run screens | Hold a squad card, or the i button |
| Auto-pause settings | Help → Settings (saved in the browser) | Help → Settings |
| Jump to auto-pause reason | Jump to in the PAUSED strip | Jump to |
| Dev tools | Dev button (spawn zombies, reveal map, refill ammo, teleport to extraction or into a building, complete objective, open all doors, give resources, spawn reinforcements now); hide it in Settings | Dev button |
| Pan | Right or middle drag, arrow keys | One-finger drag |
| Zoom | Mouse wheel | Pinch |

Orders given while paused are shown as dashed amber lines (to each soldier's formation slot) and
execute when you resume; the PAUSED strip under the top bar counts them. By default the game
auto-pauses when a soldier goes down or runs out of ammo (toggles in Settings). The command bar only
shows actions that fit the selection. Arrows at the screen edge point to the objective (amber) and to
known zombies near the squad (red) when they are off screen. Never-seen ground is black; places you
have seen stay dimmed. Objectives are only known roughly at first: a dashed hint circle marks the
area until a soldier sees the case, component or zone. Intel (maps, radio logs) found in police
stations, schools and clinics marks an area and narrows a hint. The shortest way to the objective is guarded; a quieter detour always exists. Loot
from containers goes home only if the mission succeeds. The longer a mission takes, the more zombies
arrive from the map edge (they head for the last gunshot); a timer shows after the first group.

## Settings

Main menu → Settings, or Help → Settings in a mission. Saved in the browser (`evacuation.ui.v1`):
UI scale (S / M / L), reduce motion (also follows the system setting), high contrast markers,
noise rings, confirm before abandoning a run, vibration on casualties (phones), show dev tools,
and the auto-pause events. First-time hints are remembered in `evacuation.hints.v1`
(Settings → "Show first-time hints again").

## UI preview route (development)

With dev tools enabled (`src/data/dev.ts`), any screen can be opened with fixture data, no playing
needed: `?screen=<name>&fixture=<name>`, for example `?screen=missionEnd&fixture=failed`.

| Screen | Fixtures |
| --- | --- |
| `missionEnd` | `success`, `success-silent`, `success-noloss`, `failed`, `long`, `short`, `one-soldier` |
| `menu` | (none) |
| `runMap`, `briefing`, `result`, `camp`, `cache` | the screen's own name |
| `runEnd` | `won` (default), `lost` |
| `sheet` | `veteran` (rank 3, gear, armory), `memorial`, or none |
| `storage` | `fresh`, `mid`, `full`, `nearcap` |
| `gear` | `light`, `heavy`, `overloaded`, `empty` (the Gear screen in Prepare, presets work in memory) |

## Storage, Gear and Briefing (TASK 15)

**Flow.** Shelter -> Prepare expedition (Squad, Loadout) -> run map -> node sheet -> Briefing ->
Deploy -> mission. A stepper at the top shows where you are. Every non-mission screen of the
shelter has the same top bar: title, EP, Settings and the stock strip (tap a resource for Storage).

**Storage** (hub button, the Storage room, or any stock chip): one grid per resource, one cell per
stack; the number of cells shows the cap, so an upgrade adds cells. Filters, sort, near-cap
warnings, "Needed for" tags and Pin (pinned resources lead the stock strip). Gear has its own
section.

**Gear screen** (Prepare: a soldier's Gear button; Briefing: a squad card or Redistribute; the
character sheet shows the same doll look-only):
- Tap an item to pick it, then tap where it should go. Valid places light up, invalid ones show the
  reason. Double tap moves it to the best place for the current soldier. Drag with the mouse or a
  finger also works. Hold (or press `i`) for details. Esc cancels.
- Keyboard: arrows move inside a grid, Enter picks and places, Esc cancels.
- Tools: Auto-fill, Same as last run, Clear soldier, Undo / Redo (20 steps), presets A B C (save,
  apply with what the stock covers, rename). Overload cannot be created.
- Prepare keeps the old steppers under "Quick mode".

**Readiness** (Prepare and Briefing): errors block Deploy / Start, warnings and notes do not. Fix
buttons jump to the right place.

**Adding things:** a doll slot is one entry in `src/data/equipmentSlots.ts`; an item's icon, tier
and category in `src/data/itemDisplay.ts` (a test fails if one is missing); stack sizes for Storage
in the same file; icons in `src/ui/theme/icons.ts`; readiness thresholds in `src/data/briefing.ts`.

## Run mode

- **Start:** main menu -> **New run** (uses the seed field), or open `?run=<seed>` to start a run with
  that seed directly. **Continue run** appears when a saved run exists.
- **Flow:** run map -> briefing -> mission -> result -> run map ... -> final -> end screen.
  The run map has 6 layers; you pick **one node per layer**. Mission nodes show risk (skulls), the
  objective, the zombie count and the reward before you choose. Supply cache = pick 1 of up to 3
  bundles. Camp = rest (everyone +30% HP) and/or spend medkits (+50% HP each). The last layer is the
  final: hold the evacuation point for 2:30 against waves.
- **Economy:** before each mission spare magazines from the reserve are handed out round-robin up to
  each soldier's loadout. The mission end reward is small (tier amount x0.4); most supplies come from
  **searching containers** (3 s, silent, interrupted by a hit or a new order). Found ammo for the
  searcher's own weapon goes straight into their spare magazines; the rest goes to the mission stash,
  which joins the reserve only if the mission succeeds. The briefing shows the expected loot as
  Low / Medium / High. A mission finished with at most 2 shots earns the silent bonus (end reward x1.5).
  Dead soldiers keep their ammo with them (it is lost). Survivors join at 70% HP with an empty belt.
- **Save / resume:** the run is saved in the browser after every step (`localStorage`,
  `evacuation.run.v1`, format version 3; version 2 saves are migrated: soldiers get rolled attributes,
  rank 0, default gear and an empty record; older saves are discarded with a notice). Reloading the page resumes the run. A mission in progress is not saved:
  after a reload it starts again from the beginning with the same map and squad.
- **Run log:** the end screen has **Copy run log** (JSON). The last 10 finished runs are kept in
  `evacuation.runlog.v1`.
- **Dev:** with dev tools on, the run map has Add medkits / Add ammo / Skip to final, and the character
  sheet's Overview has Add XP / Promote / Give item / Set attribute.

## The shelter (TASK 13)

The main menu opens **The shelter**: a persistent base that outlives runs. Each expedition is a run
(the same run map as before) that starts from the shelter and ends back there.

- **Stock:** ammo per weapon class, medkits, and the banked materials scrap, parts, rations and intel.
  Every resource has a weight and a stock cap (`src/data/resources.ts`); Storage raises the caps.
  Anything over a cap is lost and reported ("Storage full").
- **Modules:** Command post and Storage (core), plus Workshop, Barracks, Infirmary, Pantry and
  Watchpost in slots. Builds and upgrades are instant and cost materials (`src/data/modules.ts`).
  The shelter starts with 3 slots; each won run gives 1 Expansion Point (EP), and slots 4-7 cost
  1/1/2/2 EP. Demolish refunds half of the scrap and parts.
- **Workshop:** crafts magazines (a per-run bench cap), medkits and gear (`src/data/recipes.ts`).
- **Provisioning:** Squad (draft from the Barracks, or the fixed starter squad) -> Loadout (spare
  magazines per soldier, squad pack, gear) -> Review. Every soldier eats 1 ration; without one they
  start Weak (70% HP). The loaded magazine comes from the stock while it lasts; when the stock is out,
  the shelter issues one loaded magazine per soldier for free, so an empty armory never locks you out.
- **Carry weight:** soldiers have a capacity (role, Toughness, rank). Kit, weapon, magazines, gear,
  the pack and the mission haul count against it at squad level. Light <= 60%, Normal <= 85%,
  Heavy <= 100% (slower, louder footsteps), Overloaded above that. Searching takes what fits and
  leaves the rest in the container ("Too heavy"); **Drop loot** in the HUD makes room.
- **Banking:** materials from a successful mission go straight to the shelter, so they stay even if
  the run is lost later. Ammo, medkits and gear come home only if the squad returns.
- **Settlement:** **Won** (evacuated): everything carried returns, +1 EP. **Retreated** (from the run
  map, after a mission): carried stock and gear return, no EP. **Lost**: carried stock and gear are gone,
  banked materials stay. Soldiers do not persist between runs. The debrief lists returned, banked,
  lost and overflow.
- **Save keys:** base `evacuation.base.v1` (format 1), run `evacuation.run.v1` (format 4; format 3
  saves are converted), run log `evacuation.runlog.v1`, squad prefs `evacuation.squad.v1`.
- **Plain runs:** `?run=<seed>` still starts a run without a base, and Single mission is unchanged;
  carry weight only applies in shelter expeditions.
- **Dev:** with dev tools on, the hub has Fill stock / Empty stock / Add 1 EP / Reset base; the run map
  has Complete run (win); the mission dev menu (shelter missions) has Fill haul and Set load 50/80/95/110%.
- **Playtest:** `npm run playtest -- scripts/playtest/shelter.bot.ts` plays shelter campaigns
  (`SHELTER_CAMPAIGNS` x `SHELTER_RUNS`, default 3 x 5) with a looting bot and prints the 13h table.
- **Preview routes:** `?screen=shelter&fixture=start|built`, `?screen=provision`,
  `?screen=debrief&fixture=won|lost|retreated`.

## Shelter view (TASK 14)

The shelter hub is a side-on **cross-section** of the bunker (Phaser scene `shelter`): the surface
and hatch on top, an elevator shaft on the left, and a 3 x 3 grid of rooms (Command post and Storage,
then slots 1-7, the rest still rock).

- **Controls:** tap / click a room to open it (empty -> Build, rock next in line -> Dig out for EP,
  built -> module sheet). Tap a badge to jump to its action (Upgrade, Craft, Draft, Full...). The hatch
  opens Prepare expedition. Drag or scroll to pan when the shelter is taller than the screen; arrow
  keys move the focus frame and Enter opens. A hidden list mirrors every room for screen readers.
- **What it shows:** rooms change by module level; Storage, Pantry, Command post, Infirmary and Barracks fill
  up with the stock; figures work in the rooms; the surface follows time of day and weather (seeded
  per run, cosmetic). Builds, upgrades, demolish, dig out and crafting play short animations; leaving
  plays a departure (heavier packs when the squad is Heavy) and the debrief is preceded by the return.
- **Settings:** "Shelter animations" (off = static rooms, actions finish at once; Reduce motion also
  turns them off) and "Shelter as a list" (the TASK 13 card list). Both views stay available from
  each other ("List view" / "Shelter view").
- **Art:** everything is drawn procedurally; keys and the pack hook are in
  `src/data/art/shelterPack.ts`. Art board: `?screen=shelterboard`. See `docs/art-style.md` -> Shelter.
- **Fixtures:** `?screen=shelter&fixture=fresh|mid|full|nearcap|locked|night|rain` boots the real
  shelter view with an in-memory base (your save is not touched). The card-list previews are still
  `?screen=shelter&fixture=start|built`.
- **Dev menu** (under Dev in the shelter view): Set slots, Time, Weather, Play departure, Play
  return, Fallback art, plus the TASK 13 stock / EP / reset buttons.
- **Adding a module room:** add the module to `src/data/modules.ts`, its props per level to `ROOMS`
  (and optional `DRESSING`) in `src/data/shelterRooms.ts`, a drawer in
  `src/render/shelter/propDrawers.ts` for any new prop shape, and its name in `src/i18n/enBase.ts`.
  The art keys, the art board and the tests pick it up from the data.

## Soldiers: attributes, ranks, gear (TASK 11)

- **Attributes** (1-10, 5 = no change): Aim +3% accuracy per point, Reflex -4% reload time, Toughness
  +4% max HP, Perception +3% sight, Stealth -5% footstep noise and -4% wake radius. Rolled per soldier
  from the run seed around a role template. **Traits** (Sharp-eyed, Tough, Steady hands, Light-footed,
  Quick hands) add small bonuses; stress traits are shown but not active yet.
- **XP and ranks** (`src/data/xp.ts`, `src/data/ranks.ts`): kills (x run tier), surviving, objective,
  silent mission, searched containers (capped), carrying the objective out. Ranks 0-5, each +3% HP and
  +2% accuracy; rank 2 opens a second utility slot, rank 3 the armor slot. The mission end screen shows
  XP per soldier (tap for the breakdown) and promotions; the run squad panel shows rank chevrons and an
  XP bar.
- **Gear and armory:** light / heavy vest, suppressor, scope, extended magazine, quiet boots, field
  bandage kit (Medic). Gear comes from containers (more in police stations, clinics and warehouses),
  a "Gear" cache bundle and the camp quartermaster, and lands in the run armory (on success only, for
  mission finds). Equip it on the character sheet's Gear tab on the run map, briefing or camp; the
  compare list shows every stat it changes. A fallen soldier's gear is lost.
- **Character sheet:** Overview (HP, ammo, background, personal fire mode for the next missions),
  Stats (attributes, combat stats with base -> modifiers -> final, next rank), Gear, Record (service
  totals, XP history, timeline of notable events). Arrows or a swipe go to the next soldier. In a
  mission it is read-only and has Pause, Select and Center camera.
- All numbers come from `computeEffectiveStats` (`src/sim/stats.ts`); a soldier with default values
  plays exactly as before.

## Squad identity and voices (TASK 12)
- **Voices (barks):** soldiers say short lines above their heads on contact (with direction), hits,
  a fallen comrade, low or no ammo, reloads, orders, searches and the objective. Settings → "Unit
  voices": Off / Important (default) / All, and "Show voices in event log". Important lines also go
  to the event log; expanded, the log has a "Voices" filter. Bubbles follow sim time (pause freezes
  them). Lines live in `src/i18n/enBarks.ts`, rules and priorities in `src/data/barks.ts`.
- **Callsigns:** pencil buttons in the soldier sheet and the run squad panel (not during a mission or
  on the result screen). 2-12 letters, digits, spaces, hyphens or apostrophes, unique in the squad
  (the fallen included). "Reset" restores the original.
- **Squad name and colour:** shown after "New run", and in Settings → Squad. Eight colours; the
  colour marks the selection ring, minimap dots, squad cards and panels. Stored in the browser
  (`evacuation.squad.v1`) for new runs and single missions; a run keeps its own copy.
- **Dev tools:** the Dev panel has "Trigger bark" (pick a kind, said by the selected soldier) and
  "Spam bark events" (tests the caps).

## Playtesting the run

Play 10 runs (different seeds, at least 3 on a phone). For each run record: outcome, where it ended,
missions cleared, fallen, ammo/HP % at the end, time. Then judge with these signals:

| Signal | Healthy range | Problem if |
| --- | --- | --- |
| Run win rate | 20-50% | ~0% (too hard) or >70% (no tension) |
| Ammo % at start of final | 25-60% | >75% (ammo never matters) or 0% every run |
| Fallen soldiers per won run | 1-2 | 0 always (no stakes) or 3+ always |
| Route variety | all node types picked across runs | one route/reward always chosen |
| Silent bonus earned | in 20-60% of missions | never (stealth unrewarded) or always (trivial) |
| Medkit usage | all medkits used by the end | always unused (healing undervalued) |
| Mission length | 3-5 min | consistently >7 or <2 |

`npm run playtest` plays 12 runs with a scripted bot (seeds `bot-1`..`bot-12`, three node-choice
styles) and prints the same signals. The bot is **not** a human: it never misclicks, reacts instantly
and follows the quiet route, so its numbers are an upper bound on how easy the run is.

Bot results on 2026-12-21 (12 runs):

| Signal | Bot result | Verdict |
| --- | --- | --- |
| Run win rate | 12/12 (100%) | too easy |
| Ammo % at start of final | avg 80% (57-100%) | ammo does not matter yet |
| Fallen per won run | avg 0.1 (one death in 12 runs) | no stakes |
| Route variety | all node types picked (missions 44, cache 8, camp 8) | ok |
| Silent bonus | 36/56 missions (64%) | slightly high |
| Medkits left at the end | 2-14 per run | healing undervalued |
| Mission length | avg 1.1 min (0.3-2.5) | too short |

## Playtesting maps (TASK 8)

`npm run playtest` also plays single missions with two scripted bots (10 seeds each, change with
`PLAYTEST_SEEDS`) and prints the protocol table to `playtest-maps.txt`:
- **explore**: sneaks with fire mode Hold (Free once something chases), searches the nearest known
  containers for 2 min on a block / 3:20 on a district, then does the objective;
- **rush**: walks with Free fire straight to the objective, never searches.

`tests/rushBot.test.ts` runs rush vs explore on 20 district seeds inside `npm test` and only logs
the numbers (it does not fail on balance). Targets and what counts as a problem:

| Metric | Target | Problem if |
| --- | --- | --- |
| Median mission time | block 2.5-4 min, district 4-6 min | < 2 / > 8 min |
| Explored % at extraction | median 40-70% | < 25% or > 90% |
| Share of mission income from containers | 60-75% | < 40% or > 90% |
| Straight rush | loses >= 1 soldier on >= 50% of district seeds, income < 30% of a full explore | rush is always best |
| Deaths per mission | 0.3-1.0 | ~0 or > 2 |
| Silent missions (<= 2 shots) | 15-40% | ~0% or > 60% |
| Buildings entered / total | median 25-50% | none or all |
| Reinforcement groups seen | 1-4 | 0 always or > 8 |

Bot results on 2026-12-22 (10 seeds per mission):

| Metric | block explore | block rush | district explore | district rush |
| --- | --- | --- | --- | --- |
| Missions won | 9/10 | 10/10 | 8/10 | 10/10 |
| Median mission time | 2.3 min | 0.3 min | 4.2 min | 0.7 min |
| Median explored % at the end | 95% | 85% | 78% | 65% |
| Median buildings entered | 80% | 0% | 46% | 18% |
| Items found (avg) | 4.5 | 0 | 4.5 | 0 |
| Income share from containers | 71% | 0% | 63% | 0% |
| Deaths per mission | 0.50 | 0.00 | 0.90 | 0.10 |
| Missions losing >= 1 soldier | 20% | 0% | 30% | 10% |
| Rounds fired (avg) | 90 | 68 | 221 | 138 |
| Silent missions | 0% | 0% | 0% | 0% |
| Reinforcement groups (median) | 1 | 0 | 3 | 0 |

Verdict: mission length, income share and reinforcements are in range for the explore bot. The
rush is too safe and too fast (it brings back about 40% of the explore bot's income but loses
fewer soldiers and less ammo). The bots never go silent because they switch to Free fire on the
first chase; human playtests are needed before the next balance pass.

## Art and the art board (TASK 9)
- All map art is drawn through an `ArtPack`. Right now every kind uses the procedural pack (canvas
  shapes), so the game needs no image files. How to add a sprite pack, the marker language and the
  grading are in [`docs/art-style.md`](docs/art-style.md); licence and budget rules are in `CLAUDE.md`
  ("Asset policy").
- **Art board:** `?screen=artboard` shows every art kind, variant and state at three sizes, on a ground
  you pick, with the Grim/Original grade and a grayscale toggle. Each kind is flagged "sprite",
  "partial" or "procedural". It is a dev preview route, so dev tools must be on.
- **Unit board:** `?screen=unitboard` animates every soldier and zombie kind in every clip and 8
  facings, with zombie outfits, 24 generated soldier looks, a speed slider and pause.
- **`?grayscale=1`** shows the whole game in greys, to check that shapes, not colours, carry meaning.
- **`?dpr=<n>`** overrides the render pixel ratio (default: the device's, capped at 2).
- In the game, the **Legend** button (next to the minimap) explains every marker and map object.
  Hover a tile for 0.4 s or press `I` (long-press on touch) for an inspect card.

## Adding content

- **A building:** see [docs/blueprints.md](docs/blueprints.md) (legend, rules, two annotated
  examples). In short: a new file in `src/data/buildings/` with rows like `#L..D..#`, one line in
  `src/data/buildings/index.ts`, a display name in `src/i18n/enRun.ts`, then `npm test`.
- **A resource** (scrap, fuel...): add its id to `ResourceId` and an entry to `RESOURCES` in
  `src/data/resources.ts`, its names to `t.resources` in `src/i18n/en.ts`, and loot entries for it
  in `src/data/loot.ts`. Reserves, stashes, the report and the run screens iterate the registry.

## Deploy (GitHub Pages)

`.github/workflows/deploy.yml` runs tests, builds and deploys on every push to `main`
(and can be started by hand from the Actions tab).

One-time setup in the GitHub repository:

1. **Settings → Pages → Build and deployment → Source: "GitHub Actions"**.
2. The repository is private: GitHub Pages for private repositories needs a paid plan
   (GitHub Pro, Team or Enterprise). On the free plan, make the repository public instead.
3. Push to `main` (or run the workflow manually). The site appears at
   `https://sonoguardian.github.io/Evacuation/`.

The Vite `base` is set to `/Evacuation/` in `vite.config.ts`. If the repository is renamed,
change `REPO_BASE` there to match.

## Project layout

```
src/sim/     pure game logic, no Phaser/DOM (runs in Node for tests)
src/data/    roles, soldiers, map generator settings, sim timing
src/render/  Phaser scene; draws sim state, owns pixel/tile conversion and camera
src/input/   mouse/touch/keyboard -> Commands, selection state
src/ui/      DOM HUD (pause, speed, squad list, help)
src/i18n/    all player-facing strings (en.ts)
tests/       Vitest tests
docs/        decisions.md
```

See `CLAUDE.md` for the architecture rules and `docs/decisions.md` for design decisions.
