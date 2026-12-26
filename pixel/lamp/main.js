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
const CARROT = 0xe8894a, COAL = 0x1a2030;
const SKYT = rampFrom(pick([NIGHT, 0x141d36, 0x1e2b4e], [0xc4daf1, 0xe8f0f8, 0xfeeedc, 0xffe4c6, 0xffdcb6]), 7);
const SHADE = rampFrom([NIGHT, 0x1a2644, 0x2c3c64, 0x465a88, 0x6c80ac], 14);  // snow with no lamp on it, down to the night
const SMOKE = rampFrom(pick([0x1a2442, 0x2c3a5c, 0x43547a], [0xd2dcea, 0xb4c1d6, 0x9dadc8]), 4);
const FLAKE = { far: 0x3a4a70, near: 0x5c6e98, lit: 0xffe2b0, bright: 0xfff4dc };
/** what glows at night and is only a thing by day: window glass, bulbs, the glass of the lamp and its rim */
const PANE = pick(GLOW, 0x50658a), BULB = pick(GLOW, 0x7e5a4a), GLASS = pick([0xffe2a8, GLOW], [0xd9e1ec, 0xa9b6cc]);
const lit = (/** @type {number} */ emis) => pick(emis, 0);
const BANK = pick([SHADE[7], SHADE[5], SHADE[3]], [0xfff9f1, 0xcfdaec, 0xbccae2]), GRASS = pick([SHADE[6], SHADE[3]], [0xc0a47c, 0x8d785e]);
const ICE = pick([SNOW[3], SNOW[5], SNOW[6]], [0x7f9ccb, 0x96b1da, 0xaec6e8]);  // by day darker than the sky behind it
const SLIP = pick([SHADE[11], SHADE[12], SHADE[13]], [0xdfe6f0, 0xeef1f6, 0xffffff]);

// ---- the stage --------------------------------------------------------------------------------------------------
const L = { x0: 232, x1: 332, y0: 18, s: 20, foot: 114 };  // the ㄱ: bar to the left, leg down on the right
const LAMP = { x: 244, y: 51 }, GROUND = 116, SPREAD = 54;  // the head hangs under the bar's left end
const MAN = { x: 267, y: 119 };
/** firs: x, foot, height */
const TREES = [[30, 97, 30], [62, 101, 52], [92, 95, 23], [128, 99, 45], [139, 96, 21], [199, 95, 25], [356, 99, 50], [375, 95, 20], [430, 97, 38], [447, 101, 57], [479, 95, 24], [507, 98, 41], [533, 96, 28]];
const HOUSE = { x: 146, y: 95 }, HOUSE2 = { x: 390, y: 93 };

const stack = layerStack({ planes: 2, near: 1, sky: true, haze: pick({ color: 0x18223c, to: 0.4 }, { color: 0xdde7f3, near: 0xcfdcec, from: 0.5, to: 0.62 }), quiet: true });
const [P1, P2] = stack.planes;
const ZF = { back: 0.56, house: 0.55, tree: 0.53, field: 0.5, cone: 0.485, post: 0.46, man: 0.44, front: 0.42 };

const backY = (/** @type {number} */ x) => Math.round(91 + 2.4 * Math.sin(x / 43 + 1) + 1.6 * Math.sin(x / 17));
const fieldY = (/** @type {number} */ x) => Math.round(103 + 2.6 * Math.sin(x / 61 + 2.4) + 1.4 * Math.sin(x / 23 + 1));
const roadY = (/** @type {number} */ x) => Math.round(125 + 1.2 * Math.sin(x / 38) + 0.8 * Math.sin(x / 13 + 2));
const clamp = (/** @type {number} */ v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** One drift of snow: from its crest line to the frame's foot. The relief is a height field; its slope is the normal.
 *  @param {any} pb @param {(x: number) => number} top @param {number} z @param {number} body @param {number} seed */
function drift(pb, top, z, body, seed) {
  const h = (/** @type {number} */ x, /** @type {number} */ y) => valueNoise(x / 26, y / 6, seed) * 5 + valueNoise(x / 9, y / 3, seed + 1) * 1.4;
  for (let x = 0; x < W; x++) for (let y = top(x); y < H; y++) {
    const d = y - top(x), gx = h(x + 1, y) - h(x - 1, y), gy = h(x, y + 1) - h(x, y - 1);
    const lip = d < 2 ? 1 : 0, tone = valueNoise(x / 19, y / 3.2, seed + 7);
    pb.brush({ z, occ: 0, emis: 0, mat: null, nx: clamp(-gx * 0.5, -0.8, 0.8), ny: clamp(-0.35 - lip * 0.3 - gy * 0.35, -0.95, 0.5) });
    pb.put(x, y, SNOW[clamp(body + lip + (tone > 0.68 ? 1 : tone < 0.3 ? -1 : 0), 0, 6)]);
  }
}

/** A fir: boughs in tiers, each with its own snow. @param {any} pb */
function fir(pb, /** @type {number} */ x, /** @type {number} */ base, /** @type {number} */ h, /** @type {number} */ z, /** @type {number} */ seed, dim = 0) {
  const tiers = Math.max(3, Math.round(h / 8)), half = h * (0.29 + hash2(seed, 1) * 0.06), lean = (hash2(seed, 2) - 0.5) * 0.06;
  pb.brush({ z: z + 0.004, occ: 0, emis: 0, nx: 0, ny: 0, mat: null });
  pb.rect(x - 1, base - 3, 3, 4, WOOD[1]);
  for (let i = 0; i < h - 2; i++) {
    const y = base - h + i, f = (i / (h - 2)) * tiers, k = Math.min(tiers - 1, Math.floor(f)), u = f - k;
    const cx = x + lean * (h - i);
    for (const side of [-1, 1]) {
      const long = 0.86 + hash2(seed + k * 7, side + 3) * 0.3;
      const w = half * ((k + 0.25 + 0.75 * u) / tiers) * long * (0.9 + 0.1 * u);
      for (let d = side < 0 ? 1 : 0; d <= w; d++) {
        const px = Math.round(cx + side * d), r = d / Math.max(1, w);
        // the drooping hem: tufts of 3 px hang below, the gaps between them are open
        if (u > 0.82 && hash2(Math.floor(px / 3), k, seed) > 0.62 && r > 0.3) continue;
        // snow lies on the upper face of a bough: more toward its tip
        const snow = u < 0.2 + 0.36 * r + 0.3 * (hash2(Math.floor(px / 4), k, seed + 9) - 0.5) && (k > 0 || u < 0.7);
        pb.brush({ z, nx: clamp(side * (0.2 + 0.7 * r), -1, 1), ny: snow ? -0.7 : u > 0.7 ? 0.35 : -0.15 });
        pb.put(px, y, snow ? SNOW[clamp(4 - dim + (u < 0.12 ? 1 : 0), 0, 6)] : FIR[clamp((u > 0.72 ? 1 : 2) + (r > 0.75 ? 1 : 0) - dim, 0, 4)]);
      }
    }
  }
  pb.brush({ z: z - 0.004, nx: 0, ny: -0.8 }).rect(Math.round(x + lean * h) - 1, base - h - 1, 2, 3, SNOW[5]);
}

/** A cottage seen from its long side. Its windows return as emitters. @param {any} pb */
function cottage(pb, /** @type {{ x: number, y: number }} */ at, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ roof, /** @type {number[]} */ windows, /** @type {number} */ door) {
  const { x, y } = at, z = ZF.house, top = y - h;
  pb.brush({ z, occ: 0, emis: 0, nx: 0, ny: 0.1, mat: null });
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) pb.put(x + i, top + j, WOOD[j % 3 === 2 ? 1 : j < 2 ? 0 : 2]);
  pb.brush({ nx: -0.6 }).rect(x, top, 1, h, WOOD[3]);
  if (door >= 0) pb.brush({ z: z - 0.004, nx: 0 }).rect(x + door, y - 9, 5, 9, WOOD[0]).rect(x + door + 1, y - 8, 3, 7, WOOD[1]);
  for (const wx of windows) {
    pb.brush({ z: z - 0.004, emis: 0, nx: 0, ny: 0 }).rect(x + wx - 1, top + 3, 7, 7, WOOD[4]);
    pb.brush({ z: z - 0.008, emis: lit(115) }).rect(x + wx, top + 4, 5, 5, PANE);
    pb.brush({ z: z - 0.012, emis: 0 }).rect(x + wx + 2, top + 4, 1, 5, WOOD[1]).rect(x + wx, top + 6, 5, 1, WOOD[1]);
    pb.brush({ ny: -0.8 }).rect(x + wx - 1, top + 9, 7, 1, SNOW[5]);
  }
  // chimney, then the roof: a slope under thick snow with a soft hem
  const cx = x + Math.round(w * 0.68);
  pb.brush({ z: z + 0.004, nx: 0, ny: 0 }).rect(cx, top - roof - 4, 5, 8, WOOD[2]).rect(cx, top - roof - 1, 5, 1, WOOD[1]);
  pb.brush({ z: z - 0.004, ny: -0.9 }).rect(cx - 1, top - roof - 5, 7, 2, SNOW[5]);
  for (let j = 0; j < roof; j++) {
    const inset = Math.round(((roof - 1 - j) / roof) * roof * 0.75), sag = j < 1 ? 1 : 0;
    for (let i = -3 + inset + sag; i < w + 3 - inset - sag; i++) {
      const n = valueNoise((x + i) / 8, j / 3, 40 + x);
      pb.brush({ z: z - 0.016, nx: i < w / 2 ? -0.15 : 0.15, ny: -0.55 }).put(x + i, top - roof + 1 + j, SNOW[j < 1 ? 5 : n > 0.66 ? 5 : n < 0.3 ? 3 : 4]);
    }
  }
  for (let i = -3; i < w + 3; i++) {
    const n = 1 + Math.floor(valueNoise((x + i) / 4, 2, 77) * 2.6);
    pb.brush({ z: z - 0.016, ny: 0.4 }).rect(x + i, top + 1, 1, n, SNOW[2]);
  }
  return { chimney: { x: cx + 2, y: top - roof - 6 }, windows: windows.map((wx) => ({ x: x + wx, y: top + 4 })) };
}

/** The ㄱ: a painted steel slab. @param {any} pb */
function lampPost(pb) {
  const inside = (/** @type {number} */ x, /** @type {number} */ y) => x >= L.x0 && x < L.x1 && y >= L.y0 && y < L.foot && (y < L.y0 + L.s || x >= L.x1 - L.s);
  const steel = pick({ receive: 0.3, gloss: 0.2 }, null), quiet = emisGIOcc(14);
  for (let y = L.y0; y < L.foot; y++) for (let x = L.x0; x < L.x1; x++) {
    if (!inside(x, y)) continue;
    // by day the sun rakes along the steel in five broad steps, from the bar's lit end down to the foot
    let k = 3, nx = pick(0, (Math.floor((x - L.x0 + y - L.y0) / 40) - 2) * 0.16), ny = 0;
    if (!inside(x - 1, y)) { k = 4; nx = -0.8; } else if (!inside(x + 1, y)) { k = 1; nx = 0.8; } else if (!inside(x + 2, y)) { k = 2; nx = 0.6; }
    if (!inside(x, y + 1)) { k = 1; ny = 0.8; } else if (!inside(x, y + 2)) { k = 2; ny = 0.6; } else if (!inside(x, y - 1)) { k = 5; ny = -0.8; }
    pb.brush({ z: ZF.post, occ: pick(quiet, 0), emis: lit(106), nx, ny, mat: steel }).put(x, y, COB[k]);
  }
  // the flange near the foot, with its bolts
  const lx = L.x1 - L.s;
  pb.brush({ z: ZF.post - 0.004, emis: lit(76), nx: 0, ny: 0 });
  pb.rect(lx + 1, 98, L.s - 2, 1, COB[2]).rect(lx + 1, 99, L.s - 2, 1, COB[4]);
  for (const bx of [4, 14]) pb.rect(lx + bx, 102, 2, 2, COB[2]).rect(lx + bx, 102, 1, 1, COB[4]);
  // the head: a stem, an iron shade, the lit glass
  const { x } = LAMP, y = L.y0 + L.s;
  pb.brush({ z: ZF.post, occ: 0, emis: 0, mat: null, ny: 0 }).rect(x - 2, y, 4, 4, IRON[2]).rect(x - 2, y, 1, 4, IRON[3]);
  for (let j = 0; j < 7; j++) {
    const w = 4 + Math.round(j * 1.3);
    for (let i = -w; i < w; i++) pb.brush({ nx: i / w, ny: -0.2 }).put(x + i, y + 3 + j, IRON[j === 6 ? 4 : i < -w * 0.4 ? 3 : i > w * 0.5 ? 1 : 2]);
  }
  pb.brush({ z: ZF.post - 0.004, emis: 0, nx: 0, ny: -0.8 }).rect(x - 5, y + 3, 3, 1, SNOW[4]).rect(x + 2, y + 3, 4, 1, SNOW[4]).rect(x + 5, y + 4, 2, 1, SNOW[4]);
  pb.brush({ emis: lit(130), ny: 0 }).rect(x - 9, y + 10, 18, 2, GLASS[0]).rect(x - 6, y + 12, 12, 1, GLASS[1]);
  // snow on the bar: a long cap, thick over the corner, one lip hanging past the left end
  for (let i = L.x0 - 2; i < L.x1 + 2; i++) {
    const u = (i - L.x0) / (L.x1 - L.x0), edge = Math.min(i - L.x0 + 2, L.x1 + 1 - i);
    const thick = Math.round(clamp(edge / 3) * (3.4 + 2.4 * valueNoise(i / 13, 1, 5) + 1.4 * u));
    const hang = Math.round(1 + 2.4 * valueNoise(i / 6, 9, 5));
    for (let j = -thick; j < hang; j++) {
      const out = i < L.x0 || i >= L.x1;
      if (out && j > 1) continue;
      pb.brush({ z: ZF.post - 0.008, emis: 0, nx: clamp((u - 0.5) * 0.6, -0.5, 0.5), ny: j < 0 ? -0.8 : 0.3 }).put(i, L.y0 + j, SNOW[j <= -thick + 1 ? 6 : j < 0 ? 5 : 3]);
    }
  }
  // icicles under the bar, away from the head
  for (const [ix, n] of [[272, 5], [276, 3], [291, 4], [303, 6], [306, 3]]) for (let j = 0; j < n; j++)
    pb.brush({ z: ZF.post - 0.004, ny: 0.2, nx: -0.3 }).put(ix, L.y0 + L.s + j, ICE[j < 2 ? 1 : 2]), j < n - 2 && pb.put(ix + 1, L.y0 + L.s + j, ICE[0]);
  // the drift the foot stands in
  for (let i = -13; i < L.s + 15; i++) {
    const q = clamp(1 - Math.abs(i - L.s / 2 - 1) / 24), n = Math.round(q * 8 + valueNoise(i / 4, 3, 8) * 2 * q);
    for (let j = 0; j < n + Math.min(3, n); j++) pb.brush({ z: ZF.post - 0.012, nx: clamp((i - 10) / 22, -0.7, 0.7), ny: -0.6 }).put(lx + i, L.foot + 2 - n + j, SNOW[j < 1 ? 6 : 4]);
  }
}

/** A ball of packed snow. @param {any} pb */
function ball(pb, /** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ rx, /** @type {number} */ ry, /** @type {number} */ z, /** @type {number} */ seed) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, r = u * u + v * v;
    if (r > 1) continue;
    const n = valueNoise(x / 4, y / 3, seed);
    pb.brush({ z, occ: 0, emis: 0, mat: null, nx: Math.round(u * 5) / 5, ny: Math.round(v * 5) / 5 }).put(x, y, SNOW[(n > 0.74 ? 6 : n < 0.24 ? 4 : 5) - (u + v > 0.75 ? 1 : 0)]);
  }
}

/** The shade a thing throws on the snow behind it, away from the lamp: an ellipse of occlusion in two steps.
 *  @param {any} pb @param {number} z only px farther than this take it */
function shadeOn(pb, /** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ rx, /** @type {number} */ ry, /** @type {number} */ ao, /** @type {number} */ z) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (d <= 1 && pb.zAt(x, y) > z * 255 + 1) pb.setAo(x, y, d < 0.5 ? ao : Math.round(ao * 0.6), true);
  }
}

/** The morning sun stands low, behind on the left: every thing's own silhouette lies on the snow, to the right and
 *  a little toward us. A px `h` above its foot shades the ground at foot + h * RAY. @param {any} pb */
function sunShade(pb) {
  const RAY = [0.86, 0.18];
  const ground = [ZF.back, ZF.field, ZF.front, ZF.front - 0.004, ZF.post - 0.012].map((z) => z * 255);
  const fall = (/** @type {number[]} */ [x0, y0, x1, y1], /** @type {number} */ zLo, /** @type {number} */ zHi, /** @type {(x: number) => number} */ foot) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const q = pb.zAt(x, y), h = foot(x) - y;
      if (h < 0 || q < zLo * 255 || q > zHi * 255) continue;
      const tx = Math.round(x + h * RAY[0]), ty = Math.round(foot(x) + h * RAY[1]);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const g = pb.zAt(tx + i, ty + j);
        if (ground.some((z) => Math.abs(g - z) < 0.7)) pb.setAo(tx + i, ty + j, 255);
      }
    }
  };
  for (const [x, b, h] of TREES) fall([Math.round(x - h * 0.36), b - h - 2, Math.round(x + h * 0.36), b], 0.522, 0.5345, () => b);
  fall([HOUSE.x - 4, HOUSE.y - 32, HOUSE.x + 40, HOUSE.y], 0.5325, 0.556, () => HOUSE.y);
  fall([HOUSE2.x - 4, HOUSE2.y - 28, HOUSE2.x + 30, HOUSE2.y], 0.5325, 0.556, () => HOUSE2.y);
  fall([344, 80, W - 1, 116], 0.486, 0.4965, (x) => fieldY(x) + 6);
  fall([L.x0 - 2, L.y0 - 8, L.x1 + 1, L.foot], 0.4505, 0.462, () => L.foot);
  fall([MAN.x - 20, MAN.y - 41, MAN.x + 20, MAN.y], 0.4215, 0.442, () => MAN.y);
  fall([197, 114, 228, 121], 0.4105, 0.4135, () => 121);
}

/** The snowman and his sled. @param {any} pb */
function snowman(pb) {
  const { x, y } = MAN, z = ZF.man;
  ball(pb, x, y - 9, 11.5, 10, z, 3);
  ball(pb, x - 0.5, y - 24, 8, 7.5, z - 0.004, 4);
  // twig arms: one up toward the light, one out
  pb.brush({ z: z - 0.008, nx: 0, ny: -0.3 });
  pb.line(x - 10, y - 13, x - 17, y - 21, WOOD[1]).line(x - 15, y - 18, x - 19, y - 18, WOOD[1]).line(x - 16, y - 20, x - 15, y - 24, WOOD[1]);
  pb.line(x + 10, y - 13, x + 18, y - 16, WOOD[1]).line(x + 15, y - 15, x + 18, y - 12, WOOD[1]);
  // the face looks up-left, at the lamp
  pb.brush({ z: z - 0.012, ny: 0 }).rect(x - 5, y - 27, 2, 2, COAL).rect(x + 1, y - 27, 2, 2, COAL);
  pb.rect(x - 7, y - 24, 6, 2, CARROT).rect(x - 9, y - 24, 2, 1, CARROT);
  pb.rect(x - 5, y - 21, 2, 1, COAL).rect(x - 3, y - 20, 3, 1, COAL).rect(x, y - 21, 2, 1, COAL);
  pb.rect(x - 2, y - 11, 2, 2, COAL).rect(x - 2, y - 6, 2, 2, COAL);
  // a tin pail for a hat, tipped back, snow on it
  for (let j = 0; j < 8; j++) for (let i = -5 + (j < 3 ? 1 : 0); i < 6 - (j < 3 ? 1 : 0); i++)
    pb.brush({ z: z - 0.012, nx: i / 6, ny: -0.1 }).put(x + 1 + i + (j < 4 ? 1 : 0), y - 38 + j, IRON[j === 7 || j === 2 ? 4 : i < -2 ? 3 : i > 3 ? 1 : 2]);
  pb.brush({ z: z - 0.016, ny: -0.9, nx: 0 }).rect(x - 1, y - 39, 7, 1, SNOW[6]).rect(x, y - 40, 5, 1, SNOW[6]);
  // the scarf's ring; its loose end is drawn per frame
  for (let i = -8; i <= 8; i++) {
    const sag = Math.round(1.6 * (1 - (i / 8) ** 2));
    pb.brush({ z: z - 0.016, nx: i / 10, ny: 0.1 }).rect(x + i, y - 19 + sag, 1, 4, RED[(i + 40) % 5 === 0 ? 1 : 2]);
  }
  pb.rect(x + 4, y - 18, 5, 5, RED[2]).rect(x + 4, y - 14, 5, 1, RED[0]);

  // the sled, left lying at the rim of the light: a slatted deck on runners that curl up in front
  const tone = { S: SNOW[6], s: SNOW[4], D: WOOD[4], d: WOOD[2], P: WOOD[1], R: 0xc08a5a, r: WOOD[1] };
  ['.....SSSSSSS..............RRR..',
    '..sSSSSSSSSSSSs..........RR.RR.',
    'DDDDDDDDDDDDDDDDDDDDDDDDRR...R.',
    'dddddPdddddddPdddddddPdRR....r.',
    '...PP......PP......PP.RR.....r.',
    '...P.......P.......P.RR......r.',
    '...PP......PP......PRR........r',
    'RRRRRRRRRRRRRRRRRRRRR.........r',
  ].forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== '.') pb.brush({ z: ZF.front - 0.008, nx: 0, ny: /[SsD]/.test(c) ? -0.8 : -0.1 }).put(197 + i, 114 + j, /** @type {any} */ (tone)[c]);
  }));
}

/** A string of small bulbs on the fir by the second house: [x, y], baked glowing, one in three rests at a time. */
const BULBS = [[355, 57], [359, 62], [352, 67], [362, 72], [355, 77], [348, 80], [364, 83], [357, 88], [349, 91], [367, 92]];

/** @type {any} */ let HOME = null;
/** @type {any} */ let HOME2 = null;

const STAGES = [
  { name: 'sky', paint(/** @type {any} */ ctx) {
    const S = ctx.layers.sky;
    S.brush({ z: 1 });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const bank = valueNoise(x / 70, y / 11, 21) * 0.7 + valueNoise(x / 22, y / 6, 22) * 0.3;
      const v = (y / 95) * 4 + (bank - 0.5) * 5 - 0.5;
      S.put(x, y, SKYT[clamp(Math.floor(v), 0, 6)]);
    }
  } },
  { name: 'far', paint(/** @type {any} */ ctx) {
    const R = ctx.layers.bg2, F = ctx.layers.bg1;
    const ridge = (/** @type {number} */ x) => 88 - 50 * Math.exp(-(((x - 428) / 72) ** 2)) - 27 * Math.exp(-(((x - 520) / 60) ** 2)) - 44 * Math.exp(-(((x - 92) / 66) ** 2)) - 16 * Math.exp(-(((x - 178) / 40) ** 2)) - 3 * valueNoise(x / 15, 2, 31);
    for (let x = 0; x < W; x++) for (let y = Math.round(ridge(x)); y < 100; y++) {
      // gullies run down the slope and part a lit face from a shaded one
      const gully = valueNoise((x + (y - 60) * 0.7) / 17, y / 40, 34) + 0.25 * valueNoise(x / 5, y / 4, 35) - 0.62;
      const bare = valueNoise(x / 7 + y / 5, y / 6, 33) > 0.68, sunny = gully < 0;
      R.brush({ z: P2.z, nx: sunny ? -0.75 : 0.8, ny: sunny ? -0.7 : 0.2 }).put(x, y, bare ? FIR[0] : SNOW[sunny ? pick(3, 2) : 0]);
    }
    // the wood: a ragged row of far firs, two flat tones and a little snow
    // (lower inside the ㄱ, so the space under its bar stays open)
    for (let i = 0; i < 74; i++) {
      const x = Math.round(i * 7.7 + hash2(i, 3) * 6), open = x > 200 && x < 325;
      const h = 12 + Math.round((hash2(i, 5) ** 1.4 * 30 + 12 * valueNoise(i / 6, 1, 3)) * (open ? 0.45 : 1)), base = 96;
      for (let j = 0; j < h; j++) {
        const w = Math.max(0.5, ((j % 5) / 5 * 0.35 + j / h) * h * 0.24);
        for (let d = -Math.round(w); d <= w; d++) {
          F.brush({ z: P1.z, nx: d < 0 ? -0.8 : 0.8, ny: d < 0 ? -0.6 : 0.2 }).put(x + d, base - h + j, j % 5 < 2 && hash2(x + d >> 1, j, 6) > 0.45 ? SNOW[1] : FIR[d < 0 ? 1 : 0]);
        }
      }
    }
  } },
  { name: 'field', paint(/** @type {any} */ ctx) {
    const P = ctx.layers.surface;
    drift(P, backY, ZF.back, 3, 51);
    HOME = cottage(P, HOUSE, 36, 13, 10, [4, 26], 15);
    HOME2 = cottage(P, HOUSE2, 26, 11, 8, [4, 16], -1);
    TREES.forEach(([x, b, h], i) => fir(P, x, b, h, ZF.tree - (b - 95) * 0.0005, i + 1));
    for (const [x, y] of BULBS) P.brush({ z: ZF.tree - 0.012, emis: lit(120), nx: 0, ny: 0 }).rect(x, y, 2, 1, BULB);
    drift(P, fieldY, ZF.field, 3, 61);
    // the fence along the field: posts that lean a little, two rails, snow on both
    for (let x = 344; x < 556; x += 19) {
      const y = fieldY(x) + 6, h = 11 + (hash2(x, 4) > 0.6 ? 1 : 0), lean = hash2(x, 8) > 0.7 ? 1 : 0;
      P.brush({ z: ZF.field - 0.008, nx: -0.4, ny: 0, emis: 0 }).rect(x, y - h, 1, h, WOOD[3]);
      P.brush({ nx: 0.4 }).rect(x + 1, y - h, 2, h, WOOD[1]);
      P.brush({ z: ZF.field - 0.012, nx: 0, ny: -0.9 }).rect(x - 1 + lean, y - h - 2, 4, 2, SNOW[5]);
      for (const r of [3, 7]) for (let i = 3; i < 19 && x + i < W; i++) {
        const ry = Math.round(y - h + r + (fieldY(x + 19) - fieldY(x)) * (i / 19));
        P.brush({ z: ZF.field - 0.004, ny: 0.1 }).rect(x + i, ry, 1, 2, WOOD[2]);
        P.brush({ ny: -0.9 }).put(x + i, ry - 1, SNOW[valueNoise((x + i) / 5, r, 12) > 0.3 ? 5 : 2]);
      }
    }
    // the way home: two feet, from the snowman to the cottage door, smaller as they go
    for (let i = 0; i < 15; i++) {
      const u = i / 14, x = Math.round(247 + (165 - 247) * u - 8 * Math.sin(u * 3)), y = Math.round(121 + (98 - 121) * u ** 0.75) + (i % 2 ? 1 : -1) * (u < 0.55 ? 1 : 0);
      const w = u < 0.5 ? 3 : 2;
      P.brush({ z: ZF.field - 0.004, nx: 0, ny: 0.7, emis: 0, ztest: true }).rect(x, y, w, 1, SNOW[1]);
      if (u < 0.6) P.brush({ ny: -0.8 }).rect(x, y + 1, w, 1, SNOW[6]);
    }
    // the road: packed snow, a ploughed lip, two ruts
    drift(P, roadY, ZF.front, 3, 71);
    for (let x = 0; x < W; x++) {
      const y = roadY(x), lip = 1 + Math.round(valueNoise(x / 8, 4, 72) * 2);
      P.brush({ z: ZF.front - 0.004, nx: 0, ny: -0.9, emis: 0 }).rect(x, y - lip, 1, lip, SNOW[5]);
      P.brush({ ny: 0 }).put(x, y, SNOW[valueNoise(x / 9, 6, 74) > 0.45 ? 1 : 2]);
      // two ruts that wander and fill with snow where the noise is low
      for (const [r, w] of [[129, 2], [135, 3]]) {
        const ry = Math.round(r + 1.4 * Math.sin(x / 57 + r) + 0.7 * Math.sin(x / 21)), fill = valueNoise(x / 16, r, 73);
        const n = Math.round(w * clamp((fill - 0.12) * 4));
        if (n > 0) P.brush({ ny: -0.1 }).rect(x, ry, 1, n, SNOW[2]).brush({ ny: 0.1 }).put(x, ry, SNOW[fill > 0.55 ? 1 : 2]);
      }
    }
    lampPost(P);
    snowman(P);
    if (DAY) return sunShade(P);
    shadeOn(P, MAN.x + 15, MAN.y + 1, 21, 3.4, 150, ZF.man);
    shadeOn(P, MAN.x, MAN.y, 13, 3, 190, ZF.man);
    shadeOn(P, 208, 123, 15, 2, 150, ZF.man);
    shadeOn(P, L.x1 + 16, L.foot + 4, 30, 3, 110, ZF.post);
    for (const [x, b, h] of TREES) shadeOn(P, x, b + 2, h * 0.27, 2.4, 130, ZF.tree);
  } },
  { name: 'near', paint(/** @type {any} */ ctx) {
    // two dark banks in the bottom corners with dry grass: unlit ink, it only frames
    const N = ctx.layers.fore;
    const top = (/** @type {number} */ x) => (x > 212 && x < 361 ? H : 140) - 30 * clamp(1 - x / 215) ** 0.8 - 32 * clamp((x - 358) / 202) ** 0.8 - 2 * valueNoise(x / 9, 1, 81);
    N.brush({ mat: { unlit: true } });
    for (let x = 0; x < W; x++) {
      const y = Math.round(top(x));
      for (let j = y; j < H; j++) N.put(x, j, BANK[j < y + 1 ? 0 : j < y + 3 + 3 * valueNoise(x / 11, 5, 82) ? 1 : 2]);
    }
    for (const gx of [40, 44, 47, 52, 88, 92, 95, 131, 134, 148, 404, 431, 435, 440, 474, 487, 491, 497, 520]) {
      const h = 7 + Math.floor(hash2(gx, 1) * 8), dir = hash2(gx, 2) > 0.5 ? 1 : -1, y = Math.round(top(gx));
      for (let j = 0; j < h; j++) N.put(gx + Math.round(dir * (j / h) ** 2 * 4), y - j, GRASS[j > h - 3 ? 0 : 1]);
    }
  } },
];

// ---- the light --------------------------------------------------------------------------------------------------
const WARM = [1, 0.66, 0.31], COLD = [0.42, 0.6, 1];
const near = [0.026, 0.04, 0.084];
// morning: a warm key raking from the left over a blue fill, near white together; `ao` is the sun's shadow (sunShade)
const SUN = [1.1, 0.86, 0.53], SHY = [0.35, 0.45, 0.66], FAR_SHY = [0.38, 0.46, 0.62];
const ENV = withUrlEnv(stack.apply(DAY ? {
  palette: 'day', loop: T,
  ambient: { near: SHY, far: FAR_SHY, form: 0.25 },
  sun: { dir: [0.8, 0.6], color: SUN, intensity: 1, wrap: 0.7, face: 0.5, shadowStrength: 0 },
  occlusion: { fill: 0.1, key: 1 }, gi: { sky: [0, 0, 0], emissiveGain: 0, lightGain: 0 }, bloom: { enabled: false },
  grade: { dither: 0, shoulder: 1 }, litClamp: 1,  // no roll-off: the page's own white must come out exact
} : {
  palette: 'lamp', loop: T,
  ambient: { near, far: [0.03, 0.045, 0.09], form: 0.5 },
  sun: { dir: [0.35, 0.94], color: COLD, intensity: 0.17, wrap: 1, face: 0.35 },
  gi: { sky: [0.012, 0.018, 0.036], emissiveGain: 0.3, lightGain: 0.1 },
  bloom: { halo: 0, radius: 5, emissive: 0.16, intensity: 1, glow: { gain: 0.15, radius: 7 } },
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
  registerPalette('day', buildPalette({ ramps: [[MIST], SKYT, SMOKE, BANK, GRASS, SLIP, GLASS, [PANE, BULB, COAL, 0xffffff], ...wood, ...ridge, ...near2,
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
  ...mixRamps([slice(WOOD, 0, 4), slice(IRON, 1, 4)], [lampFull], { ...o, steps: 5 }),
  ...mixRamps([[RED[0]], [RED[1]], [RED[2]]], [lampFull], { ...o, steps: 7 }), litRamp([CARROT], lampFull, { ...o, steps: 3 }).slice(1),
  ...mixRamps([slice(FIR, 1, 3)], [WARM.map((c) => c * 0.5)], { ...o, steps: 4 }),
  [GLOW, 0xffe2a8, 0xfff0d0, 0xf2f5fa, FLAKE.far, FLAKE.near, FLAKE.lit, FLAKE.bright, 0xb87a3c, 0x6e4a34, 0x3a3038],
] })].filter((c) => luma(c) > luma(NIGHT) && [16, 8, 0].some((s) => Math.abs((c >> s & 255) - (NIGHT >> s & 255)) > 5))]);  // nor a near twin: the snap would take it for the night

// ---- what moves -------------------------------------------------------------------------------------------------
/** Snow: a flake falls a whole number of px per held frame and is back at its start when it is out of sight.
 *  far: 15 px/s, stops on the field; near: 30 px/s, in front of everything. */
const FAR = Array.from({ length: 190 }, (_, i) => ({ x: hash2(i, 1, 9) * (W + 40), y: Math.floor(hash2(i, 2, 9) * 120), land: 94 + hash2(i, 3, 9) * 24, p: hash2(i, 4, 9), n: 1 + Math.floor(hash2(i, 5, 9) * 2) }));
const CONES = Array.from({ length: 96 }, (_, i) => ({ x: LAMP.x - SPREAD + hash2(i, 1, 19) * SPREAD * 2, y: Math.floor(hash2(i, 2, 19) * 120), land: 108 + hash2(i, 3, 19) * 12, p: hash2(i, 4, 19), n: 1 + Math.floor(hash2(i, 5, 19) * 2) }));
const NEAR = Array.from({ length: 120 }, (_, i) => ({ x: hash2(i, 1, 29) * (W + 60), y: Math.floor(hash2(i, 2, 29) * 240), p: hash2(i, 4, 29), n: 1 + Math.floor(hash2(i, 5, 29) * 2), big: hash2(i, 6, 29) > 0.45 }));
/** 0 outside the light, 1 on its axis */
const inCone = (/** @type {number} */ x, /** @type {number} */ y) => {
  if (y < LAMP.y || y > GROUND + 8) return 0;
  return clamp(1 - Math.abs(x - LAMP.x) / (10 + (SPREAD - 10) * ((y - LAMP.y) / (GROUND - LAMP.y))));
};

/** @param {any} r @param {number} t */
function drawSnow(r, t) {
  const f30 = Math.round(t * 30) % 240, f15 = Math.floor(f30 / 2);
  if (DAY) {  // the last flakes of the night's snow: one or two in the air
    r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: 0.3 });
    for (const s of NEAR.slice(0, 3)) r.fx.rect(Math.round(s.x - ((s.y + f30) % 240) * 0.2 + 3 * wave(t, T, s.n, s.p)), (s.y + f30) % 240, 1, 1, 0xffffff, 1);
    return;
  }
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: ZF.cone });
  for (const set of [FAR, CONES]) for (const s of set) {
    const y = (s.y + f15) % 120, x = Math.round(s.x - y * 0.12 + 2 * wave(t, T, s.n, s.p));
    if (y >= s.land) continue;
    const c = inCone(x, y);
    if (set === CONES && c < 0.06) continue;
    if (c > 0.06) r.fx.rect(x, y, 1, c > 0.55 && s.p > 0.5 ? 2 : 1, c > 0.4 ? FLAKE.bright : FLAKE.lit, 1);
    else r.fx.rect(x, y, 1, 1, FLAKE.far, 1);
  }
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: 0.3 });
  for (const s of NEAR) {
    const y = (s.y + f30) % 240, x = Math.round(s.x - y * 0.2 + 3 * wave(t, T, s.n, s.p));
    if (y >= H) continue;
    const c = inCone(x, y);
    const onSteel = x >= L.x0 && x < L.x1 && y >= L.y0 && y < L.foot && (y < L.y0 + L.s || x >= L.x1 - L.s);
    r.fx.rect(x, y, s.big ? 2 : 1, s.big ? 2 : 1, onSteel ? COB[5] : c > 0.3 ? FLAKE.bright : c > 0.05 ? FLAKE.lit : FLAKE.near, 1);
  }
}

/** Smoke: a connected column of puffs, thin at the pot, leaning as it climbs. */
function drawSmoke(/** @type {any} */ r, /** @type {number} */ t, /** @type {{ x: number, y: number }} */ at, /** @type {number} */ size, /** @type {number} */ phase) {
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: ZF.house });
  const N = 9, held = Math.floor(Math.round(t * 30) / 3) / 10;
  for (let pass = 0; pass < 2; pass++) for (let i = N - 1; i >= 0; i--) {
    const u = cycle(held, T, 1, i / N + phase), rad = (1.4 + 3.6 * u) * size * (u > 0.72 ? (1 - u) / 0.28 : 1);
    if (rad < 0.8) continue;
    const x = Math.round(at.x + 15 * u * u * size + 1.5 * Math.sin(u * 9 + i)), y = Math.round(at.y - 32 * u * size);
    if (pass === 0) r.fx.circle(x, y, Math.round(rad), SMOKE[u < 0.3 ? 2 : u < 0.6 ? 1 : 0], 1);
    else if (rad > 2) r.fx.circle(x - 1, y - 1, Math.round(rad * 0.55), SMOKE[u < 0.3 ? 3 : u < 0.6 ? 2 : 1], 1);
  }
}

const CLOTH = makeStyle({ z: ZF.man - 0.024, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
/** The scarf's loose end: rows of 4 px that swing more the lower they hang. */
function drawScarf(/** @type {any} */ r, /** @type {number} */ t) {
  const held = Math.floor(Math.round(t * 30) / 5) / 6;
  r.batch.style(CLOTH);
  for (let j = 0; j < 12; j++) {
    const k = j / 11, dx = Math.round(k * (3.2 + 2.4 * wave(held, T, 4, -k * 0.35) + 0.9 * wave(held, T, 2, 0.2)));
    r.batch.rect(MAN.x + 5 + dx, MAN.y - 13 + j, 4, 1, RED[j % 5 === 3 ? 1 : 2]);
    if (j === 11) { r.batch.rect(MAN.x + 5 + dx, MAN.y - 1, 1, 1, RED[1]); r.batch.rect(MAN.x + 7 + dx, MAN.y - 1, 1, 1, RED[1]); }
  }
}

/** The air under the lamp: four flat levels, brightest near the glass. */
function drawCone(/** @type {any} */ r, /** @type {number} */ k) {
  r.fx.style({ blend: 'add', lit: false, gain: 1, z: ZF.cone });
  for (const [reach, open, a] of [[1, 1, 0.014], [1, 0.78, 0.016], [1, 0.56, 0.016], [0.52, 0.5, 0.024], [0.28, 0.56, 0.036]]) {
    const y1 = LAMP.y + (GROUND - LAMP.y) * reach, w1 = 10 + (SPREAD - 10) * reach * open, pts = [LAMP.x - 9, LAMP.y - 1, LAMP.x + 9, LAMP.y - 1];
    for (let i = 0; i <= 10; i++) { const a2 = (i / 10) * Math.PI; pts.push(LAMP.x + Math.cos(a2) * w1, y1 + Math.sin(a2) * w1 * 0.16); }
    r.fx.poly(pts, GLOW, a * k);
  }
}

/** Once a loop a little snow slides off the bar and falls past the leg. */
function drawSlip(/** @type {any} */ r, /** @type {number} */ t) {
  const u = t - 4.6;
  if (u < 0 || u > 1.5) return;
  const y = L.y0 + L.s + Math.round(60 * u * u) - 1, x = 285;
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: ZF.post });
  if (y < 117) {
    r.fx.rect(x, y, 3, 2, SLIP[2], 1); r.fx.rect(x + 1, y - 3, 1, 2, SLIP[0], 1); r.fx.rect(x + 3, y - 6, 1, 1, SLIP[0], 1);
  } else if (u < 1.36) {
    const d = Math.round((u - 1.14) * 24);
    for (const s of [-1, 1]) { r.fx.rect(x + 1 + s * (d + 1), 116 - Math.min(2, d), 2, 1, SLIP[2], 1); r.fx.rect(x + 1 + s * d, 117, 1, 1, SLIP[1], 1); }
  }
}

/** The night's steps, worked out once: [left edge or right edge, y, width, height, alpha]; equal rows are one rect. */
const DUSK = [];
for (let k = 0, N = 11; k < N; k++) for (const side of [0, 1]) {
  /** @type {any} */ let run = null;
  for (let y = 0; y < H; y += 2) {
    const w = Math.round(6 + 120 * (1 - k / N) ** 1.25 + 9 * (valueNoise(k * 3 + side * 50, y / 13, 91) - 0.5));
    if (run && run[2] === w) run[3] += 2;
    else DUSK.push(run = [side ? W - w : 0, y, w, 2, 1 / (N - k + 0.35)]);
  }
}
/** The night, or the morning mist, closing in from the sides and the top, in steps. The outermost px are the page's own colour. */
function drawEdge(/** @type {any} */ r) {
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: 0 });
  for (const [x, y, w, h, a] of DUSK) r.fx.rect(x, y, w, h, EDGE, a);
  for (let y = 0; y < 5; y++) r.fx.rect(0, y, W, 1, EDGE, 1 - y * 0.2);
  r.fx.rect(0, 0, 2, H, EDGE, 1); r.fx.rect(W - 2, 0, 2, H, EDGE, 1); r.fx.rect(0, 0, W, 1, EDGE, 1);
}

/** The lights of one moment. @param {number} t */
function lightsAt(t) {
  if (DAY) return [];
  const k = 1 + 0.01 * wave(t, T, 5) + 0.006 * wave(t, T, 13);
  // the pool itself holds still: on pale snow even 2 % makes the palette steps crawl
  const win = (/** @type {number} */ n, /** @type {number} */ p) => 1 + 0.04 * wave(t, T, n, p);
  return [
    { name: 'lamp', x: LAMP.x, y: LAMP.y + 2, color: WARM, intensity: 0.8 * k, radius: 54, kind: 'point', important: true, emis: 130 },
    { name: 'pool', x: LAMP.x, y: GROUND + 2, color: WARM, intensity: 0.7, radius: 44, kind: 'point', soft: true, aspect: 0.34, gi: 0.1, important: true },
    { name: 'home', x: HOUSE.x + 18, y: HOUSE.y + 3, color: WARM, intensity: 0.3 * win(2, 0), radius: 30, kind: 'point', soft: true, aspect: 0.4, gi: 0.1 },
    { name: 'home2', x: HOUSE2.x + 13, y: HOUSE2.y + 3, color: WARM, intensity: 0.26 * win(3, 0.4), radius: 24, kind: 'point', soft: true, aspect: 0.4, gi: 0.1 },
  ];
}

/** Firelight behind the panes: one window at a time a step dimmer. */
function drawPanes(/** @type {any} */ r, /** @type {number} */ t) {
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: ZF.house - 0.01 });
  [...HOME.windows, ...HOME2.windows].forEach((w, i) => {
    if (wave(t, T, 1 + (i % 3), i * 0.27 + 0.5) > 0.35) { r.fx.rect(w.x, w.y, 2, 2, 0xb87a3c, 1); r.fx.rect(w.x + 3, w.y + 3, 2, 2, 0xb87a3c, 1); }
  });
  r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: ZF.tree - 0.014 });
  BULBS.forEach(([x, y], i) => { if (cycle(t, T, 2, i / 3) < 1 / 3) r.fx.rect(x, y, 2, 1, 0x6e4a34, 1); });
}

const scene = (/** @type {any} */ app) => ({
  camera: { x: 0, y: 0 },
  enter() {
    const baked = bakeScene({ layers: stack.layers, stages: STAGES, view: [W, H], size: [W, H], seed: 7 });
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
  boxes: () => [{ name: 'snowman', x: MAN.x - 19, y: MAN.y - 40, w: 38, h: 40 }],
});

const app = await createApp({ canvas: /** @type {HTMLCanvasElement} */ (document.getElementById('view')), width: W, height: H,
  seed: 7, rendererOptions: { depth: stack.depth }, scenes: { main: scene }, initial: 'main' });
const px = /** @type {any} */ (globalThis).__px;
if (px) px.lights = () => lightsAt(0);
app.start();
