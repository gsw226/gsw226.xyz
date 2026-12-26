# Decisions

A student developer's desk by the window on Christmas night: nobody is there, the lamp is on, it snows outside.

- **Deliverable:** loop, 8 s, seamless. `../hero.mp4` (1680x600, 30 fps, no sound) and `../hero.png` (frame 0, 2x).
- **Budget:** 45 min for the 840x300 version (75 min for the first, 560x200 one).
- **Frame:** 840x300, locked camera, front view, close on the desk top. Smallest thing that must read: the CD disc,
  43 px across. Phones crop 195 px off each side, so every subject sits in x 195..645.
- **Units:** the composition is laid out on a 560x200 grid and drawn at 1.5 px a unit. Outlines are computed at the
  frame's own px, never enlarged, and the detail (keys, code lines, springs, spines, needles, grain) is counted in px.
- **Input:** words only. The brief fixes the objects, the base colours and the edges.
- **Planes:** sky (deep navy) / far blocks with a few lit windows / near snowy roofs / wall and window frame / desk
  and the things on it. Darkest dark: the room's rim, exactly #0C1222. Lightest light: under the lamp shade.
- **Shapes (units):** window 148x94, tree 58x92, lamp 46x72, laptop 74x56, CD player 38x40, curtains, books, mug, two
  gifts, notebook, mandarins, cookies, snow globe; in the dark outer part books, three small pictures and a shelf. The
  desk runs across the whole frame and sinks into the dark on both sides.
- **Forms:** wall and frame flat, desk a plane pitched 58, mug, shade, balls and globe round, curtains ridged.
- **Materials:** wall in vertical boards 22 px; desk in long boards; cloth in folds; the tree in needle strokes.
- **Light:** the lamp is the key (warm, pool on desk and wall). Laptop: cool, small. Window: a very weak cool fill.
  Tree and string bulbs: small soft lights.
- **Shadows:** each is the thing's own footprint pushed away from the light, in three steps, baked as occlusion: away
  from the lamp by night, from the window by day. No `bakeOcclusion`: its contact shade runs all round a thing and
  read as a dirty outline. The lit side and the top of a thing have no dark line.
- **Motion:** near snow 2 px a frame, far snow 1 px a frame; CD one turn in 4 s, 60 steps of 2 frames; bulbs dim in
  four groups one after another, 4 s; steam 2 s and 4 s; cursor 1 s. At t = 0 every bulb and the cursor are on.
- **Palette:** ramps per material under the lamp and under the cool fill, no colour darker than #0C1222. The wood has
  one long ramp from the pool into the night, so the desk does not break into patches. Cobalt only on the CD label, the
  screen and one or two bulbs. Red and green only on the tree and the gifts.
- **Sound:** none.
- **Anchor:** none
- **Regions to check:** tree, window, lamp, laptop, cd, desk, wall.
- **Out of scope:** people, animals, letters, digits, logos, a floor, camera moves.

## The morning (`?time=day`)

The same desk on Christmas morning, for when the page's light is on. The page lays it over the night and cross-fades,
so every object has the same place and outline px for px; only light, sky, lamps, snow and shadows differ.
`../hero-day.mp4` and `../hero-day.png`, same size, length and rate.

- **Edges:** the outermost px are exactly #F1F4F9, the morning page's colour. The room fades into it over the same
  widths as the night sinks, laid over the lit frame in 16 steps.
- **Outside:** pale blue sky, warm at the roofs; far blocks in light blue, their windows off; the sun on the right
  slopes. The snow has stopped: two late flakes, one fall per loop.
- **Light:** the sun, low from the right behind the houses, through the panes. `sunlight()` follows each desk px back
  to the window: a bar or an object in the way leaves its shadow. It is baked as emissive light, not painted. The rest
  is soft daylight. The frame ends below the desk's edge, so there is no floor for the sun to land on.
- **Off:** the lamp, its cone and pool, the string, the tree's bulbs and star, the snow globe, the far windows. Glass
  and balls keep their colours. The lamp's metal is two steps darker: it stands against the light.
- **Still moving:** the CD, the steam, the cursor, the two flakes.
- **Palette:** its own (`dayPalette`): each ramp in daylight, in the sun, and on into the mist. The wall's ramp is
  greyer than at night, or daylight turns it bright blue. `grade.shoulder` is 0.96 so the page's near-white survives.

## Rebuild

1. `engine/` is a copy of pixelcore 0.3.0 and is not committed. Run `new-project.mjs hero --kind loop --size 840x300` in
   an empty folder and copy its `engine/` here.
2. Serve this folder: `PX_PORT=<port> node <pixelcore>/scripts/serve.mjs --port <port> --detach`.
3. `PX_PORT=<port> sh deliver.sh night`, then the same with `day`. It records, checks the seam, encodes at the lowest crf
   that fits the limit (night 1500 KB, morning 700 KB), writes the mp4 and the png and runs `check.sh`. `KEEP=1` only
   encodes the last recording again. `sh look.sh` is a quick look at frame 0 of both.
4. A change to one version must not move the other: compare the outlines of the two pngs.
