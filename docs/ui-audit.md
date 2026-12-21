# UI audit (TASK 7)

Checked 2026-12-21 at 390x844 (portrait phone), 844x390 (landscape phone) and 1280x720, before any
TASK 7 change. One line per problem. Status after TASK 7: `[x]` fixed (with where), `[~]` kept on purpose.

## Mission HUD
- [x] Squad card text is 11-12 px (name/role/weapon/status/ammo); `30 | 4` ammo is cryptic. → 7f: text on the UI scale, HP number, rounds + magazine pips, status icons.
- [x] Command buttons: state labels ("FIRE", "MOVE") are ~9 px and disabled buttons are barely visible. → 7f: icon + label + state, contextual (hidden instead of disabled), long-press descriptions.
- [x] Landscape: squad cards take about a third of the height and cover the map. → 7f: compact cards and a one-row command bar under 500 px height.
- [~] Squad starts at the very left edge of the view, partly off-screen (camera not centered on squad). → kept: the map edge stays at the screen edge; the squad is fully visible (decisions.md).
- [x] Paused state is a banner in the middle of the map, covering units; no count of queued orders. → 7f: PAUSED strip under the top bar with the count, Clear orders, tap a marker to cancel.
- [x] Objective line is small plain text without icon or progress. → 7f: tracker with icon and progress bar; edge arrow to the objective.
- [x] Help panel is a wall of text that covers the squad cards; no close button (only the Help toggle). → 7e: Help sheet with tabs, Close and Esc.
- [x] Dev panel overlaps the paused banner, and stays open behind the end screen. → 7c/7f: end screen is opaque; no banner; Dev can be hidden in Settings.
- [x] Selected card relies on colour only; KIA state not marked with an icon. → 7f: outline + check mark; KIA grey with a cross.

## Mission end
- [x] Letter-spaced title wraps on a phone ("SQUAD / EXTRACTED"). → 7c.
- [x] Landscape: the second button is clipped below the screen; no scroll/sticky footer. → 7c: scrolling page, sticky footer.
- [x] Stats are a flat list with no verdict or story; "Survivors extracted" label wraps. → 7c: verdict, tiles, awards, timeline, map recap, insights.
- [x] Single-mission primary action is "Restart mission", which is not the most likely next step. → 7c: Main menu on success, Retry on failure.

## Main menu
- [x] Seed field is the first thing on the screen (an advanced option). → 7e: under Advanced.
- [x] No Settings or How to play; "Controls" sits at the bottom. → 7e.

## Run map / briefing / camp / cache / run end
- [x] Future layers are dimmed so much that their text is hard to read (planning needs it). → 7d: readable, open read-only.
- [x] Risk is red skull glyphs only; no number, colour carries the meaning. → 7d: icons + text label.
- [x] Portrait: squad panel is below the whole route, out of view. → 7d: squad strip on narrow screens.
- [x] Briefing is a separate screen; Start / Back sit at the top instead of the thumb zone. → 7d: bottom sheet, actions at the bottom.
- [x] HP number is 10 px text inside the bar. → 7d.
- [x] "Tier", "Layer" are internal words; zombie band reads "6-7 zombies incl. ~1 Runners". → 7d: area names, plain counts.
- [x] Abandon uses a two-tap button with no explanation of the consequence. → 7d: confirm dialog (can be turned off in Settings).

## Manual UI checklist (end of TASK 7)

Automated pass with Playwright on menu, mission HUD (paused with a queued order), mission end, run map
and run end, at 360x640, 390x844, 844x390, 768x1024, 1280x720 and 1920x1080:

- [x] No horizontal overflow on any screen and size.
- [x] Every visible button, input and link is at least 44 px, except the timeline markers in the
      mission end chart (small SVG targets; the 44 px Previous / Next buttons step through them).
- [x] No visible text under 11 px.
- [x] No page errors.
- [x] Grayscale (390x844 HUD): selection (check mark), KIA (cross), low HP (striped bar, underlined
      number), low ammo (underlined rounds) and the PAUSED chip still read without colour.
- [x] Full run played to the end on desktop, portrait phone and landscape phone (scripted).
