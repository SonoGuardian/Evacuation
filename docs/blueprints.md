# Building blueprints

Buildings are plain data in `src/data/buildings/`, one file per type, listed in
`src/data/buildings/index.ts`. The map generator (`src/sim/mapgen.ts`) picks blueprints for each lot
by size, rotates and mirrors them if allowed, and stamps them onto the grid. Every blueprint is
checked by `validateBlueprint` (`src/sim/blueprints.ts`) in `tests/blueprints.test.ts`.

## Legend

| Char | Tile | Meaning |
| --- | --- | --- |
| `#` | wall | blocks movement and sight |
| `.` | floor | walkable |
| `D` | door | generated closed; opens when anyone steps on it (never closes again) |
| `W` | window | blocks movement, not sight or shooting; counts as cover for the hit roll |
| `c` | cover | furniture, shelves: blocks movement, gives cover |
| `L` | floor + loot slot | a container is placed here (kind from the building's loot table) |
| `Z` | floor + zombie slot | standing zombies from `populations` with `slot: 'zombie'` |
| `S` | floor + sleeper slot | sleeping zombies from `populations` with `slot: 'sleeper'` |
| `o` | floor + interest point | reserved for later (objectives, props) |
| space | outside | not part of the building (no roof, no building id) |

A blueprint can add or override characters with its own `legend` (for example fuel pumps on the
gas station forecourt use `outside: true` so they get no roof).

## Rules (checked by the validator)

- Every row is exactly `size.w` characters, and there are `size.h` rows. Only one floor for now.
- Unknown characters are an error.
- The number of doors or openings on the outer edge equals `entrances`.
- A roofed building has at least one real door on its outer edge.
- Every floor and door tile is reachable from an entrance (no sealed rooms).
- Each population rule with a non-zero count has at least one slot of its kind.

Other fields:
- `sizeClass` (`small` / `medium` / `large`): which lots it can go on.
- `rotations`, `mirror`: whether the generator may turn or flip it.
- `tags`: free labels (`residential`, `commerce`...).
- `populations`: zombies placed inside on generation (`count` is an inclusive range).
- `lootTable`: id in `src/data/loot.ts` (what its containers can hold).
- `roof`: hides the interior until a soldier enters (parking garages have none).

## Example: small (house, 8x6)

```
###W####   north wall with a window
#L..#.S#   loot slot in the living room, sleeper slot in the bedroom
#...D..#   inner door between the rooms
W...#..#   window on the west wall
#Z..#.L#   a standing zombie slot, a second loot slot
###D####   the one entrance (entrances: 1)
```

`populations`: up to one sleeper and one standing Walker. `lootTable: 'house'`.

## Example: large (supermarket, 16x11)

```
################
#L.S...L..S...L#   storeroom: three loot slots, two sleeper slots
#..............#
#######D########   storeroom door
#..............#
#.cccc..cccc..L#   shelf rows are cover (c)
#..............#
#.cccc..cccc.Z.#
#Z.............#   standing zombie slots in the hall
#.......L......#
#W#D########D#W#   two entrances (entrances: 2) between front windows
```

`populations`: 2-3 standing and 1-3 sleeping Walkers. `lootTable: 'supermarket'`.

## Adding a building

1. Copy a file in `src/data/buildings/` with a similar size and change the rows.
2. Add it to `BLUEPRINTS` in `src/data/buildings/index.ts`.
3. Add its display name to `t.run.briefing.buildingTypes` in `src/i18n/enRun.ts` (briefing list).
4. Run `npm test`: the blueprint test validates it and the map tests generate maps with it.
