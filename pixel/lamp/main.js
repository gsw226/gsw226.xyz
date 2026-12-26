// @ts-check
// The ㄱ street lamp: a snowy roadside at night, an 8 s loop. The choices are in DECISIONS.md.
// Everything is painted unlit into layers once, then lit by the engine; what moves is a pure function of r.time.
// `?time=day` is the morning after: the same shapes in the same places; colours, light and what is lit differ.
import plan from './plan.json' with { type: 'json' };
import { createApp, setFrame, withUrlEnv, bakeScene, layerStack, buildPalette, registerPalette, rampFrom, mixRamps,
  veilTones, hexToLinear, makeStyle, hash2, valueNoise, cycle, wave, emisGIOcc, litRamp, mixAir } from './engine/pixelcore.js';

const T = 8;
const [W, H] = plan.size;
setFrame(W, H);
const DAY = new URLSearchParams(location.search).get('time') === 'day';
/** @template N, D @param {N} night @param {D} day @returns {N | D} */
const pick = (night, day) => (DAY ? day : night);

// ---- colours: unlit bodies, dark to light -----------------------------------------------------------------------
const NIGHT = 0x0c1222, GLOW = 0xffc46b, MIST = 0xf1f4f9;
const EDGE = pick(NIGHT, MIST);  // the page's own colour round the picture
const SNOW = rampFrom(pick([0x5a6a90, 0x8595b8, 0xb3c0d8, 0xd6deea, 0xf2f5fa], [0x8c9cc0, 0xb2bfd8, 0xd3dbe8, 0xe8ebf0, 0xf8f8f8]), 7);
const COB = rampFrom(pick([0x1c2a66, 0x3450c0, 0x4f74ff, 0x86a2ff, 0xc4d2ff], [0x18297c, 0x1b3594, 0x2b50e0, 0x5478f4, 0xa8bcff]), 7);
const FIR = rampFrom([0x12281f, 0x1f4a38, 0x2f6b4f, 0x4c8a6a], 5);
const WOOD = rampFrom([0x231a1c, 0x5c4740, 0x9a7a62], 5);
const RED = rampFrom([0x7a1f2a, 0xe5484d, 0xff8a80], 4);
const IRON = rampFrom([0x161c30, 0x3c4660, 0x8a96b0], 5);
const CARROT = 0xe8894a, CARROT_LOW = 0xb8642f, COAL = 0x1a2030;
const SKYT = rampFrom(pick([NIGHT, 0x141d36, 0x1e2b4e], [0xc4daf1, 0xe8f0f8, 0xfeeedc, 0xffe4c6, 0xffdcb6]), 7);
const SHADE = rampFrom([NIGHT, 0x1a2644, 0x2c3c64, 0x465a88, 0x6c80ac], 14);  // snow with no lamp on it, down to the night
const SMOKE = rampFrom(pick([0x1a2442, 0x2c3a5c, 0x43547a], [0xd2dcea, 0xb4c1d6, 0x9dadc8]), 4);
const FLAKE = { far: 0x3a4a70, near: 0x5c6e98, lit: 0xffe2b0, bright: 0xfff4dc };
/** what glows at night and is only a thing by day: window glass, bulbs, the glass of the lamp and its rim */
const PANE = pick([GLOW, 0xffe2a8], [0x50658a, 0x7d92b4]), BULB = pick(GLOW, 0x7e5a4a), GLASS = pick([0xffe2a8, GLOW], [0xd9e1ec, 0xa9b6cc]);
const lit = (/** @type {number} */ emis) => pick(emis, 0);
const BANK = pick([SHADE[7], SHADE[5], SHADE[3]], [0xfff9f1, 0xcfdaec, 0xbccae2]), GRASS = pick([SHADE[6], SHADE[3]], [0xc0a47c, 0x8d785e]);
const ICE = pick([SNOW[3], SNOW[5], SNOW[6]], [0x7f9ccb, 0x96b1da, 0xaec6e8]);  // by day darker than the sky behind it
const SLIP = pick([SHADE[11], SHADE[12], SHADE[13]], [0xdfe6f0, 0xeef1f6, 0xffffff]);

// ---- the stage --------------------------------------------------------------------------------------------------
const L = { x0: 348, x1: 498, y0: 27, s: 30, foot: 171 };  // the ㄱ: bar to the left, leg down on the right
const LAMP = { x: 366, y: 76 }, GROUND = 174, SPREAD = 81;  // the head hangs under the bar's left end
const MAN = { x: 400, y: 178 };
/** firs: x, foot, height */
const TREES = [[45, 145, 45], [93, 151, 78], [138, 142, 35], [192, 148, 68], [208, 144, 32], [298, 142, 38], [534, 148, 75], [562, 142, 30], [645, 145, 57], [670, 151, 86], [718, 142, 36], [760, 147, 62], [800, 144, 42]];
const HOUSE = { x: 219, y: 142, w: 54, h: 20, roof: 15 }, HOUSE2 = { x: 585, y: 140, w: 39, h: 17, roof: 12 };
const SLED = { x: 296, y: 171 };

const stack = layerStack({ planes: 2, near: 1, sky: true, haze: pick({ color: 0x18223c, to: 0.4 }, { color: 0xdde7f3, near: 0xcfdcec, from: 0.5, to: 0.62 }), quiet: true });
const [P1, P2] = stack.planes;
const ZF = { back: 0.56, house: 0.55, tree: 0.53, field: 0.5, cone: 0.485, post: 0.46, man: 0.44, front: 0.42 };

const backY = (/** @type {number} */ x) => Math.round(136.5 + 3.6 * Math.sin(x / 64.5 + 1) + 2.4 * Math.sin(x / 25.5));
const fieldY = (/** @type {number} */ x) => Math.round(154.5 + 3.9 * Math.sin(x / 91.5 + 2.4) + 2.1 * Math.sin(x / 34.5 + 1));
const roadY = (/** @type {number} */ x) => Math.round(187.5 + 1.8 * Math.sin(x / 57) + 1.2 * Math.sin(x / 19.5 + 2));
const clamp = (/** @type {number} */ v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** One drift of snow: from its crest line to the frame's foot. The relief is a height field; its slope is the normal.
 *  Wind has combed it: fine streaks lie along the broad ones.
 *  @param {any} pb @param {(x: number) => number} top @param {number} z @param {number} body @param {number} seed */
function drift(pb, top, z, body, seed) {
  const h = (/** @type {number} */ x, /** @type {number} */ y) => valueNoise(x / 39, y / 9, seed) * 7.5 + valueNoise(x / 13.5, y / 4.5, seed + 1) * 2.1 + valueNoise(x / 8, y / 2.6, seed + 2) * 0.7;
  for (let x = 0; x < W; x++) for (let y = top(x); y < H; y++) {
    const d = y - top(x), gx = h(x + 1, y) - h(x - 1, y), gy = h(x, y + 1) - h(x, y - 1);
    const lip = d < 3 ? 1 : 0, tone = valueNoise(x / 28, y / 4.8, seed + 7), comb = valueNoise(x / 15, y / 1.7, seed + 9);
    pb.brush({ z, occ: 0, emis: 0, mat: null, nx: clamp(-gx * 0.5, -0.8, 0.8), ny: clamp(-0.35 - lip * 0.3 - gy * 0.35, -0.95, 0.5) });
    pb.put(x, y, SNOW[clamp(body + lip + (tone > 0.68 ? 1 : tone < 0.3 ? -1 : comb > 0.8 ? 1 : comb < 0.17 ? -1 : 0), 0, 6)]);
  }
}

/** A fir: boughs in tiers, each with its own snow; the hem hangs in tapered tufts. @param {any} pb */
function fir(pb, /** @type {number} */ x, /** @type {number} */ base, /** @type {number} */ h, /** @type {number} */ z, /** @type {number} */ seed) {
  const tiers = Math.max(3, Math.round(h / 12)), half = h * (0.29 + hash2(seed, 1) * 0.06), lean = (hash2(seed, 2) - 0.5) * 0.06;
  pb.brush({ z: z + 0.004, occ: 0, emis: 0, nx: -0.4, ny: 0, mat: null }).rect(x - 2, base - 5, 2, 6, WOOD[2]);
  pb.brush({ nx: 0.4 }).rect(x, base - 5, 2, 6, WOOD[1]);
  for (let i = 0; i < h - 3; i++) {
    const y = base - h + i, f = (i / (h - 3)) * tiers, k = Math.min(tiers - 1, Math.floor(f)), u = f - k;
    const cx = x + lean * (h - i);
    for (const side of [-1, 1]) {
      const long = 0.86 + hash2(seed + k * 7, side + 3) * 0.3;
      const w = half * ((k + 0.25 + 0.75 * u) / tiers) * long * (0.9 + 0.1 * u);
      for (let d = side < 0 ? 1 : 0; d <= w; d++) {
        const px = Math.round(cx + side * d), r = d / Math.max(1, w), tuft = Math.floor(px / 5), into = Math.abs(px - tuft * 5 - 2) / 2;
        // the drooping hem: tufts of 5 px that end in a point, the gaps between them are open
        if (r > 0.25 && u > 0.76 + 0.3 * hash2(tuft, k, seed) * (1.25 - into * 0.7)) continue;
        // snow lies on the upper face of a bough: more toward its tip; its lower edge is in shade
        const edge = 0.2 + 0.36 * r + 0.34 * (valueNoise(px / 3.4, k * 5, seed + 9) - 0.5), snow = u < edge && (k > 0 || u < 0.7);
        const needles = hash2(px >> 1, y >> 1, seed + 4) > 0.74 ? 1 : 0;
        pb.brush({ z, nx: clamp(side * (0.2 + 0.7 * r), -1, 1), ny: snow ? -0.7 : u > 0.7 ? 0.35 : -0.15 });
        pb.put(px, y, snow ? SNOW[u < 0.1 ? 5 : u > edge - 0.1 ? 3 : 4] : FIR[clamp((u > 0.72 ? 1 : 2) + (r > 0.75 ? 1 : 0) - (u < edge + 0.1 ? 1 : 0) + needles, 0, 4)]);
      }
    }
  }
  const tip = Math.round(x + lean * h);
  pb.brush({ z: z - 0.004, nx: 0, ny: -0.8 }).rect(tip - 1, base - h, 3, 3, SNOW[5]).rect(tip, base - h - 2, 1, 2, SNOW[5]);
}

/** A cottage seen from its long side. Its windows return as emitters. @param {any} pb */
function cottage(pb, /** @type {typeof HOUSE} */ at, /** @type {number[]} */ windows, /** @type {number} */ door) {
  const { x, y, w, h, roof } = at, z = ZF.house, top = y - h;
  pb.brush({ z, occ: 0, emis: 0, nx: 0, ny: 0.1, mat: null });
  // logs of 4 px: lit on top, a dark joint below, a knot here and there
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const row = j >> 2, knot = hash2((x + i) >> 2, row, 17) > 0.86;
    pb.put(x + i, top + j, WOOD[j < 3 ? 0 : j % 4 === 3 ? 1 : j % 4 === 0 && !knot ? 3 : knot && j % 4 === 1 ? 1 : 2]);
  }
  for (const [cx, nx] of [[x - 1, -0.6], [x + w - 2, 0.5]]) for (let j = 3; j < h; j++) if (j % 4 !== 3) pb.brush({ nx }).rect(cx, top + j, 3, 1, WOOD[nx < 0 ? 4 : 3]);
  if (door >= 0) {
    pb.brush({ z: z - 0.004, nx: 0 }).rect(x + door, y - 14, 8, 14, WOOD[0]).rect(x + door + 1, y - 13, 6, 13, WOOD[2]);
    pb.rect(x + door + 3, y - 13, 1, 13, WOOD[1]).rect(x + door + 5, y - 13, 1, 13, WOOD[1]).rect(x + door + 5, y - 7, 1, 2, IRON[4]);
    pb.brush({ ny: -0.8 }).rect(x + door - 1, y - 1, 10, 1, SNOW[4]);
  }
  for (const wx of windows) {
    const gx = x + wx, gy = top + 5;
    pb.brush({ z: z - 0.004, emis: 0, nx: 0, ny: 0 }).rect(gx - 1, gy - 1, 9, 9, WOOD[4]).rect(gx - 2, gy - 2, 11, 1, WOOD[1]);
    pb.brush({ z: z - 0.008, emis: lit(115) }).rect(gx, gy, 7, 7, PANE[0]).rect(gx + 1, gy + 4, 2, 3, PANE[1]).rect(gx + 4, gy + 4, 2, 3, PANE[1]);
    pb.brush({ z: z - 0.012, emis: 0 }).rect(gx + 3, gy, 1, 7, WOOD[1]).rect(gx, gy + 3, 7, 1, WOOD[1]);
    pb.brush({ ny: -0.8 }).rect(gx - 2, gy + 8, 11, 1, SNOW[5]);
  }
  // chimney of brick, then the roof: a slope under thick snow with a soft hem
  const cx = x + Math.round(w * 0.68);
  for (let j = 0; j < 12; j++) for (let i = 0; i < 8; i++)
    pb.brush({ z: z + 0.004, nx: i < 2 ? -0.5 : i > 5 ? 0.5 : 0, ny: 0 }).put(cx + i, top - roof - 6 + j, WOOD[j % 3 === 2 || (i + (j % 6 < 3 ? 0 : 2)) % 4 === 3 ? 1 : 2]);
  pb.brush({ z: z - 0.004, nx: 0, ny: -0.9 }).rect(cx - 1, top - roof - 7, 10, 2, SNOW[5]).rect(cx, top - roof - 8, 8, 1, SNOW[6]);
  for (let j = 0; j < roof; j++) {
    const inset = Math.round((roof - 1 - j) * 0.75), sag = j < 1 ? 2 : j < 2 ? 1 : 0;
    for (let i = -5 + inset + sag; i < w + 5 - inset - sag; i++) {
      const n = valueNoise((x + i) / 12, j / 4.5, 40 + x), m = valueNoise((x + i) / 6, j / 1.6, 41 + x);
      pb.brush({ z: z - 0.016, nx: i < w / 2 ? -0.15 : 0.15, ny: -0.55 }).put(x + i, top - roof + 1 + j, SNOW[j < 2 ? 5 : n > 0.66 ? 5 : n < 0.3 ? 3 : m > 0.8 ? 5 : m < 0.16 ? 3 : 4]);
    }
  }
  for (let i = -5; i < w + 5; i++) {
    const n = 2 + Math.floor(valueNoise((x + i) / 5, 2, 77) * 3.4), drip = hash2(x + i, 6) > 0.88 && i > -3 && i < w + 3;
    for (let j = 0; j < n; j++) pb.brush({ z: z - 0.016, ny: 0.4 }).put(x + i, top + 1 + j, SNOW[j === n - 1 ? 2 : 3]);
    if (drip) pb.brush({ ny: 0.2 }).rect(x + i, top + 1 + n, 1, 2, ICE[1]);
  }
  return { chimney: { x: cx + 4, y: top - roof - 9 }, windows: windows.map((wx) => ({ x: x + wx, y: top + 5 })) };
}

/** The ㄱ: a painted steel slab. @param {any} pb */
function lampPost(pb) {
  const inside = (/** @type {number} */ x, /** @type {number} */ y) => x >= L.x0 && x < L.x1 && y >= L.y0 && y < L.foot && (y < L.y0 + L.s || x >= L.x1 - L.s);
  /** px to the outside in one direction, up to 3 */
  const rim = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ dx, /** @type {number} */ dy) => { let n = 0; while (n < 3 && inside(x + dx * (n + 1), y + dy * (n + 1))) n++; return n; };
  const steel = pick({ receive: 0.3, gloss: 0.2 }, null), quiet = emisGIOcc(14);
  for (let y = L.y0; y < L.foot; y++) for (let x = L.x0; x < L.x1; x++) {
    if (!inside(x, y)) continue;
    // by day the sun rakes along the steel in five broad steps, from the bar's lit end down to the foot
    let k = 3, nx = pick(0, (Math.floor((x - L.x0 + y - L.y0) / 60) - 2) * 0.16), ny = 0;
    const l = rim(x, y, -1, 0), r = rim(x, y, 1, 0), u = rim(x, y, 0, -1), b = rim(x, y, 0, 1);
    if (l < 2) { k = l ? 4 : 5; nx = l ? -0.5 : -0.9; } else if (r < 3) { k = r ? 2 : 1; nx = [0.9, 0.6, 0.3][r]; }
    if (b < 3 && y < L.foot - 6) { k = b ? 2 : 1; ny = [0.9, 0.6, 0.3][b]; } else if (u < 2) { k = 5; ny = -0.8; }
    pb.brush({ z: ZF.post, occ: pick(quiet, 0), emis: lit(106), nx, ny, mat: steel }).put(x, y, COB[k]);
  }
  // the flange near the foot, with its bolts
  const lx = L.x1 - L.s;
  pb.brush({ z: ZF.post - 0.004, emis: lit(76), nx: 0, ny: 0 });
  pb.rect(lx + 2, 147, L.s - 4, 1, COB[2]).rect(lx + 2, 148, L.s - 4, 1, COB[4]);
  for (const bx of [6, 14, 22]) pb.rect(lx + bx, 153, 3, 3, COB[2]).rect(lx + bx, 153, 2, 1, COB[4]).rect(lx + bx, 154, 1, 1, COB[4]);
  // the head: a stem with a collar, an iron shade that flares, the lit glass
  const { x } = LAMP, y = L.y0 + L.s;
  pb.brush({ z: ZF.post, occ: 0, emis: 0, mat: null, ny: 0 }).rect(x - 3, y, 6, 6, IRON[2]).rect(x - 3, y, 2, 6, IRON[3]).rect(x - 5, y + 3, 10, 2, IRON[1]).rect(x - 5, y + 3, 5, 1, IRON[3]);
  for (let j = 0; j < 10; j++) {
    const w = 6 + Math.round(12 * (j / 9) ** 1.25);
    for (let i = -w; i < w; i++) { const c = (i + 0.5) / w; pb.brush({ nx: c, ny: -0.2 }).put(x + i, y + 5 + j, IRON[j > 8 ? (c < 0.3 ? 4 : 3) : c < -0.72 ? 2 : c < -0.35 ? 3 : c < 0.45 ? 2 : 1]); }
  }
  pb.brush({ z: ZF.post - 0.004, emis: 0, nx: 0, ny: -0.8 }).rect(x - 8, y + 5, 5, 1, SNOW[5]).rect(x - 9, y + 6, 4, 1, SNOW[4]).rect(x + 3, y + 5, 5, 1, SNOW[5]).rect(x + 5, y + 6, 5, 1, SNOW[4]).rect(x + 9, y + 7, 3, 1, SNOW[4]);
  pb.brush({ emis: lit(130), ny: 0 }).rect(x - 14, y + 15, 28, 2, GLASS[0]).rect(x - 12, y + 17, 24, 1, GLASS[0]).rect(x - 8, y + 18, 16, 1, GLASS[1]);
  // snow on the bar: a long cap, thick over the corner, one lip hanging past the left end
  for (let i = L.x0 - 3; i < L.x1 + 3; i++) {
    const u = (i - L.x0) / (L.x1 - L.x0), edge = Math.min(i - L.x0 + 3, L.x1 + 2 - i);
    const thick = Math.round(Math.sqrt(clamp((edge + 0.6) / 6)) * (5.1 + 3.6 * valueNoise(i / 19.5, 1, 5) + 2.1 * u));
    const hang = Math.round(1.5 + 3.6 * valueNoise(i / 9, 9, 5));
    for (let j = -thick; j < hang; j++) {
      if ((i < L.x0 || i >= L.x1) && j > 1) continue;
      pb.brush({ z: ZF.post - 0.008, emis: 0, nx: clamp((u - 0.5) * 0.6, -0.5, 0.5), ny: j < 0 ? -0.8 : 0.3 }).put(i, L.y0 + j, SNOW[j <= -thick + 1 ? 6 : j < -1 ? 5 : j < hang - 1 ? 4 : 3]);
    }
  }
  // icicles under the bar, away from the head: each tapers to a point, lit on its left
  for (const [ix, n] of [[408, 8], [413, 4], [436, 6], [454, 9], [459, 5]]) for (let j = 0; j < n; j++) {
    pb.brush({ z: ZF.post - 0.004, ny: 0.2, nx: -0.3 }).put(ix, L.y0 + L.s + j, ICE[j < 3 ? 1 : 2]);
    if (j < n * 0.65) pb.put(ix + 1, L.y0 + L.s + j, ICE[0]);
    if (j < 2) pb.put(ix - 1, L.y0 + L.s + j, ICE[1]);
  }
  // the drift the foot stands in
  for (let i = -21; i < L.s + 23; i++) {
    const q = clamp(1 - Math.abs(i - L.s / 2 - 1) / 37), n = Math.round(q * 12 + valueNoise(i / 6, 3, 8) * 3 * q);
    for (let j = 0; j < n + Math.min(4, n); j++) {
      const m = valueNoise(i / 9, j / 2.2, 83);
      pb.brush({ z: ZF.post - 0.012, nx: clamp((i - 15) / 33, -0.7, 0.7), ny: -0.6 }).put(lx + i, L.foot + 3 - n + j, SNOW[j < 2 ? 6 : m > 0.62 ? 5 : m < 0.25 ? 3 : 4]);
    }
  }
}

/** A ball of packed snow. @param {any} pb */
function ball(pb, /** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ rx, /** @type {number} */ ry, /** @type {number} */ z, /** @type {number} */ seed) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, r = u * u + v * v;
    if (r > 1) continue;
    const n = valueNoise(x / 6, y / 4, seed), m = valueNoise(x / 3, y / 1.8, seed + 20);
    pb.brush({ z, occ: 0, emis: 0, mat: null, nx: Math.round(u * 8) / 8, ny: Math.round(v * 8) / 8 }).put(x, y, SNOW[clamp((n > 0.74 ? 6 : n < 0.24 ? 4 : 5) - (u + v > 0.75 ? 1 : 0) - (m < 0.13 ? 1 : 0), 0, 6)]);
  }
}

/** The shade of each thing on the snow, on the side away from its light and nowhere else: the thing's own silhouette
 *  laid down. A px `h` above its foot shades the ground at foot + h * ray. In the morning the low sun stands behind on
 *  the left; at night the street lamp throws the shade of what stands near it, the sky a short one of the rest.
 *  @param {any} pb */
function castShade(pb) {
  const ground = [ZF.back, ZF.field, ZF.front, ZF.front - 0.004, ZF.post - 0.012].map((z) => z * 255);
  const fall = (/** @type {number[]} */ night, /** @type {number} */ ao, /** @type {number[]} */ [x0, y0, x1, y1], /** @type {number} */ zLo, /** @type {number} */ zHi, /** @type {(x: number) => number} */ foot) => {
    const ray = pick(night, [0.86, 0.18]);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const q = pb.zAt(x, y), h = foot(x) - y;
      if (h < 0 || q < zLo * 255 || q > zHi * 255) continue;
      const tx = Math.round(x + h * ray[0]), ty = Math.round(foot(x) + h * ray[1]);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const g = pb.zAt(tx + i, ty + j);
        if (ground.some((z) => Math.abs(g - z) < 0.7)) pb.setAo(tx + i, ty + j, pick(ao, 255), true);
      }
    }
  };
  const SKY = [0.42, 0.08];
  for (const [x, b, h] of TREES) fall(SKY, 150, [Math.round(x - h * 0.36), b - h - 3, Math.round(x + h * 0.36), b], 0.522, 0.5345, () => b);
  for (const o of [HOUSE, HOUSE2]) fall(SKY, 150, [o.x - 6, o.y - o.h - o.roof - 10, o.x + o.w + 6, o.y], 0.5325, 0.556, () => o.y);
  fall(SKY, 150, [516, 120, W - 1, 174], 0.486, 0.4965, (x) => fieldY(x) + 9);
  // at night the lamp hangs from the bar, so only the leg below it stands in its light
  fall([1.1, 0.07], 210, pick([L.x1 - L.s, L.foot - 70, L.x1 - 1, L.foot], [L.x0 - 3, L.y0 - 12, L.x1 + 2, L.foot]), 0.4505, 0.462, () => L.foot);
  fall([0.9, 0.1], 255, [MAN.x - 31, MAN.y - 62, MAN.x + 31, MAN.y], 0.4215, 0.442, () => MAN.y);
  fall([-0.7, 0.1], 230, [SLED.x, SLED.y, SLED.x + 48, SLED.y + 11], 0.4105, 0.4135, () => SLED.y + 11);
}

/** The snowman and his sled. @param {any} pb */
function snowman(pb) {
  const { x, y } = MAN, z = ZF.man;
  ball(pb, x, y - 13.5, 17.5, 15, z, 3);
  ball(pb, x - 0.5, y - 36, 12, 11.5, z - 0.004, 4);
  // twig arms: one up toward the light, one out; thick at the body, thin at the fingers
  pb.brush({ z: z - 0.008, nx: 0, ny: -0.3 });
  pb.line(x - 15, y - 19, x - 25, y - 31, WOOD[1]).line(x - 15, y - 20, x - 22, y - 28, WOOD[2]).line(x - 22, y - 28, x - 29, y - 28, WOOD[1]).line(x - 24, y - 30, x - 23, y - 37, WOOD[1]).line(x - 25, y - 31, x - 28, y - 34, WOOD[1]);
  pb.line(x + 15, y - 19, x + 27, y - 24, WOOD[1]).line(x + 15, y - 20, x + 22, y - 23, WOOD[2]).line(x + 21, y - 22, x + 27, y - 18, WOOD[1]).line(x + 24, y - 23, x + 26, y - 28, WOOD[1]);
  // the face looks up-left, at the lamp
  pb.brush({ z: z - 0.012, ny: 0 });
  for (const ex of [-8, 2]) pb.rect(x + ex, y - 41, 3, 3, COAL).put(x + ex, y - 41, IRON[3]);
  for (let i = 0; i < 12; i++) { const n = i < 3 ? 1 : i < 7 ? 2 : 4; pb.rect(x - 14 + i, y - 36 + (i < 3 ? 1 : 0), 1, n, CARROT); if (n > 1) pb.put(x - 14 + i, y - 37 + n, CARROT_LOW); }
  for (const [mx, my] of [[-8, -32], [-5, -30], [-1, -30], [2, -32]]) pb.rect(x + mx, y + my, 2, 2, COAL);
  for (const by of [-17, -9]) pb.rect(x - 3, y + by, 3, 3, COAL).put(x - 3, y + by, IRON[3]);
  // a tin pail for a hat, tipped back, snow on it
  for (let j = 0; j < 12; j++) {
    const w = 6.5 + (j / 11) * 1.8 + (j > 9 ? 0.8 : 0), cx = x + 1.5 + Math.round((11 - j) / 6);
    for (let i = Math.round(-w); i <= Math.round(w); i++) { const c = i / w; pb.brush({ z: z - 0.012, nx: c, ny: -0.1 }).put(Math.round(cx) + i, y - 57 + j, IRON[j === 10 || j === 3 ? (c < 0.4 ? 4 : 3) : c < -0.75 ? 2 : c < -0.3 ? 3 : c < 0.5 ? 2 : 1]); }
  }
  pb.brush({ z: z - 0.016, ny: -0.9, nx: 0 }).rect(x - 3, y - 58, 13, 1, SNOW[5]).rect(x - 2, y - 59, 11, 1, SNOW[6]).rect(x + 1, y - 60, 6, 1, SNOW[6]);
  // the scarf's ring, ribbed; its loose end is drawn per frame
  for (let i = -12; i <= 12; i++) {
    const sag = Math.round(2.4 * (1 - (i / 12) ** 2)), rib = (i + 40) % 4 === 0 ? 1 : 2;
    pb.brush({ z: z - 0.016, nx: i / 15, ny: 0.1 }).rect(x + i, y - 28 + sag, 1, 6, RED[rib]).rect(x + i, y - 23 + sag, 1, 1, RED[1]).rect(x + i, y - 28 + sag, 1, 1, RED[rib + (i < 4 ? 1 : 0)]);
  }
  pb.rect(x + 6, y - 27, 8, 7, RED[2]).rect(x + 7, y - 28, 6, 1, RED[3]).rect(x + 6, y - 21, 8, 1, RED[0]).rect(x + 9, y - 25, 1, 4, RED[1]);

  // the sled, left lying at the rim of the light: a slatted deck on runners that curl up in front
  const s = SLED, sz = ZF.front - 0.008, TAN = 0xc08a5a;
  pb.brush({ z: sz, nx: 0, ny: -0.1 });
  for (const px of [5, 17, 29]) pb.rect(s.x + px, s.y + 7, 2, 4, WOOD[1]).line(s.x + px + 2, s.y + 7, s.x + px + 4, s.y + 7, WOOD[1]).line(s.x + px - 1, s.y + 8, s.x + px - 1, s.y + 8, WOOD[1]);
  pb.brush({ ny: -0.8 }).rect(s.x, s.y + 4, 36, 1, WOOD[4]);
  pb.brush({ ny: -0.1 }).rect(s.x, s.y + 5, 36, 1, WOOD[3]).rect(s.x, s.y + 6, 36, 1, WOOD[2]);
  for (const px of [8, 17, 26]) pb.rect(s.x + px, s.y + 4, 1, 3, WOOD[1]);
  pb.rect(s.x, s.y + 10, 33, 1, TAN).rect(s.x + 1, s.y + 11, 31, 1, WOOD[2]);
  pb.line(s.x + 32, s.y + 10, s.x + 41, s.y + 1, TAN).line(s.x + 33, s.y + 10, s.x + 42, s.y + 1, WOOD[3]).rect(s.x + 41, s.y, 4, 1, TAN).rect(s.x + 44, s.y + 1, 2, 2, TAN).rect(s.x + 45, s.y + 3, 1, 8, WOOD[2]);
  for (let i = 2; i < 24; i++) {
    const n = Math.round(3.4 * Math.sqrt(Math.sin(((i - 1.5) / 22) * Math.PI)) * (0.75 + 0.4 * valueNoise(i / 5, 1, 88)));
    for (let j = 1; j <= n; j++) pb.brush({ ny: -0.8 }).put(s.x + i, s.y + 4 - j, SNOW[j === n ? 6 : 4]);
  }
}

/** A string of small bulbs on the fir by the second house: [x, y], baked glowing, one in three rests at a time. */
const BULBS = [[532, 86], [538, 93], [528, 101], [543, 108], [532, 116], [522, 120], [546, 125], [535, 132], [523, 137], [550, 138]];

/** @type {any} */ let HOME = null;
/** @type {any} */ let HOME2 = null;

const STAGES = [
  { name: 'sky', paint(/** @type {any} */ ctx) {
    const S = ctx.layers.sky;
    S.brush({ z: 1 });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const bank = valueNoise(x / 105, y / 16.5, 21) * 0.68 + valueNoise(x / 33, y / 9, 22) * 0.26 + valueNoise(x / 11, y / 4, 23) * 0.06;
      const v = (y / 142) * 4 + (bank - 0.5) * 5 - 0.5;
      S.put(x, y, SKYT[clamp(Math.floor(v), 0, 6)]);
    }
  } },
  { name: 'far', paint(/** @type {any} */ ctx) {
    const R = ctx.layers.bg2, F = ctx.layers.bg1;
    const hill = (/** @type {number} */ x, /** @type {number} */ at, /** @type {number} */ w, /** @type {number} */ h) => h * Math.exp(-(((x - at) / w) ** 2));
    const ridge = (/** @type {number} */ x) => 132 - hill(x, 642, 108, 75) - hill(x, 780, 90, 40) - hill(x, 138, 99, 66) - hill(x, 267, 60, 24) - 4.5 * valueNoise(x / 22, 2, 31) - 1.6 * valueNoise(x / 6, 3, 32);
    for (let x = 0; x < W; x++) for (let y = Math.round(ridge(x)); y < 150; y++) {
      // gullies run down the slope and part a lit face from a shaded one
      const gully = valueNoise((x + (y - 90) * 0.7) / 25.5, y / 60, 34) + 0.22 * valueNoise(x / 7.5, y / 6, 35) + 0.1 * valueNoise((x + y * 0.7) / 3.5, y / 5, 36) - 0.66;
      const bare = valueNoise(x / 10.5 + y / 7.5, y / 9, 33) + 0.16 * valueNoise(x / 4, y / 2.5, 37) > 0.76, sunny = gully < 0;
      R.brush({ z: P2.z, nx: sunny ? -0.75 : 0.8, ny: sunny ? -0.7 : 0.2 }).put(x, y, bare ? FIR[0] : SNOW[sunny ? pick(3, 2) : 0]);
    }
    // the wood: a ragged row of far firs, two flat tones and a little snow
    // (lower inside the ㄱ, so the space under its bar stays open)
    for (let i = 0; i < 74; i++) {
      const x = Math.round(i * 11.55 + hash2(i, 3) * 9), open = x > 300 && x < 488;
      const h = 18 + Math.round((hash2(i, 5) ** 1.4 * 45 + 18 * valueNoise(i / 6, 1, 3)) * (open ? 0.45 : 1)), base = 144, tier = 6 + Math.floor(hash2(i, 8) * 3);
      for (let j = 0; j < h; j++) {
        const u = (j % tier) / tier, w = Math.max(0.5, (u * 0.35 + j / h) * h * 0.24);
        for (const side of [-1, 1]) for (let d = side < 0 ? 1 : 0; d <= w - hash2(i, Math.floor(j / tier), side + 5) * 2 * u; d++) {
          const snow = j > 2 && u < 0.85 * valueNoise((x + side * d) / 2.3, Math.floor(j / tier) * 3, i) - 0.22 + 0.2 * d / w;  // patches that taper downward
          F.brush({ z: P1.z, nx: side * 0.8, ny: side < 0 ? -0.6 : 0.2 }).put(x + side * d, base - h + j, snow ? SNOW[1] : FIR[side < 0 ? 1 : 0]);
        }
      }
    }
  } },
  { name: 'field', paint(/** @type {any} */ ctx) {
    const P = ctx.layers.surface;
    drift(P, backY, ZF.back, 3, 51);
    HOME = cottage(P, HOUSE, [7, 40], 23);
    HOME2 = cottage(P, HOUSE2, [6, 26], -1);
    TREES.forEach(([x, b, h], i) => fir(P, x, b, h, ZF.tree - (b / 1.5 - 95) * 0.0005, i + 1));
    for (const [x, y] of BULBS) P.brush({ z: ZF.tree - 0.012, emis: 0, nx: 0, ny: 0 }).rect(x + 1, y - 1, 1, 1, IRON[2]).brush({ emis: lit(120) }).rect(x, y, 3, 2, BULB);
    drift(P, fieldY, ZF.field, 3, 61);
    // the fence along the field: posts that lean a little, two rails, snow on both
    for (let k = 0; k < 12; k++) {
      const x = 516 + Math.round(k * 28.5), next = 516 + Math.round((k + 1) * 28.5), old = 344 + k * 19;
      const y = fieldY(x) + 9, h = 17 + (hash2(old, 4) > 0.6 ? 1 : 0), lean = hash2(old, 8) > 0.7 ? 1 : 0;
      for (const r of [5, 11]) for (let i = 4; x + i < next && x + i < W; i++) {
        const ry = Math.round(y - h + r + (fieldY(next) - fieldY(x)) * (i / 28.5)), grain = valueNoise((x + i) / 5, r, 14) < 0.3;
        P.brush({ z: ZF.field - 0.004, nx: 0, ny: -0.2, emis: 0 }).rect(x + i, ry, 1, 1, WOOD[3]);
        P.brush({ ny: 0.1 }).rect(x + i, ry + 1, 1, 1, WOOD[grain ? 1 : 2]).rect(x + i, ry + 2, 1, 1, WOOD[1]);
        const n = valueNoise((x + i) / 7.5, r, 12);
        if (n > 0.3) P.brush({ ny: -0.9 }).rect(x + i, ry - (n > 0.55 ? 2 : 1), 1, n > 0.55 ? 2 : 1, SNOW[5]);
      }
      P.brush({ z: ZF.field - 0.008, nx: -0.5, ny: 0, emis: 0 }).rect(x, y - h, 1, h, WOOD[4]);
      P.brush({ nx: 0 }).rect(x + 1, y - h, 1, h, WOOD[3]).brush({ nx: 0.4 }).rect(x + 2, y - h, 2, h, WOOD[1]);
      for (const r of [6, 12]) P.put(x + 2, y - h + r, IRON[4]);
      P.brush({ z: ZF.field - 0.012, nx: 0, ny: -0.9 }).rect(x - 1 + lean, y - h - 2, 6, 2, SNOW[5]).rect(x + lean, y - h - 3, 4, 1, SNOW[6]);
    }
    // the way home: two feet, from the snowman to the cottage door, smaller as they go
    for (let i = 0; i < 15; i++) {
      const u = i / 14, x = Math.round(370 + (247 - 370) * u - 12 * Math.sin(u * 3)), y = Math.round(181 + (147 - 181) * u ** 0.75) + (i % 2 ? 1 : -1) * (u < 0.55 ? 2 : 0);
      const w = u < 0.3 ? 5 : u < 0.6 ? 4 : 3;
      P.brush({ z: ZF.field - 0.004, nx: 0, ny: 0.7, emis: 0, ztest: true }).rect(x, y, w, 1, SNOW[1]);
      if (u < 0.6) P.rect(x, y + 1, w - 2, 1, SNOW[1]).brush({ ny: -0.8 }).rect(x, y + 2, w, 1, SNOW[6]);
    }
    // the road: packed snow, a ploughed lip, two ruts
    drift(P, roadY, ZF.front, 3, 71);
    for (let x = 0; x < W; x++) {
      const y = roadY(x), lip = 2 + Math.round(valueNoise(x / 12, 4, 72) * 2.4 + valueNoise(x / 4, 4, 75) * 0.8);
      P.brush({ z: ZF.front - 0.004, nx: 0, ny: -0.9, emis: 0 }).rect(x, y - lip, 1, lip, SNOW[5]).rect(x, y - lip, 1, 1, SNOW[6]);
      P.brush({ ny: 0 }).put(x, y, SNOW[valueNoise(x / 13, 6, 74) > 0.45 ? 1 : 2]);
      // two ruts that wander and fill with snow where the noise is low
      for (const [r, w] of [[194, 3], [203, 4]]) {
        const ry = Math.round(r + 2.1 * Math.sin(x / 85.5 + r / 1.5) + 1.05 * Math.sin(x / 31.5)), fill = valueNoise(x / 24, Math.round(r / 1.5), 73);
        const n = Math.round(w * clamp((fill - 0.12) * 4));
        if (n > 0) P.brush({ ny: -0.1 }).rect(x, ry, 1, n, SNOW[2]).brush({ ny: 0.1 }).put(x, ry, SNOW[fill > 0.55 ? 1 : 2]);
        if (n > 1) P.brush({ ny: -0.8 }).put(x, ry + n, SNOW[4]);
      }
    }
    lampPost(P);
    snowman(P);
    castShade(P);
  } },
  { name: 'near', paint(/** @type {any} */ ctx) {
    // two dark banks in the bottom corners with dry grass: unlit ink, it only frames
    const N = ctx.layers.fore;
    const top = (/** @type {number} */ x) => H - 47 * clamp(1 - x / 322) ** 0.8 - 50 * clamp((x - 537) / 303) ** 0.8 - (x > 318 && x < 541 ? 0 : 3 * valueNoise(x / 13.5, 1, 81));
    N.brush({ mat: { unlit: true } });
    for (let x = 0; x < W; x++) {
      const y = Math.round(top(x));
      for (let j = y; j < H; j++) N.put(x, j, BANK[j < y + 1 ? 0 : j < y + 4 + 5 * valueNoise(x / 16, 5, 82) ? 1 : 2]);
    }
    // each tuft: a tall blade and a short one that leans the other way
    for (const at of [40, 44, 47, 52, 88, 92, 95, 131, 134, 148, 404, 431, 435, 440, 474, 487, 491, 497, 520]) {
      const gx = Math.round(at * 1.5), tall = 11 + Math.floor(hash2(at, 1) * 12), dir = hash2(at, 2) > 0.5 ? 1 : -1;
      for (const [bx, h, way] of [[gx, tall, dir], [gx + 2 * dir, Math.round(tall * 0.55), -dir]]) {
        const y = Math.round(top(bx));
        for (let j = 0; j < h; j++) N.rect(bx + Math.round(way * (j / h) ** 2 * 6), y - j, 1, 1, GRASS[j > h - 5 ? 0 : 1]);
      }
    }
  } },
];

// ---- the light --------------------------------------------------------------------------------------------------
const WARM = [1, 0.66, 0.31], COLD = [0.42, 0.6, 1];
const near = [0.026, 0.04, 0.084];
// morning: a warm key raking from the left over a blue fill, near white together; `ao` is the shade (castShade)
const SUN = [1, 0.78, 0.49], SHY = [0.35, 0.45, 0.66], FAR_SHY = [0.38, 0.46, 0.62];
const ENV = withUrlEnv(stack.apply(DAY ? {
  palette: 'day', loop: T,
  ambient: { near: SHY, far: FAR_SHY, form: 0.25 },
  sun: { dir: [0.8, 0.6], color: SUN, intensity: 1, wrap: 0.7, face: 0.5, shadowStrength: 0 },
  occlusion: { fill: 0.1, key: 1 }, gi: { sky: [0, 0, 0], emissiveGain: 0, lightGain: 0 }, bloom: { enabled: false },
  grade: { dither: 0, shoulder: 1 }, litClamp: 1,  // no roll-off: the page's own white must come out exact
} : {
  palette: 'lamp', loop: T,
  ambient: { near, far: [0.03, 0.045, 0.09], form: 0.5 },
  sun: { dir: [0.35, 0.94], color: COLD, intensity: 0.17, wrap: 1, face: 0.35, shadowStrength: 0 },  // the depth shadow draws a rim round things
  occlusion: { fill: 0.3, key: 0.8 },
  gi: { sky: [0.012, 0.018, 0.036], emissiveGain: 0.3, lightGain: 0.1 },
  bloom: { enabled: false },  // on the dark sky any bloom snaps to a rim round the ㄱ and round the lamp
  lights: { dither: 0.02, wobble: 0.35, breath: 0, cutoff: 2 },
  grade: { dither: 0 }, litClamp: 0.92,
}));

const CONE = veilTones([NIGHT, SKYT[1], SKYT[2], SKYT[3], SHADE[4], SHADE[6], SHADE[8], FIR[1]], GLOW, [0.014, 0.03, 0.05, 0.076, 0.112], 'add');
const HALO = veilTones([NIGHT, SKYT[1]], GLOW, [0.006, 0.01, 0.02, 0.04, 0.09, 0.14, 0.18, 0.24], 'add');  // the glow round the glass
const slice = (/** @type {number[]} */ r, /** @type {number} */ a, /** @type {number} */ b) => r.slice(a, b + 1);
const lampFull = WARM.map((c) => c * 1.9), dusk = near.map((c, i) => c + COLD[i] * 0.17), o = { fill: near, litClamp: 0.92, from: 0, to: 1 };
const luma = (/** @type {number} */ c) => 0.2126 * (c >> 16) + 0.7152 * (c >> 8 & 255) + 0.0722 * (c & 255);
if (DAY) {
  const d = { fill: SHY.map((c) => c * 0.9), from: 0, to: 1, litClamp: 1 }, key = SUN.map((c) => c * 1.1);
  const wood = [[FIR[0], FIR[1]], [SNOW[1]]].map((r) => litRamp(r, key, { ...d, fill: FAR_SHY, fog: stack.planes[0].color, fogAmount: stack.planes[0].haze, steps: 5 }));
  const ridge = [[FIR[0]], [SNOW[0]], [SNOW[2]]].map((r) => litRamp(r, key, { ...d, fill: FAR_SHY, fog: stack.planes[1].color, fogAmount: stack.planes[1].haze, steps: 3 }));
  const near2 = [...[1, 2, 3, 4, 5, 6].map((k) => litRamp([SNOW[k]], key, { ...d, steps: k > 4 ? 9 : 5 })), ...[1, 2, 3].map((k) => litRamp([FIR[k]], key, { ...d, steps: 3 }))];
  // what the morning mist makes of the big surfaces as it closes in
  const misty = [SKYT[5], ...ridge.flat(), ...BANK, ...GRASS, ...near2.slice(6).map((r) => r[1]), WOOD[1]];
  registerPalette('day', buildPalette({ ramps: [[MIST], SKYT, SMOKE, BANK, GRASS, SLIP, GLASS, [...PANE, BULB, COAL, 0xffffff], ...wood, ...ridge, ...near2,
    ...[1, 2, 3, 4, 5].map((k) => litRamp([COB[k]], key, { ...d, steps: k === 3 ? 9 : 3 })),
    ...[...ICE, ...WOOD, ...IRON.slice(1), RED[0], RED[1], RED[2], CARROT].map((c) => litRamp([c], key, { ...d, steps: 3 })),
    ...SKYT.slice(0, 3).map((c) => [0.12, 0.25, 0.4, 0.55, 0.75].map((a) => mixAir(c, MIST, a))),  // the sky fades in the finest steps
    ...wood.flat().map((c) => [0.15, 0.35, 0.6].map((a) => mixAir(c, MIST, a))),
    ...misty.map((c) => [0.3, 0.6].map((a) => mixAir(c, MIST, a)))] }));
}
// the night is the darkest colour there is: whatever the ramps make below it is left out, so it snaps to the night
else registerPalette('lamp', [NIGHT, ...[...buildPalette({ ramps: [
  [NIGHT], SKYT, SHADE, COB, SMOKE, CONE, [0x23366f, 0x2c4596, 0x4f74ff],
  ...mixRamps([slice(SNOW, 1, 6)], [lampFull], { ...o, steps: 9 }),
  litRamp(slice(SNOW, 2, 4), WARM.map((c) => c * 0.55), { ...o, fill: dusk, steps: 10 }),
  litRamp(slice(SNOW, 3, 5), WARM.map((c) => c * 0.25), { ...o, fill: dusk, steps: 7 }),
  HALO, [0x6484ff, 0x7492ff], [0x0e1828, 0x122032, 0x182a3c, 0x20364a],  // the ㄱ near its lamp; the far wood
  ...[1, 3, 5].map((k) => litRamp([SNOW[k]], COLD.map((c) => c * 0.26), { ...o, steps: 7 })),  // snow under the night sky alone
  litRamp(slice(SNOW, 1, 3), WARM.map((c) => c * 0.22), { ...o, fill: dusk, steps: 6 }),  // the shaded snow at the rim of the pool
  ...mixRamps([slice(WOOD, 0, 4), slice(IRON, 1, 4)], [lampFull], { ...o, steps: 5 }),
  litRamp(slice(WOOD, 2, 4), COLD.map((c) => c * 0.26), { ...o, steps: 4 }),  // timber far from any lamp
  ...mixRamps([[RED[0]], [RED[1]], [RED[2]]], [lampFull], { ...o, steps: 7 }), litRamp([CARROT], lampFull, { ...o, steps: 3 }).slice(1),
  ...mixRamps([slice(FIR, 1, 3)], [WARM.map((c) => c * 0.5)], { ...o, steps: 4 }),
  [GLOW, 0xffe2a8, 0xfff0d0, 0xf2f5fa, FLAKE.far, FLAKE.near, FLAKE.lit, FLAKE.bright, 0xb87a3c, 0x6e4a34, 0x3a3038],
] })].filter((c) => luma(c) > luma(NIGHT) && [16, 8, 0].some((s) => Math.abs((c >> s & 255) - (NIGHT >> s & 255)) > 5))]);  // nor a near twin: the snap would take it for the night

// ---- what moves -------------------------------------------------------------------------------------------------
/** Snow: a flake falls whole px per frame and is back at its start when it is out of sight.
 *  far: 1 px a frame, gone where the field begins (against pale snow a dim flake is a dark speck); near: 2 px a frame, in front of everything. */
const FAR = Array.from({ length: 290 }, (_, i) => ({ x: hash2(i, 1, 9) * (W + 60), y: Math.floor(hash2(i, 2, 9) * 240), land: 134 + hash2(i, 3, 9) * 6, p: hash2(i, 4, 9), n: 1 + Math.floor(hash2(i, 5, 9) * 2) }));
const CONES = Array.from({ length: 150 }, (_, i) => ({ x: LAMP.x - SPREAD + hash2(i, 1, 19) * SPREAD * 2, y: Math.floor(hash2(i, 2, 19) * 240), land: 162 + hash2(i, 3, 19) * 18, p: hash2(i, 4, 19), n: 1 + Math.floor(hash2(i, 5, 19) * 2) }));
const NEAR = Array.from({ length: 170 }, (_, i) => ({ x: hash2(i, 1, 29) * (W + 90), y: Math.floor(hash2(i, 2, 29) * 480), p: hash2(i, 4, 29), n: 1 + Math.floor(hash2(i, 5, 29) * 2), big: hash2(i, 6, 29) > 0.6 }));
/** 0 outside the light, 1 on its axis */
const inCone = (/** @type {number} */ x, /** @type {number} */ y) => {
  if (y < LAMP.y || y > GROUND + 12) return 0;
  return clamp(1 - Math.abs(x - LAMP.x) / (15 + (SPREAD - 15) * ((y - LAMP.y) / (GROUND - LAMP.y))));
};

/** @param {any} r @param {number} t */
function drawSnow(r, t) {
  const f = Math.round(t * 30) % 240;
  const nearAt = (/** @type {any} */ s) => { const y = (s.y + f * 2) % 480; return [Math.round(s.x - y * 0.2 + 4 * wave(t, T, s.n, s.p)), y]; };
  if (DAY) {  // the last flakes of the night's snow: one or two in the air
    r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: 0.3 });
    for (const s of NEAR.slice(0, 4)) { const [x, y] = nearAt(s); r.fx.rect(x, y, 2, 2, 0xffffff, 1); }
    return;
  }
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: ZF.cone });
  for (const set of [FAR, CONES]) for (const s of set) {
    const y = (s.y + f) % 240, x = Math.round(s.x - y * 0.12 + 3 * wave(t, T, s.n, s.p));
    if (y >= s.land) continue;
    const c = inCone(x, y), n = s.p > 0.45 ? 2 : 1;
    if (set === CONES && c < 0.06) continue;
    r.fx.rect(x, y, n, n, c > 0.4 ? FLAKE.bright : c > 0.06 ? FLAKE.lit : FLAKE.far, 1);
  }
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: 0.3 });
  for (const s of NEAR) {
    const [x, y] = nearAt(s);
    if (y >= H) continue;
    const c = inCone(x, y);
    const onSteel = x >= L.x0 && x < L.x1 && y >= L.y0 && y < L.foot && (y < L.y0 + L.s || x >= L.x1 - L.s);
    const color = onSteel ? COB[5] : c > 0.3 ? FLAKE.bright : c > 0.05 ? FLAKE.lit : y > 138 ? SHADE[13] : FLAKE.near;
    if (s.big) { r.fx.rect(x, y + 1, 3, 1, color, 1); r.fx.rect(x + 1, y, 1, 1, color, 1); r.fx.rect(x + 1, y + 2, 1, 1, color, 1); }
    else r.fx.rect(x, y, 2, 2, color, 1);
  }
}

/** Smoke: a connected column of puffs, thin at the pot, leaning as it climbs. */
function drawSmoke(/** @type {any} */ r, /** @type {number} */ t, /** @type {{ x: number, y: number }} */ at, /** @type {number} */ size, /** @type {number} */ phase) {
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: ZF.house });
  const N = 14, held = Math.floor(Math.round(t * 30) / 2) / 15;
  for (let pass = 0; pass < 2; pass++) for (let i = N - 1; i >= 0; i--) {
    const u = cycle(held, T, 1, i / N + phase), rad = (2 + 5.4 * u) * size * (u > 0.72 ? (1 - u) / 0.28 : 1);
    if (rad < 0.8) continue;
    const x = Math.round(at.x + 22 * u * u * size + 2.2 * Math.sin(u * 9 + i * 0.7)), y = Math.round(at.y - 48 * u * size);
    if (pass === 0) r.fx.circle(x, y, Math.round(rad), SMOKE[u < 0.3 ? 2 : u < 0.6 ? 1 : 0], 1);
    else if (rad > 2) r.fx.circle(x - 1, y - 1, Math.round(rad * 0.55), SMOKE[u < 0.3 ? 3 : u < 0.6 ? 2 : 1], 1);
  }
}

const CLOTH = makeStyle({ z: ZF.man - 0.024, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
/** The scarf's loose end: rows of 6 px that swing more the lower they hang, then a fringe. */
function drawScarf(/** @type {any} */ r, /** @type {number} */ t) {
  const held = Math.floor(Math.round(t * 30) / 4) / 7.5;
  r.batch.style(CLOTH);
  for (let j = 0; j < 18; j++) {
    const k = j / 17, dx = Math.round(k * (4.8 + 3.6 * wave(held, T, 4, -k * 0.35) + 1.35 * wave(held, T, 2, 0.2))), x = MAN.x + 7 + dx, y = MAN.y - 20 + j;
    if (j > 15) { for (const i of [0, 2, 4]) r.batch.rect(x + i, y, 1, 1, RED[1]); continue; }
    r.batch.rect(x, y, 6, 1, RED[j % 7 > 4 ? 1 : 2]);
    r.batch.rect(x + 5, y, 1, 1, RED[1]);
  }
}

/** The air under the lamp: five flat levels, brightest near the glass. */
function drawCone(/** @type {any} */ r, /** @type {number} */ k) {
  r.fx.style({ blend: 'add', lit: false, gain: 1, z: ZF.cone });
  for (const [reach, open, a] of [[1, 1, 0.014], [1, 0.78, 0.016], [1, 0.56, 0.016], [0.52, 0.5, 0.024], [0.28, 0.56, 0.036]]) {
    const y1 = LAMP.y + (GROUND - LAMP.y) * reach, w1 = 15 + (SPREAD - 15) * reach * open, pts = [LAMP.x - 14, LAMP.y - 1, LAMP.x + 14, LAMP.y - 1];
    for (let i = 0; i <= 16; i++) { const a2 = (i / 16) * Math.PI; pts.push(LAMP.x + Math.cos(a2) * w1, y1 + Math.sin(a2) * w1 * 0.16); }
    r.fx.poly(pts, GLOW, a * k);
  }
}

/** Once a loop a little snow slides off the bar and falls past the leg. */
function drawSlip(/** @type {any} */ r, /** @type {number} */ t) {
  const u = t - 4.6;
  if (u < 0 || u > 1.5) return;
  const y = L.y0 + L.s + Math.round(90 * u * u) - 1, x = 427;
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: ZF.post });
  if (y < 175) {
    r.fx.rect(x, y + 1, 5, 2, SLIP[2], 1); r.fx.rect(x + 1, y, 3, 1, SLIP[2], 1); r.fx.rect(x + 1, y - 5, 2, 3, SLIP[0], 1); r.fx.rect(x + 4, y - 9, 1, 2, SLIP[0], 1);
  } else if (u < 1.36) {
    const d = Math.round((u - 1.14) * 36);
    for (const s of [-1, 1]) { r.fx.rect(x + 2 + s * (d + 2), 174 - Math.min(3, d), 2, 2, SLIP[2], 1); r.fx.rect(x + 2 + s * d, 176, 2, 1, SLIP[1], 1); }
  }
}

/** The edge's steps, worked out once: [left edge or right edge, y, width, height, alpha]; equal rows are one rect. */
const DUSK = [];
for (let k = 0, N = 15; k < N; k++) for (const side of [0, 1]) {
  /** @type {any} */ let run = null;
  for (let y = 0; y < H; y += 2) {
    const w = Math.round(9 + 180 * (1 - k / N) ** 1.25 + 13 * (valueNoise(k * 3 + side * 50, y / 19.5, 91) - 0.5));
    if (run && run[2] === w) run[3] += 2;
    else DUSK.push(run = [side ? W - w : 0, y, w, 2, 1 / (N - k + 0.35)]);
  }
}
/** The night, or the morning mist, closing in from the sides and the top, in steps. The outermost px are the page's own colour. */
function drawEdge(/** @type {any} */ r) {
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: 0 });
  for (const [x, y, w, h, a] of DUSK) r.fx.rect(x, y, w, h, EDGE, a);
  for (let y = 0; y < 8; y++) r.fx.rect(0, y, W, 1, EDGE, 1 - y / 8);
  r.fx.rect(0, 0, 2, H, EDGE, 1); r.fx.rect(W - 2, 0, 2, H, EDGE, 1); r.fx.rect(0, 0, W, 1, EDGE, 1);
}

/** The lights of one moment. @param {number} t */
function lightsAt(t) {
  if (DAY) return [];
  const k = 1 + 0.01 * wave(t, T, 5) + 0.006 * wave(t, T, 13);
  // the pool itself holds still: on pale snow even 2 % makes the palette steps crawl
  const win = (/** @type {number} */ n, /** @type {number} */ p) => 1 + 0.04 * wave(t, T, n, p);
  return [
    { name: 'lamp', x: LAMP.x, y: LAMP.y + 3, color: WARM, intensity: 0.8 * k, radius: 81, kind: 'point', important: true, emis: 130 },
    { name: 'pool', x: LAMP.x, y: GROUND + 3, color: WARM, intensity: 0.7, radius: 66, kind: 'point', soft: true, aspect: 0.34, gi: 0.1, important: true },
    { name: 'home', x: HOUSE.x + 27, y: HOUSE.y + 5, color: WARM, intensity: 0.3 * win(2, 0), radius: 45, kind: 'point', soft: true, aspect: 0.4, gi: 0.1 },
    { name: 'home2', x: HOUSE2.x + 19, y: HOUSE2.y + 5, color: WARM, intensity: 0.26 * win(3, 0.4), radius: 36, kind: 'point', soft: true, aspect: 0.4, gi: 0.1 },
  ];
}

/** Firelight behind the panes: one window at a time a step dimmer. */
function drawPanes(/** @type {any} */ r, /** @type {number} */ t) {
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: ZF.house - 0.01 });
  [...HOME.windows, ...HOME2.windows].forEach((w, i) => {
    if (wave(t, T, 1 + (i % 3), i * 0.27 + 0.5) > 0.35) { r.fx.rect(w.x, w.y, 3, 3, 0xb87a3c, 1); r.fx.rect(w.x + 4, w.y + 4, 3, 3, 0xb87a3c, 1); }
  });
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: ZF.tree - 0.014 });
  BULBS.forEach(([x, y], i) => { if (cycle(t, T, 2, i / 3) < 1 / 3) r.fx.rect(x, y, 3, 2, 0x6e4a34, 1); });
}

const scene = (/** @type {any} */ app) => ({
  camera: { x: 0, y: 0 },
  enter() {
    // no finishing pass: it turns the last px of every silhouette away from the light, which draws a dark rim round
    // each thing. Every px here has its own normal already.
    const baked = bakeScene({ layers: stack.layers.map((l) => ({ ...l, finish: false })), stages: STAGES, view: [W, H], size: [W, H], seed: 7 });
    app.renderer.setEnvironment(ENV);
    app.renderer.preloadPalette(pick('lamp', 'day'));
    app.setLayers(baked);
  },
  time() {},
  render(/** @type {any} */ r) {
    const t = ((r.time % T) + T) % T, lights = lightsAt(t);
    for (const l of lights) r.addLight(l);
    drawSmoke(r, t, HOME.chimney, 1, 0);
    drawSmoke(r, t, HOME2.chimney, 0.75, 0.37);
    if (!DAY) {
      drawPanes(r, t);
      drawCone(r, 1 + 3 * (lights[0].intensity / 0.8 - 1));  // the tremble shows in the air, not on the snow
    }
    drawScarf(r, t);
    drawSlip(r, t);
    drawSnow(r, t);
    drawEdge(r);
  },
  inspect: () => ({ loop: T }),
  boxes: () => [{ name: 'snowman', x: MAN.x - 29, y: MAN.y - 60, w: 57, h: 60 }],
});

const app = await createApp({ canvas: /** @type {HTMLCanvasElement} */ (document.getElementById('view')), width: W, height: H,
  seed: 7, rendererOptions: { depth: stack.depth }, scenes: { main: scene }, initial: 'main' });
const px = /** @type {any} */ (globalThis).__px;
if (px) px.lights = () => lightsAt(0);
app.start();
