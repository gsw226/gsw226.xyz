# ㄱ street lamp on a snowy roadside

- **Deliverable:** loop, 8 s, `../lamp.mp4` (1120x280, 30 fps, no sound) and `../lamp.png` (frame 0, x2).
- **Budget:** 50 min.
- **Frame:** 560x140, x2. The smallest thing that must read is the snowman, 34 px, 24 % of the short side. Camera locked,
  side view with a raised ground.
- **Input:** words (the page brief). It fixes the size, the palette anchors, the subject and the edge colour.
  One sentence: everyone has gone in; the lamp still lights the snowman and the sled they left behind.
- **Planes:** sky `#0C1222`, L 18-24 · bg2 far ridge, L 20-26 · bg1 fir wood, L 20-30 · play plane: snow field, two
  houses, firs, fence, lamp, snowman, sled, road, L 18-95 (holds the lightest light: the pool) · fore: two dark snow
  banks with dry grass in the bottom corners, L 18-26.
- **Shapes:** lamp ㄱ 100x96 px at x 232-332 (stroke 20; the mark is 539x445 with a stroke of 105-114, the leg is a
  little longer to reach the snow). Lamp head under the LEFT end of the bar. Light cone 244 +- 52 px at the ground.
  Snowman x 266. Everything that carries the picture is inside x 130-430.
- **Forms:** snow: slopes from a height field. Lamp: a slab with a 2 px bevel. Snowman: two balls. Firs: cones in tiers.
- **Materials:** snow in long low drifts (unit 20-40 px, along the ground); painted steel; boards on the houses, 3 px;
  fir boughs in tiers of 6-9 px with snow on each.
- **Light:** key = the street lamp, warm, from above (a point light at the head and a flat pool on the snow). Fill =
  night sky, very weak and cold. The house windows are small soft lights that land on their own snow.
- **Motion:** snow in two layers (15 and 30 px/s, whole px per frame) · lamp tremble +-1.6 % (x3 in the lit air, none on the pool: pale snow crawls), 5 and 13 cycles · scarf end,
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
  (`new-project.mjs lamp --kind loop --size 560x140 --force` into an empty folder, take its `engine/`), serve this folder,
  then `PX_PORT=<port> zsh deliver.sh` for the night and `PX_PORT=<port> zsh deliver.sh day` for the morning. Check that
  the night has not changed first: frame 0 of `index.html`, x2, is `../lamp.png` to the pixel.
- **Out of scope:** people, animals, letters or numbers, logos, cars.

## The morning after (`index.html?time=day`)

The page lays `../lamp-day.mp4` over `../lamp.mp4` and fades between them, so both share one set of shapes. `pick(night,
day)` in `main.js` chooses a colour or a light; it never moves a thing.

- **Deliverable:** `../lamp-day.mp4` and `../lamp-day.png`, the same size and length as the night. Budget: 40 min.
- **Light:** a low warm sun behind on the left (`SUN`) over a blue sky fill (`SHY`): lit snow is cream, shade is blue.
  The street lamp, the windows and the bulbs are off: no emission, no point lights, no cone, no bloom.
- **Shadows:** `sunShade` lays the painted silhouette of every fir, house, fence, the ㄱ, the snowman and the sled on
  the snow, to the right and a little toward us (`RAY`, px per px of height). It writes the `ao` byte, and `ao` takes
  the whole key away, so the shade is the sky's blue and no shadow is painted into a colour. They stop at the near
  banks.
- **Sky:** pale blue where the snow clouds part, white banks, peach low behind the wood. The ridge and the wood sit in
  50-62 % haze.
- **ㄱ:** cobalt `#2B50E0`, the sun raking over its face in five broad steps. The icicles are darker than the sky here, or they would vanish in it.
- **Motion:** smoke, scarf end and the slipping snow as at night. Three flakes a loop, one or two in the air.
- **Edges:** the same steps as the night, in the morning page's `#F1F4F9`. `grade.shoulder` is 1, because the default
  roll-off turns that white grey.
