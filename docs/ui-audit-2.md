# UI audit 2 (TASK 15a)

## Screen graph as it was (before TASK 15)

```
Main menu ─┬─ Single mission ─> Mission ─> Mission end ─> Main menu
           └─ The shelter (cross-section or card list)
                 └─ Prepare expedition: Squad -> Loadout -> Review -> Start
                       └─ (departure) Run map ⇄ node sheet (briefing phase) ─> Mission ─> Mission end
                             ├─ Result / Camp / Cache ─> Run map
                             └─ Won / Lost ─> (return) Debrief / Run end ─> Shelter or Main menu
```

| Screen | Shows | Components | Problems |
|---|---|---|---|
| Shelter view (14) | rooms, badges, stock strip, EP, tools | Phaser scene, chips, uiButton, sheets | Stock chips are not tappable (no way to see one resource in detail). Storage is only numbers. |
| Prepare: Squad | candidates / starter squad, capacity | card, chip, uiButton | Fine. |
| Prepare: Loadout | load bar per soldier, spare mag stepper, Gear button (list sheet), pack steppers | steppers, `openPlanGear` sheet | Gear is a list of buttons per slot; you can't see what a soldier wears at a glance. Steppers hide what the base still has. |
| Prepare: Review | per-soldier kg, "takes" list | text | Duplicates the loadout summary. |
| Run map | route, node cards, tools; **Squad panel on the right** (wide) or strip + sheet (narrow) | `runLayout`, `squadPanel`, `nodeCard` | Squad panel takes a third of the width and duplicates the strip. Choosing a node opens a sheet whose primary button starts the mission at once: no place to set up the squad. |
| Briefing (node sheet) | objective, risk, hostiles, area, reward, buildings, loot band, warnings | `briefingSheet` | Mission info only. `ShiftMags` (13e) has no UI at all. Formation, fire mode and gait can only be set inside the mission. |
| Character sheet Gear tab | slot list with Equip buttons | `sheetGearVM` | Text list; no picture of the soldier. |
| Mission end | report, XP, Continue | missionEnd | Continue already goes to the run map (no separate Squad shortcut). |

Dead taps / duplicates found: stock chips (no action), squad strip and squad panel showing the same data side by side on
wide screens, Review step repeating the Loadout summary, run-map node sheet with two different primaries (choose and start).

## Target flow (TASK 15)

```
Shelter hub -> Prepare expedition (Squad -> Loadout with Gear screen) -> Run map (choose mission)
   -> Briefing (mission + squad setup + readiness) -> Deploy -> Mission -> Mission end -> Run map ...
```

A stepper header `Squad -> Loadout -> Map -> Briefing` is shown on Prepare, Run map and Briefing. Squad and Loadout
are reachable from each other on Prepare; Map <- Briefing goes back (draft kept); once the expedition started,
Squad/Loadout are shown as done and are not tappable (the base was already charged).

## Fixtures for review
`?screen=provision`, `?screen=runMap`, `?screen=briefing`, `?screen=storage&fixture=fresh|mid|full|nearcap`,
`?screen=gear&fixture=light|heavy|overloaded|empty`, `?screen=shelter&fixture=mid`, `?screen=sheet&fixture=veteran`.
