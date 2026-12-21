# Evacuation

Browser real-time tactics roguelike with active pause: lead a small squad through a
zombie-infested modern city. Runs on desktop (mouse + keyboard) and phones (touch).

Current state (TASK 2): a procedurally generated city block, four soldiers, selection, A* movement,
pause with queued orders, 1x/2x speed, camera pan/zoom, and basic combat: soldiers shoot on their own
(line of sight, cover, accuracy curve, limited ammo), Walker zombies chase what they see and attack in
melee. Fog of war: you only see zombies your soldiers can see. A dev menu spawns zombies for testing.

TASK 4: missions have objectives - reach the extraction point (City block), retrieve the case and
extract (District), or kill everything (City block: sweep). Fire discipline (Free / Return / Hold),
sneaking (half speed, quiet footsteps, idle zombies notice you only up close), squad formations
(Column / Line / Wedge, the group arrives together), an event log, auto-pause on important events,
and "last seen" markers for zombies that left your view. Every mission can be finished without a shot.

Missions:
- **City block**: reach the extraction point at the map edge.
- **District** (larger): find the case inside a building, then reach extraction with it.
- **City block: sweep**: kill every zombie.

TASK 3: gunshots make noise that draws zombies; Runner zombies (fast, fragile); mission ends with
Area clear / Squad lost and stats; main menu with two missions (City block, larger District).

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
| Fire mode (Free / Return / Hold) | X, or the Fire button | Fire button |
| Walk / Sneak | C, or the Move button | Move button |
| Formation (Free / Column / Line / Wedge) | G or the Formation button opens the list (preview on hover) | Formation button |
| Hold position | H, or the Hold button | Hold button |
| Pause / resume | Space, or the Pause button | Pause button |
| Speed 1x/2x | F, or the Speed button | Speed button |
| Auto-pause settings | Help panel checkboxes (saved in the browser) | Help panel |
| Jump to auto-pause reason | Show button in the paused banner | Show button |
| Dev tools | Dev button (spawn zombies, reveal map, refill ammo, teleport to extraction, complete objective) | Dev button |
| Pan | Right or middle drag, arrow keys | One-finger drag |
| Zoom | Mouse wheel | Pinch |

Orders given while paused are shown as dashed amber lines (to each soldier's formation slot) and
execute when you resume. By default the game auto-pauses when a soldier goes down or runs out of ammo
(toggles in the Help panel). The shortest way to the objective is guarded; a quieter detour always exists.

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
