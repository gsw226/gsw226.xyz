# Decisions

A student developer's desk by the window on Christmas night: nobody is there, the lamp is on, it snows outside.

- **Deliverable:** loop, 8 s, seamless. `../hero.mp4` (1120x400, 30 fps, no sound) and `../hero.png` (frame 0, 2x).
- **Budget:** 75 min.
- **Frame:** 560x200, locked camera, front view, close on the desk top. Smallest thing that must read: the CD disc,
  28 px across. Phones crop 130 px off each side, so every subject sits in x 130..430.
- **Input:** words only. The brief fixes the objects, the base colours and the edges.
- **Planes:** sky (deep navy) / far blocks with a few lit windows / near snowy roofs / wall and window frame / desk
  and the things on it. Darkest dark: the room's rim, exactly #0C1222. Lightest light: under the lamp shade.
- **Shapes:** window 148x94, tree 58x92, lamp 46x72, laptop 74x56, CD player 36x36, curtains, books, mug, two gifts,
  notebook, mandarins, cookies, snow globe; in the dark outer part books, three small pictures and a shelf. The desk runs across the whole frame and sinks into the dark on both sides.
- **Forms:** wall and frame flat, desk a plane pitched 60, mug, shade, balls and globe round, curtains ridged.
- **Materials:** wall in vertical boards 15 px; desk in long boards; cloth in folds; the tree in needle strokes.
- **Light:** the lamp is the key (warm, pool on desk and wall). Laptop: cool, small. Window: a very weak cool fill.
  Tree and string bulbs: small soft lights. Cast shadows on the desk run away from the lamp, baked as occlusion.
- **Motion:** near snow 1 px a frame, far snow 1 px every 2 frames; CD one turn in 4 s, 40 steps of 3 frames; bulbs
  dim in four groups one after another, 4 s; steam 2 s and 4 s; cursor 1 s. At t = 0 every bulb and the cursor are on.
- **Palette:** ramps per material under the lamp and under the cool fill, no colour darker than #0C1222. Cobalt only
  on the CD label, the screen and one or two bulbs. Red and green only on the tree and the gifts.
- **Sound:** none.
- **Anchor:** none
- **Regions to check:** tree, window, lamp, laptop, cd, desk, wall.
- **Out of scope:** people, animals, letters, digits, logos, a floor, camera moves.
