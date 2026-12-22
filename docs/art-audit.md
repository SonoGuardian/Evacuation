# Art audit before TASK 9

Screenshots of City block and District (seed 4) at 390x844 (DPR 2), 844x390 (DPR 2) and 1280x720
(DPR 1), zoomed in (start view) and fully zoomed out, plus a revealed District. One line per problem:
what is confusing, and at which zoom. Status after TASK 9 is in the last column of each line.

1. Street, sidewalk and open lots are three near-identical dark greys; the curb is invisible. All zooms. -> fixed (9c: asphalt vs paver sidewalk with curb, lots with bays/gravel).
2. Building floors use the same grey grid as sidewalks, so "inside vs outside" only reads from the walls. All zooms. -> fixed (9c: floor material per building type, darker interiors).
3. Closed doors, crates and furniture are all brown squares of the same size. All zooms. -> fixed (9c/9d: door leaf + threshold, crate with planks, furniture by kind).
4. Low cover (barriers, rubble) and furniture are grey/brown squares that look like containers. All zooms. -> fixed (9d: cover height classes, distinct silhouettes).
5. Trees and bushes are olive ellipses that look like sleeping zombies (also flat ellipses). All zooms. -> fixed (9d: canopy with leaf clusters and trunk; 9h: sleeping badge on zombies).
6. Containers: unsearched and searched differ only slightly in tint; cabinet vs crate vs locker unclear. Zoomed in. -> fixed (9d: per-kind art, bright rim + corner mark when unsearched, dimmed open lid when searched).
7. Car trunks show a small yellow square that reads like a random light, not "searchable". All zooms. -> fixed (9d: container rim on the car's trunk end).
8. Windows are a 4 px blue line; at zoom-out they vanish into the wall. Zoomed out. -> fixed (9c: glass pane with frame, LOD tick).
9. Roofs are the same grey as walls and give no hint of the building type. All zooms. -> fixed (9c: roof tint per type + glyph at roof centre, 9g labels).
10. Hint circles' "COMPONENT?" label is 6 px tall when zoomed out on District and unreadable. Zoomed out. -> fixed (9e/9g: "?" glyph at fixed screen size).
11. Soldier letters and zombie bodies shrink to 6-8 px when zoomed out on District. Zoomed out. -> partly (9g LOD keeps markers/icons at a fixed screen size; bodies are out of scope).
12. Never-seen black and the area outside the map are the same black, so the map edge is invisible. All zooms. -> fixed (9f: map border and outside colour differ from unseen fog).
13. The extraction zone at the map edge is only a dashed arc; no "exit" meaning. All zooms. -> fixed (9e: hatched zone + flag ring).
14. The command bar shows Hold/Fire/Move/Formation/Search/Heal while nothing is selected (bug: the first visibility pass never ran). All sizes. -> fixed.
15. Doors drawn above roofs look like floating brown squares on an unentered building. Zoomed out. -> fixed (9c: doors drawn as wall-coloured frames with a leaf, LOD ticks).
16. Dumpsters and barriers are similar dark rectangles. Zoomed in. -> fixed (9d: dumpster with lid seam and wheels, jersey barrier profile).
17. The canvas is rendered at CSS resolution, so on DPR 2-3 phones lines and letters are soft. 390x844 and 844x390. -> fixed (9b: render at min(DPR, 2)).
18. Off-screen zombie arrows (red triangles) sit on the same red-brown as the focus-fire colour. 390x844. -> fixed (9e: marker colour families from data).
