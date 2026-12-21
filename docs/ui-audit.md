# UI audit (TASK 7)

Checked 2026-12-21 at 390x844 (portrait phone), 844x390 (landscape phone) and 1280x720, before any
TASK 7 change. One line per problem; status is updated as TASK 7 sub-steps land.

## Mission HUD
- [ ] Squad card text is 11-12 px (name/role/weapon/status/ammo); `30 | 4` ammo is cryptic.
- [ ] Command buttons: state labels ("FIRE", "MOVE") are ~9 px and disabled buttons are barely visible.
- [ ] Landscape: squad cards take about a third of the height and cover the map.
- [ ] Squad starts at the very left edge of the view, partly off-screen (camera not centered on squad).
- [ ] Paused state is a banner in the middle of the map, covering units; no count of queued orders.
- [ ] Objective line is small plain text without icon or progress.
- [ ] Help panel is a wall of text that covers the squad cards; no close button (only the Help toggle).
- [ ] Dev panel overlaps the paused banner, and stays open behind the end screen.
- [ ] Selected card relies on colour only; KIA state not marked with an icon.

## Mission end
- [ ] Letter-spaced title wraps on a phone ("SQUAD / EXTRACTED").
- [ ] Landscape: the second button is clipped below the screen; no scroll/sticky footer.
- [ ] Stats are a flat list with no verdict or story; "Survivors extracted" label wraps.
- [ ] Single-mission primary action is "Restart mission", which is not the most likely next step.

## Main menu
- [ ] Seed field is the first thing on the screen (an advanced option).
- [ ] No Settings or How to play; "Controls" sits at the bottom.

## Run map / briefing / camp / cache / run end
- [ ] Future layers are dimmed so much that their text is hard to read (planning needs it).
- [ ] Risk is red skull glyphs only; no number, colour carries the meaning.
- [ ] Portrait: squad panel is below the whole route, out of view.
- [ ] Briefing is a separate screen; Start / Back sit at the top instead of the thumb zone.
- [ ] HP number is 10 px text inside the bar.
- [ ] "Tier", "Layer" are internal words; zombie band reads "6-7 zombies incl. ~1 Runners".
- [ ] Abandon uses a two-tap button with no explanation of the consequence.
