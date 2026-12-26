# ㄱ street lamp on a snowy roadside

- **Deliverable:** loop, 8 s, `../lamp.mp4` (1680x420, 30 fps, no sound) and `../lamp.png` (frame 0, x2).
- **Budget:** 45 min (the 840x210 redraw).
- **Frame:** 840x210, x2, redrawn from a 560x140 version, not enlarged: the same places and proportions, finer edges and
  more in them. The smallest thing that must read is the snowman, 60 px, 29 % of the short side. Camera locked,
  side view with a raised ground.
- **Input:** words (the page brief). It fixes the size, the palette anchors, the subject and the edge colour.
  One sentence: everyone has gone in; the lamp still lights the snowman and the sled they left behind.
- **Planes:** sky `#0C1222`, L 18-24 · bg2 far ridge, L 20-26 · bg1 fir wood, L 20-30 · play plane: snow field, two
  houses, firs, fence, lamp, snowman, sled, road, L 18-95 (holds the lightest light: the pool) · fore: two dark snow
  banks with dry grass in the bottom corners, L 18-26.
- **Shapes:** lamp ㄱ 150x144 px at x 348-498 (stroke 30; the mark is 539x445 with a stroke of 105-114, the leg is a
  little longer to reach the snow). Lamp head under the LEFT end of the bar. Light cone 366 +- 81 px at the ground.
  Snowman x 400. Everything that carries the picture is inside x 195-645.
- **Forms:** snow: slopes from a height field. Lamp: a slab with a 3 px bevel. Snowman: two balls. Firs: cones in tiers.
- **Materials:** snow in long low drifts (unit 30-60 px, along the ground) combed by fine wind streaks; painted steel; logs on the houses, 4 px;
  fir boughs in tiers of 10-14 px, the hem in tapered tufts, with snow on each.
- **Light:** key = the street lamp, warm, from above (a point light at the head and a flat pool on the snow). Fill =
  night sky, very weak and cold. The house windows are small soft lights that land on their own snow.
- **Shade, and no rims:** `castShade` lays each thing's own silhouette on the snow on the side away from its light and
  nowhere else (the lamp for the snowman, the sled and the leg; the sky, short, for the rest; the sun by day). Four things
  drew a dark or bright line round every object and stay off: ellipses of shade round the feet, `sun.shadowStrength`, bloom
  (on the dark sky it snaps to a ring) and the bake's finishing pass (it turns the last px of a silhouette from the light).
- **Motion:** snow in two layers (30 and 60 px/s, 1 and 2 px per frame) · lamp tremble +-1.6 % (x3 in the lit air, none on the pool: pale snow crawls), 5 and 13 cycles · scarf end,
  4 cycles, held steps · windows, 1-3 cycles · chimney smoke, whole noise wraps · one clump of snow slides off the bar
  once a loop.
- **Palette:** night `#0C1222` is the darkest entry; snow, cobalt `#4F74FF`, wood, green (firs only), red (scarf only),
  carrot, window glow, plus what the lamp and the night make of each. Under 256.
- **Edges:** the last thing drawn is the night itself, closing in from the left, right and top in steps, solid on the
  outermost px, so the picture has no frame on the page.
- **Sound:** none.
- **Anchor:** none
- **Regions to check:** lamp bar, lamp post, snowman, pool, left house, road, right firs.
- **Rebuild:** `engine/` is a copy of pixelcore 0.3.0 and is not committed. Copy it back
  (`new-project.mjs lamp --kind loop --size 840x210 --force` into an empty folder, take its `engine/`), serve this folder,
  then `PX_PORT=<port> zsh deliver.sh` for the night and `PX_PORT=<port> zsh deliver.sh day` for the morning. Check that
  the night has not changed first: frame 0 of `index.html`, x2, is `../lamp.png` to the pixel. Limits: night 800 KB, day
  400 KB; `deliver.sh` holds the lowest crf for each.
- **Out of scope:** people, animals, letters or numbers, logos, cars.

## The morning after (`index.html?time=day`)

The page lays `../lamp-day.mp4` over `../lamp.mp4` and fades between them, so both share one set of shapes. `pick(night,
day)` in `main.js` chooses a colour or a light; it never moves a thing.

- **Deliverable:** `../lamp-day.mp4` and `../lamp-day.png`, the same size and length as the night. Budget: 40 min.
- **Light:** a low warm sun behind on the left (`SUN`) over a blue sky fill (`SHY`): lit snow is cream, shade is blue.
  The street lamp, the windows and the bulbs are off: no emission, no point lights, no cone, no bloom.
- **Shadows:** `castShade` lays the painted silhouette of every fir, house, fence, the ㄱ, the snowman and the sled on
  the snow, to the right and a little toward us (`ray`, px per px of height). It writes the `ao` byte, and `ao` takes
  the whole key away, so the shade is the sky's blue and no shadow is painted into a colour. They stop at the near
  banks.
- **Sky:** pale blue where the snow clouds part, white banks, peach low behind the wood. The ridge and the wood sit in
  50-62 % haze.
- **ㄱ:** cobalt `#2B50E0`, the sun raking over its face in five broad steps. The icicles are darker than the sky here, or they would vanish in it.
- **Motion:** smoke, scarf end and the slipping snow as at night. Four flakes a loop, one or two in the air.
- **Edges:** the same steps as the night, in the morning page's `#F1F4F9`. `grade.shoulder` is 1, because the default
  roll-off turns that white grey.
