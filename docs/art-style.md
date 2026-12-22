# Art style

How the map looks, why, and how to add or swap art. Numbers live in `src/data/visuals.ts`; this file
explains them. Asset rules (licences, manifest, budget) are in `CLAUDE.md`, "Asset policy".

## Look
- **Top-down, grounded, grim.** Muted asphalt, concrete and brick; no saturated colours on the ground.
  Colour is reserved for things the player must act on: amber for orders, cyan for objectives,
  red-orange for danger, white for focus fire.
- **Grading at render time.** The "Grim" style (default) lowers saturation 25%, adds 8% contrast, cools the
  tint slightly and adds a light vignette (`GRADING.grim`). "Original" turns grading off. Players pick
  it in Settings. Art is authored ungraded, so a pack never bakes the grade in.
- **Light.** Interiors are 12% darker than outdoors. Shots briefly light the ground around the shooter.
  `AMBIENT_TINT` is the hook for per-tier light.
- **Fog.** Unseen ground is 92% dark, remembered ground 55% (40% in high contrast), with soft edges about
  one tile wide. Outside the map is darker still, with a thin border line.

## Layers (draw order)
`src/render/art/layers.ts`, bottom to top: ground, containers, doors, stains, units, roofs, fog dim, fog,
ghosts, effects, objectives, overlays, badges, zoom-out icons, labels, guide arrows. Objective markers sit
above the fog on purpose: you must always see where to go.

## Marker language
One rule for every marker: **an outlined stroke in screen pixels** (a dark outline under the colour), so it
reads at any zoom and on any ground. `MarkerPen` draws them; `MARKERS` in `visuals.ts` lists them, and
the in-game legend is generated from that list.

| Marker | Shape | Colour |
|---|---|---|
| Move order | solid line + chevron | amber |
| Queued order (paused) | dashed line + chevron | amber |
| Focus fire | four corner brackets + cross | white (amber while queued) |
| Extraction | hatched circle, pulsing | grey-green |
| Objective item | case on a ring | cyan |
| Rough location | dashed circle with "?" | cyan |
| Unsearched container | bright rim + corner mark | warm white |
| Gunshot noise | thin ring | red-orange |
| Threat / reinforcements | chevrons at the screen edge | red-orange |
| Formation preview | faint outlines | amber |
| Selection / hold | ring / corner brackets | pale green / grey |

Enemy state badges sit above visible zombies at a fixed screen size: sleeping, wandering, investigating,
chasing. Standing zombies get none. A zombie that went out of sight leaves a dashed "?" ghost.

**Shape before colour.** Every state must differ by shape too (open vs closed door, searched vs not), so
the game reads in greyscale. Check with `?grayscale=1` or the art board's grayscale toggle.

## Zoom
Below 20 px per tile, containers and objectives get 18 px icons at a fixed screen size. Above 26 px per
tile, roofs show the building type. Textures are painted at 64 px per tile (2x the logical tile) and the
canvas renders at the device pixel ratio up to 2.

## How art is wired
1. **What can be drawn** is the `ArtKind` registry, `src/data/art/kinds.ts`: each kind with its variants
   (picked by a hash of tile coordinates and the map seed), the states that must look different, and its
   size in tiles.
2. **Who draws it** is an `ArtPack` (`src/render/art/artPack.ts`). `PROCEDURAL_PACK` paints every kind
   with canvas shapes (`src/render/art/draw/`) and is always the fallback. An atlas pack draws sprites
   from sheets in `public/assets/`.
3. **Which sprite is which kind** is a mapping in `src/data/art/` (`ArtPackMapping`). Swapping a pack
   means changing the mapping, not render code.
4. **Bodies** of soldiers and zombies go through `UnitArt` (`src/render/art/unitArt.ts`). Markers,
   badges and rings stay in the views and never come from a pack.

## Adding or swapping art
1. The maintainer places the pack, with its licence file, in `art-source/<pack>/`. Never download art.
2. Copy only the sprites you use into `public/assets/`, packed into atlases (pages at most 2048x2048,
   total under 3 MB).
3. Add every file to `public/assets/manifest.json` (source URL, author, licence, date, pack). For CC-BY,
   also add `CREDITS.md`. `npm test` fails on a missing entry or a missing file.
4. Add a mapping in `src/data/art/` from `ArtKind` (+ variant, state) to sprite frames, and make it the
   active pack.
5. Open `?screen=artboard`. Every kind shows a "sprite", "partial" or "procedural" flag; check the new
   sprites at all three sizes, on several grounds, graded and in greyscale. One style family per layer:
   don't mix a pixel-art ground with painted props.

## Kinds still drawn procedurally
All of them, for now: no pack has been added yet. The art board and the dev-console coverage table list
them.
