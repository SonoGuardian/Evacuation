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

## Units (TASK 10)
- **Bodies** go through `UnitArt` (`src/render/art/unitArt.ts`). `SpriteUnitArt` reads a character pack
  mapping (`src/data/art/units-<pack>.ts`, type in `src/data/art/unitPack.ts`, made active in
  `ACTIVE_UNIT_PACK`); anything it lacks goes to `ProceduralUnitArt`, which paints overhead bodies in
  code. Unit kinds: `soldier.assault|marksman|medic`, `zombie.walker|runner`, and `zombie.brute|screamer`
  placeholders (`src/data/units/unitKinds.ts`).
- **Anchor and scale:** the anchor is the body centre (the unit's position). A body fits a 0.9-tile
  footprint at scale 1; per-type scale: Walker 1.0, Runner 0.9, Brute 1.4, Screamer 0.95, soldiers 1.0.
  A mapping's `scale` corrects packs drawn at another size.
- **Directions:** `rotate` (one overhead pose rotated by facing, 16 steps), `4dir` or `8dir` (direction d
  of a clip is on row `row + d`, nearest direction picked from facing).
- **Clips:** soldiers `idle idle_aim walk walk_aim sneak shoot reload hit channel death dead`; zombies
  `idle sleep shamble run attack hit death dead`. Missing clips fall back (`shoot -> idle_aim -> idle`,
  `run -> shamble -> walk`, see `CLIP_FALLBACK`), then to procedural. Frames advance on sim ticks: pause
  freezes them, 2x doubles them. Procedural frames also get walk sway, recoil, attack lunge and a death
  collapse, so a pack with one static pose still moves.
- **Outlines:** soldiers have a thin light outline, zombies a dark red one, so they differ in greyscale.
- **Looks:** each soldier has a `SoldierLook` (skin, hair, hair style, headgear, uniform, accent;
  palettes in `src/data/units/looks.ts`). A sprite pack with a **recolour mask** (same layout; R = skin,
  G = uniform, B = accent) gets one baked sheet per look. Role reads from gear: plate carrier, scoped
  rifle, medic backpack with a cross, plus the role chip beside the body.
- **Zombie variants:** 3-6 per type by `hash(id, mapSeed)`; outfit set by where the zombie spawned
  (`src/data/units/outfits.ts`: clinic medical, police uniform, warehouse workwear, school casual, else
  civilian). **Limitation without a pack:** one procedural body per type, told apart by scale, shoulder
  width, lean, arm reach and colour; real silhouettes need a pack.
- **Adding a character pack:** place it with its licence in `art-source/`, copy the used sheets (and
  masks) to `public/assets/`, add each file to `public/assets/manifest.json` (and `CREDITS.md` for
  CC-BY), write the mapping, set `ACTIVE_UNIT_PACK`, then check every kind, clip and facing on
  `?screen=unitboard`.
- **Adding a zombie type:** add it to `src/data/zombies.ts`, give it a `UNIT_KIND_DEFS` entry and a
  variant count, and (optionally) a mapping.

## Kinds still drawn procedurally
All of them, for now: no map pack and no character pack has been added yet. The art board, the unit
board and the dev-console coverage table list them.
