# CLAUDE.md — "Evacuation" (working title)

## Project
Browser-based real-time tactics roguelike with pause. The player commands a small squad of soldiers
through short missions in a zombie-infested modern city, chained into a roguelike run.
Tone: grim realism (no humor, no arcade effects). Setting: modern city.
Runs on desktop (mouse + keyboard) AND phone (touch). Published as a static site on GitHub Pages.

## Tech stack
- TypeScript (strict), Vite, Phaser 3 (rendering/input only), Vitest (simulation tests).
- No backend.
- Art assets are allowed under the asset policy below. Procedural drawing (shapes, canvas, Phaser
  graphics) remains the tool for effects, markers, fog, UI glyphs and as a **fallback** when a sprite is
  missing, so the game always runs without any image file.
- UI and in-game language: English. All player-facing strings live in `src/i18n/en.ts`, never inline
  (so other languages can be added later without touching game logic).

## Asset policy
1. **Allowed sources:** CC0 / public domain packs, our own work, or assets whose license explicitly allows
   commercial use in a web game. CC-BY is allowed only if attribution is added to `CREDITS.md`. Never use
   assets of unknown license, scraped images, or anything from commercial games.
2. **Every shipped asset is tracked** in `public/assets/manifest.json`: file, source URL, author, license,
   date added, which pack it came from. A test fails if a file under `public/assets/` has no manifest entry
   or if a manifest entry has no file.
3. **Raw packs** (original zips/folders with their license files) live in `art-source/` (committed, NOT
   deployed). Only files actually used are copied/processed into `public/assets/`.
4. **Do not download assets from the network.** The maintainer places packs in `art-source/`. If a pack is
   missing, implement against the `ArtPack` interface with the procedural fallback and say so.
5. **Asset budget:** total shipped images < 3 MB (target), single atlas page <= 2048x2048, first load on a
   mid-range phone must stay fast. Prefer atlases/spritesheets over many small files.
6. **One style family per layer.** Do not mix art from packs with clashing styles (pixel art vs vector,
   different perspectives). Colour grading is done at render time (see `docs/art-style.md`).
7. **Art is data.** Which sprite represents which game kind is a mapping file in `src/data/art/`, never
   hardcoded in render logic. Swapping a pack means changing the mapping, not the code.
8. Soldier/zombie body art goes through the `UnitArt` interface; gameplay never depends on art.

## ARCHITECTURE RULES (most important)
1. **Simulation is separate from rendering.** `src/sim/` contains the whole game logic and must NOT
   import Phaser, the DOM, or anything browser-specific. It must run in plain Node (for tests).
2. **Renderer only reads sim state.** `src/render/` draws sim state and never mutates it directly.
   Rendering must be swappable later (simple shapes -> sprites -> isometric) without touching `src/sim/`.
   All textures/sprites are obtained through the `ArtPack` interface (`src/render/art/`), so procedural
   art and image atlases are interchangeable.
3. **All player actions are Commands.** Input (mouse/touch/keyboard) produces command objects
   (MoveTo, HoldPosition, FocusFire, UseAbility, Retreat...) that are sent to the sim.
   Input code lives in `src/input/` and never changes sim state itself.
4. **Fixed timestep, deterministic sim.** Sim ticks at a fixed rate (e.g. 20 ticks/s), independent of
   frame rate. Use a seeded RNG (`src/sim/rng.ts`); never call `Math.random()` inside `src/sim/`.
   Same seed + same commands = same result. Cosmetic variation in `src/render/` must also be
   deterministic (hash of tile coordinates + map seed), so screenshots are comparable.
5. **Pause is a first-class feature.** The sim has `paused` state. While paused the player can select
   units and issue orders; orders are applied on resume (show order markers). Game speed (1x, 2x) also
   lives in the sim loop controller, not in the renderer.
6. **World is grid-based.** Logic uses tile coordinates. Screen/world pixel conversion is only in
   `src/render/` (so isometric projection can be added later).
7. **Data-driven content.** Unit roles, zombie types, weapons, abilities, buildings, loot, resources, art
   mappings are plain data in `src/data/`, not hardcoded in logic. Adding a new role/zombie/building should
   be mostly a data change.
8. **Mobile-first UI.** Touch targets at least 44px, no hover-only interactions, layout works in portrait
   and landscape. Desktop gets extra hotkeys but the same commands.
9. **Keep files small** (aim < 300 lines). One responsibility per module.

## Folder structure
```
src/
  sim/        # pure game logic (no Phaser/DOM)
  data/       # roles, zombies, weapons, missions, buildings, loot, resources, visuals, art mappings
  render/     # Phaser scenes, drawing of sim state, art pipeline (ArtPack, atlases)
  input/      # mouse/touch/keyboard -> Commands
  ui/         # HUD, panels, buttons, theme/components
  i18n/       # en.ts
  main.ts
public/assets/   # shipped images + manifest.json (see asset policy)
art-source/      # raw packs with license files (not deployed)
tests/        # Vitest tests
docs/
  decisions.md
  art-style.md   # palette, light, marker language, how to add/swap art
CREDITS.md       # attributions and licenses of third-party assets
```
Load assets through Vite (import or `import.meta.env.BASE_URL`), never with absolute `/assets/...` paths,
so GitHub Pages under `/Evacuation/` works.

## Game design summary
- **Real time + active pause.** Units act autonomously (aim, shoot, take cover). The player gives
  high-level orders: move, hold position/take cover, focus fire, retreat, use ability (cooldowns).
  The player may pause at any time, select units and issue orders; they execute on resume.
- **Noise system.** Shooting and movement make noise that attracts zombies; silent play (sneaking, fire
  discipline) and avoidance are valid tactics. Zombies can be sleeping or wandering; reinforcements arrive
  over time.
- **Exploration.** Maps are built from building blueprints with closed doors, windows and roofs. Loot is in
  containers inside buildings and counts only if the mission succeeds. Objectives are only approximately
  located; fog remembers explored areas.
- **Morale/stress.** Under pressure units shoot worse and may panic. Medic can reduce stress. (planned)
- **Roles:** Assault (main damage), Marksman (long range, precise, slower fire), Medic (heal, stress relief),
  Engineer (traps, doors, barricades; added later). Units have random traits (e.g. steady, nervous, tough).
- **Zombies:** Walker (slow, dangerous in groups), Runner (fast, fragile), Brute (high HP),
  Screamer (calls a horde; priority target).
- **Squad is not fixed.** Roster size and composition change during a run (recruits, losses, rescued
  survivors). Permadeath inside a run. Long-term unlocks are the meta layer (later).
- **Run structure:** route of nodes (mission / cache / camp / final hold). Resources are a registry in
  `src/data/resources.ts` (ammo per weapon class, medkits); more currencies can be added as data.
- **Missions:** from small (about 3 minutes) to large (about 6 minutes); objectives: reach, retrieve,
  collect, hold, clear.
- **Camera:** currently the whole map can be viewed. A future concept may limit zoom-out (data constant
  `maxZoomOutTiles`, off by default).

## Controls (one command model, two input schemes)
- Desktop: left click / box select to select, right click to order, Space = pause, hotkeys for abilities.
- Mobile: tap unit to select, tap ground to move, ability buttons at the bottom, pause button, pinch to zoom.
- Long-press (touch) / hover (desktop) on an object shows an inspect card; tapping plain ground is always a
  move order.

## Workflow rules for Claude
- Work in small steps. After each task: `npm run build` and `npm test` must pass.
- Write Vitest tests for sim logic (movement, commands, pause, determinism) and for pure view-model and
  registry logic in `src/ui` and `src/render`.
- Do not add dependencies without a short reason in the PR description.
- Do not hardcode strings, balance numbers, or unit stats in logic; put them in `src/data/`,
  `src/i18n/en.ts`, or constants.
- When a design decision is unclear, choose the simplest option and note it in `docs/decisions.md`.
- Keep `README.md` updated with how to run, test, and deploy. Keep `CREDITS.md` and
  `public/assets/manifest.json` updated whenever an asset is added, replaced or removed.
- Task specs may be provided as `TASKn_spec.md`. Implement them in the listed sub-steps, keep build and
  tests green after each, and record every open choice in `docs/decisions.md` under `## TASK n`.
- Deployment: GitHub Pages via GitHub Actions on merge to `main`. Vite `base` must match the repo name.
