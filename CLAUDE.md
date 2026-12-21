# CLAUDE.md — "Evacuation" (working title)

## Project
Browser-based real-time tactics roguelike with pause. The player commands a small squad of soldiers
through short missions in a zombie-infested modern city, chained into a roguelike run.
Tone: grim realism (no humor, no arcade effects). Setting: modern city.
Runs on desktop (mouse + keyboard) AND phone (touch). Published as a static site on GitHub Pages.

## Tech stack
- TypeScript (strict), Vite, Phaser 3 (rendering/input only), Vitest (simulation tests).
- No backend. No external assets for now: draw everything with shapes/text/procedural graphics.
- UI and in-game language: English. All player-facing strings live in `src/i18n/en.ts`, never inline
  (so other languages can be added later without touching game logic).

## ARCHITECTURE RULES (most important)
1. **Simulation is separate from rendering.** `src/sim/` contains the whole game logic and must NOT
   import Phaser, the DOM, or anything browser-specific. It must run in plain Node (for tests).
2. **Renderer only reads sim state.** `src/render/` draws sim state and never mutates it directly.
   Rendering must be swappable later (simple shapes -> pixel art -> isometric) without touching `src/sim/`.
3. **All player actions are Commands.** Input (mouse/touch/keyboard) produces command objects
   (MoveTo, HoldPosition, FocusFire, UseAbility, Retreat...) that are sent to the sim.
   Input code lives in `src/input/` and never changes sim state itself.
4. **Fixed timestep, deterministic sim.** Sim ticks at a fixed rate (e.g. 20 ticks/s), independent of
   frame rate. Use a seeded RNG (`src/sim/rng.ts`); never call `Math.random()` inside `src/sim/`.
   Same seed + same commands = same result.
5. **Pause is a first-class feature.** The sim has `paused` state. While paused the player can select
   units and issue orders; orders are applied on resume (show order markers). Game speed (1x, 2x) also
   lives in the sim loop controller, not in the renderer.
6. **World is grid-based.** Logic uses tile coordinates. Screen/world pixel conversion is only in
   `src/render/` (so isometric projection can be added later).
7. **Data-driven content.** Unit roles, zombie types, weapons, abilities are plain data in `src/data/`,
   not hardcoded in logic. Adding a new role/zombie should be mostly a data change.
8. **Mobile-first UI.** Touch targets at least 44px, no hover-only interactions, layout works in portrait
   and landscape. Desktop gets extra hotkeys but the same commands.
9. **Keep files small** (aim < 300 lines). One responsibility per module.

## Folder structure
```
src/
  sim/        # pure game logic (no Phaser/DOM)
  data/       # roles, zombies, weapons, mission configs
  render/     # Phaser scenes, drawing of sim state
  input/      # mouse/touch/keyboard -> Commands
  ui/         # HUD, panels, buttons
  i18n/       # en.ts
  main.ts
tests/        # Vitest tests for src/sim
docs/
  decisions.md
```

## Game design summary
- **Real time + active pause.** Units act autonomously (aim, shoot, take cover). The player gives
  high-level orders: move, hold position/take cover, focus fire, retreat, use ability (cooldowns).
  The player may pause at any time, select units and issue orders; they execute on resume.
- **Noise system.** Shooting makes noise that attracts zombies; silent play and avoidance are valid tactics.
- **Morale/stress.** Under pressure units shoot worse and may panic. Medic can reduce stress.
- **Roles:** Assault (main damage), Marksman (long range, precise, slower fire), Medic (heal, stress relief),
  Engineer (traps, doors, barricades; added later). Units have random traits (e.g. steady, nervous, tough).
- **Zombies:** Walker (slow, dangerous in groups), Runner (fast, fragile), Brute (high HP),
  Screamer (calls a horde; priority target).
- **Squad is not fixed.** Roster size and composition change during a run (recruits, losses, rescued
  survivors). Permadeath inside a run. Long-term unlocks are the meta layer (later).
- **Run structure:** route map of nodes (mission / supply cache / camp / event), final node = hold the
  evacuation point. Resources: ammo, medkits, parts.
- **Missions:** small maps, 3–5 minutes each (easy difficulty first).

## Controls (one command model, two input schemes)
- Desktop: left click / box select to select, right click to order, Space = pause, hotkeys for abilities.
- Mobile: tap unit to select, tap ground to move, ability buttons at the bottom, pause button, pinch to zoom.

## Workflow rules for Claude
- Work in small steps. After each task: `npm run build` and `npm test` must pass.
- Write Vitest tests for sim logic (movement, commands, pause, determinism).
- Do not add dependencies without a short reason in the PR description.
- Do not hardcode strings, balance numbers, or unit stats in logic; put them in `src/data/`,
  `src/i18n/en.ts`, or constants.
- When a design decision is unclear, choose the simplest option and note it in `docs/decisions.md`.
- Keep `README.md` updated with how to run, test, and deploy.
- Deployment: GitHub Pages via GitHub Actions on merge to `main`. Vite `base` must match the repo name.
