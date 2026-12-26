// Everything that stands still, painted once as unlit material (the engine lights it).
// The composition is laid out in units of a 560x200 grid (x, y, w, h below) and drawn at 1.5 px a unit: the helpers
// ending in S take units and cut each outline at the frame's own px; numbers called px are the frame's.
import { PixelBuf, paintSurface, shapeRect, shapePoly, shapeEllipse, shapeProfile, shapeCurve, formFlat, formPlane, formRound,
  formBevel, formRidged, patternOf, patternSum, hash2 } from './engine/pixelcore.js';
import { R, SKY, OUT, BULB, SCREEN, GLOW, SNOW, SUN, DAY } from './colors.js';

export const W = 840, H = 300, K = 1.5;
// depths, far to near
const Z = { wall: 0.56, frame: 0.55, cloth: 0.54, sill: 0.53, desk: 0.525, back: 0.5, mid: 0.47, front: 0.44, top: 0.41 };
/** In units: the window's opening, the desk's back and front edge, the lamp's mouth and foot. */
const WIN = { x: 206, y: 20, w: 138, h: 84 }, DESK = { back: 126, front: 182 }, LAMP = { x: 252, y: 97, foot: [252, 152] };
/** In px, for what moves in main.js. */
export const PX = { win: { x: 309, y: 30, w: 207, h: 126 }, lamp: { x: 378, y: 145 }, cd: { x: 595, y: 81, r: 21 }, mug: { x: 510, top: 212 }, cursor: { x: 437, y: 204 } };

const rnd = (a, b = 0, s = 1) => hash2(a, b, s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const P = (v) => Math.round(v * K);
const scaled = (pts) => pts.map(([x, y]) => [x * K, y * K]);
const rectS = (x, y, w, h) => shapeRect(P(x), P(y), P(x + w) - P(x), P(y + h) - P(y));
const polyS = (pts) => shapePoly(scaled(pts));
const ellS = (x, y, rx, ry) => shapeEllipse(x * K, y * K, rx * K, ry * K);
const profS = (x, y, h, half) => shapeProfile(P(x), P(y), P(y + h) - P(y), (t) => half(t) * K);
const curveS = (pts, w) => shapeCurve(scaled(pts), { width: w * K });

// ---- outside ---------------------------------------------------------------------------------------------------------

export function paintSky(pb) {
  pb.brush({ z: 0.98, occ: 0, emis: 0 });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = clamp((y / K - 14) / 78) * 5 + (rnd(x >> 4, y >> 1, 5) - 0.5) * 0.6;
    pb.put(x, y, SKY[Math.round(clamp(v, 0, 5))]);
  }
}

const UNLIT = { unlit: true };

/** Apartment blocks far off: two tones, snow on the roof line and the ledges, a few windows lit. */
export function paintBlocks(pb) {
  pb.brush({ z: 0.9, occ: 0, emis: 0, mat: UNLIT });
  const rows = [[200, 24, 66], [225, 15, 74], [243, 26, 61], [276, 20, 70], [297, 28, 58], [328, 22, 67]];
  rows.forEach(([ux, uw, uy], i) => {
    const x = P(ux), w = P(uw), y = P(uy), hut = x + P(6 + (i * 5) % 9);
    pb.rect(x, y, w, H - y, OUT[1]).rect(x, y, 4, H - y, OUT[0]).rect(x - 1, y - 1, w + 2, 2, OUT[3]);
    pb.rect(hut, y - 7, 8, 6, OUT[1]).rect(hut, y - 7, 2, 6, OUT[0]).rect(hut - 1, y - 8, 10, 1, OUT[3]);
    for (let j = 0; j < 9; j++) {
      for (let k = 0; k * 6 + 10 < w; k++) {
        const lit = !DAY && rnd(i * 31 + k, j, 9) > 0.89, wx = x + 7 + k * 6, wy = y + 6 + j * 8;
        pb.rect(wx, wy, 3, 4, lit ? (rnd(k, j, 3) > 0.4 ? BULB.warm[2] : BULB.warm[1]) : OUT[2]);
        if (lit) pb.rect(wx, wy, 1, 4, BULB.warm[1]);
      }
      if (j % 3 === 2) pb.rect(x + 4, y + 11 + j * 8, w - 4, 1, OUT[0]);
    }
  });
}

/** Gabled roofs close by, thick with snow. */
export function paintRoofs(pb) {
  pb.brush({ z: 0.75, occ: 0, emis: 0, mat: UNLIT });
  const houses = [[214, 46, 78], [262, 40, 84], [309, 58, 76]];
  houses.forEach(([ucx, uhalf, utop], i) => {
    const cx = P(ucx), half = P(uhalf), top = P(utop);
    for (let x = cx - half; x <= cx + half; x++) {
      const y = top + Math.round(Math.abs(x - cx) * 0.42), th = 6 + Math.round(1.3 * Math.sin(x * 0.19 + i) + 0.9 * Math.sin(x * 0.47 + i * 2));
      pb.rect(x, y, 1, H - y, OUT[2]);
      pb.rect(x, y, 1, th, x < cx ? OUT[4] : OUT[5]).rect(x, y, 1, 1, OUT[6]).rect(x, y + th - 1, 1, 1, OUT[4]);
      const ice = rnd(x, i, 7);
      if (ice > 0.8) pb.rect(x, y + th, 1, ice > 0.93 ? 4 : 2, OUT[4]);
    }
    const s = i === 1 ? -1 : 1, x = cx + s * 19 + (s < 0 ? 0 : 1);
    pb.rect(x, top - 9, 10, 21, OUT[1]).rect(x + 7, top - 9, 3, 21, OUT[2]);
    for (let j = 0; j < 4; j++) pb.rect(x + (j % 2) * 3 + 1, top - 5 + j * 3, 3, 1, OUT[2]);  // its bricks
    pb.rect(x - 1, top - 12, 12, 4, OUT[5]).rect(x, top - 13, 10, 1, OUT[6]).rect(x - 1, top - 9, 12, 1, OUT[4]);
    const [pane, glass] = DAY ? [0x7d95b8, 0x647da3] : [BULB.warm[1], GLOW], wx = cx - 6, wy = top + 19;
    pb.rect(wx - 1, wy - 1, 14, 14, OUT[1]).rect(wx, wy, 12, 12, pane).rect(wx + 1, wy + 1, 10, 10, glass);
    pb.rect(cx, wy, 1, 12, OUT[1]).rect(wx, wy + 5, 12, 1, OUT[1]).rect(wx - 2, wy + 12, 16, 1, OUT[5]);
  });
}

// ---- the room --------------------------------------------------------------------------------------------------------

const round = (o) => (s) => formRound({ ...o, box: [s.x, s.y, s.w, s.h] });  // a round form fills its own shape
const surf = (pb, shape, form, ramp, body, z, more = {}) => paintSurface(pb, shape, typeof form === 'function' ? form(shape) : form, { ramp, body, occ: 0, ...more }, { z });
const slab = (pb, s, ramp, body, z, more) => surf(pb, s, formBevel(s, { width: 1 }), ramp, body, z, more);
const box = (pb, x, y, w, h, ramp, body, z, more) => slab(pb, rectS(x, y, w, h), ramp, body, z, more);
const boxPx = (pb, x, y, w, h, ramp, body, z, more) => slab(pb, shapeRect(x, y, w, h), ramp, body, z, more);
const grain = (along, cell = 3, amount = 0.25) => ({ pattern: patternSum(patternOf('streaks', { cell, along, amount }), patternOf('streaks', { cell: cell + 4, along, amount: 0.14, seed: 7 })) });

function wall(pb) {
  const w = PX.win, hole = (x, y) => x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.h;
  const s = shapeRect(0, 0, W, P(DESK.back) + 3);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < W; x++) if (hole(x, y)) s.m[y * W + x] = 0;
  surf(pb, s, formRidged(formFlat(), { along: 'v', period: 22, profile: 'round' }), R.wall, 3, Z.wall, { wear: 0.06, vary: 0.25,
    pattern: patternSum(patternOf('boards', { cell: [600, 22], along: 'v' }), patternOf('streaks', { cell: 4, along: 'v', amount: 0.16 }),
      (F) => (F.x % 22 === 19 ? -1 : 0)) });  // a bead beside every joint
  // a moulded rail along the foot of the boards
  boxPx(pb, 0, 176, W, 2, R.wall, 5, Z.wall - 0.006); boxPx(pb, 0, 178, W, 5, R.wall, 4, Z.wall - 0.004); boxPx(pb, 0, 183, W, 1, R.wall, 2, Z.wall - 0.002);
}

function windowFrame(pb) {
  const { x, y, w, h } = PX.win, along = grain('u'), up = grain('v');
  // the casing: an outer board and a thin inner step
  boxPx(pb, x - 11, y - 11, w + 22, 11, R.frame, 3, Z.frame, along);
  boxPx(pb, x - 11, y, 11, h, R.frame, 3, Z.frame, up); boxPx(pb, x + w, y, 11, h, R.frame, 3, Z.frame, up);
  pb.brush({ z: Z.frame - 0.004, nx: 0, ny: 0, occ: 0, emis: 0, mat: null });
  pb.rect(x - 4, y - 4, w + 8, 1, R.frame[2]).rect(x - 4, y - 4, 1, h + 4, R.frame[2]).rect(x + w + 3, y - 4, 1, h + 4, R.frame[4]);
  // sashes, one step in
  for (const sx of [x, x + 105]) {
    boxPx(pb, sx, y, 102, 5, R.frame, 2, Z.frame + 0.005, along); boxPx(pb, sx, y + h - 6, 102, 6, R.frame, 2, Z.frame + 0.005, along);
    boxPx(pb, sx, y, 5, h, R.frame, 2, Z.frame + 0.005, up); boxPx(pb, sx + 97, y, 5, h, R.frame, 2, Z.frame + 0.005, up);
    boxPx(pb, sx + 5, y + 40, 92, 3, R.frame, 2, Z.frame + 0.005, along);
  }
  boxPx(pb, x + 99, y, 9, h, R.frame, 3, Z.frame, up);
  boxPx(pb, x + 106, y + 69, 3, 11, R.metal, 5, Z.frame - 0.01); boxPx(pb, x + 105, y + 73, 5, 3, R.metal, 6, Z.frame - 0.014);  // the latch
  // snow settled on the outer ledges, and frost in the corners of the panes
  pb.brush({ z: 0.565, occ: 0, emis: 0, mat: UNLIT });
  for (const sx of [x + 5, x + 110]) for (let i = 0; i < 92; i++) {
    const e = Math.min(i, 91 - i), lump = Math.sin(i * 0.23 + sx) + 0.6 * Math.sin(i * 0.61 + sx);
    const d = 4 + Math.round(4 * Math.exp(-e / 13) + 0.8 * lump);
    pb.rect(sx + i, y + h - 6 - d, 1, d, OUT[5]).rect(sx + i, y + h - 6 - d, 1, 1, OUT[6]).rect(sx + i, y + h - 7, 1, 1, OUT[4]);
    const t = Math.round(2.4 * Math.exp(-e / 10) + 0.6 + 0.6 * lump);
    if (t > 0) pb.rect(sx + i, y + 40 - t, 1, t, t > 1 ? OUT[6] : OUT[5]);
    for (const [fy, len] of [[y + 5, 11], [y + 43, 7]]) {
      const f = Math.round(len * Math.exp(-e / 6) * (0.55 + 0.45 * rnd(i, sx + fy, 8)));
      for (let k = 0; k < f; k++) if (k < f - 4 || (i + k) % 2 === 0) pb.put(sx + i, fy + k, OUT[3]);
    }
  }
  surf(pb, shapeRect(x - 20, y + h + 1, w + 40, 10), formPlane({ pitch: 55 }), R.frame, 4, Z.sill, along);
  boxPx(pb, x - 20, y + h + 11, w + 40, 5, R.frame, 3, Z.sill - 0.004, along);
  boxPx(pb, x - 14, y + h + 16, w + 28, 2, R.frame, 2, Z.sill - 0.002);
}

function curtains(pb) {
  boxPx(pb, 258, 11, 312, 3, R.metal, 3, Z.cloth - 0.01);
  for (const cx of [171, 380]) surf(pb, ellS(cx, 8.3, 3, 3), round({ of: 'sphere' }), R.metal, 4, Z.cloth - 0.012);
  // gathered to the outer side, tied at two thirds
  const drape = (side, x0) => {
    const edge = (t) => (t < 0.66 ? 25 - 12 * Math.pow(t / 0.66, 1.7) : 13 + 7 * Math.sqrt((t - 0.66) / 0.34)), pts = [];
    for (let i = 0; i <= 48; i++) pts.push([x0 + side * edge(i / 48), 9 + i * 2.35 + (i === 48 ? 0.6 : 0)]);
    pts.push([x0, 9 + 24 * 4.7], [x0, 9]);
    const s = polyS(pts), X0 = x0 * K, HEM = P(118);
    // folds of unequal width: a deep crease, a shade side, a lit crown
    const fold = (px, py) => { const u = Math.abs(px + 0.5 - X0) / (edge(clamp((py / K - 9) / 113)) * K); return ((u + 0.05 * Math.sin(u * 9)) * 6) % 1; };
    surf(pb, s, formFlat(), R.cloth, 3, Z.cloth, { pattern: (F) => {
      const f = fold(F.x, F.y);
      return (f < 0.14 ? -2 : f < 0.34 ? -1 : f > 0.6 && f < 0.82 ? 1 : 0) - (F.y === HEM ? 1 : 0);
    } });
    for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) if (s.m[(y - s.y) * s.w + x - s.x]) pb.setNormal(x, y, side * (fold(x, y) < 0.34 ? -0.6 : 0.5), 0);
    // the tie, with its cord
    const tx = P(side > 0 ? x0 - 1 : x0 - 14);
    boxPx(pb, tx, 123, 22, 6, R.frame, 4, Z.cloth - 0.01);
    pb.brush({ z: Z.cloth - 0.014, nx: 0, ny: 0, occ: 0, emis: 0, mat: null });
    for (let i = 1; i < 21; i += 3) pb.rect(tx + i, 125, 2, 1, R.frame[2]).put(tx + i + 1, 126, R.frame[2]);
    // rings on the rod
    for (let i = 0; i < 5; i++) pb.brush({ z: Z.cloth - 0.013 }).rect(P(x0) + side * (2 + i * 8) - (side < 0 ? 1 : 0), 10, 2, 5, R.metal[5]);
  };
  drape(1, 177); drape(-1, 374);
}

function desk(pb) {
  const back = P(DESK.back), front = P(DESK.front);
  surf(pb, shapeRect(0, back, W, front - back), formPlane({ origin: [420, front], pitch: 58, horizon: 15 }), R.wood, 3, Z.desk, { wear: 0.1, vary: 0.35, light: { gloss: 0.12 },
    pattern: patternSum(patternOf('boards', { cell: [285, 36], along: 'u' }), patternOf('streaks', { cell: 4, along: 'u', amount: 0.26 }), patternOf('streaks', { cell: 9, along: 'u', amount: 0.16, seed: 4 })) });
  boxPx(pb, 0, front, W, 2, R.wood, 5, Z.mid - 0.002, grain('u')); boxPx(pb, 0, front + 2, W, 6, R.wood, 4, Z.mid, grain('u'));
  surf(pb, shapeRect(0, front + 8, W, H - front - 8), formFlat(), R.wood, 2, Z.mid + 0.01);
  for (const x of [225, 354, 483]) {
    boxPx(pb, x, front + 11, 123, 21, R.wood, 4, Z.mid, grain('u'));
    surf(pb, shapeEllipse(x + 61.5, front + 18, 4.5, 3), round({ of: 'sphere' }), R.metal, 4, Z.front);
  }
}

// ---- things on the desk ----------------------------------------------------------------------------------------------

export const BULBS = [];  // tree bulbs { x, y, c, g }, px
const TREE = { x: 163, top: 50, foot: 141 };
const starPoints = (x, y, r, r2, flat = 1) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r2 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q * flat]; });

function tree(pb) {
  const cx = P(TREE.x), top = P(TREE.top), foot = P(TREE.foot);
  // a small wooden tub with two hoops
  surf(pb, profS(TREE.x, TREE.foot - 2, 14, (t) => 11 - 2.5 * t), round({ of: 'cylinder' }), R.frame, 4, Z.mid, grain('v'));
  pb.brush({ z: Z.mid - 0.02, nx: 0, ny: 0, occ: 0, emis: 0, mat: null }).rect(cx - 15, foot + 4, 30, 2, R.wood[1]).rect(cx - 13, foot + 13, 26, 1, R.wood[1]);
  boxPx(pb, cx - 3, foot - 18, 6, 18, R.wood, 1, Z.mid);
  // needles: tiers of drooping strokes, the lower tier first, each lighter at its tips
  const tiers = 9;
  for (let t = tiers - 1; t >= 0; t--) {
    const y0 = top + 6 + t * 12.15, half = 7.5 + t * 4.13, drop = 13.5 + t * 1.05, n = 26 + t * 12;
    for (let layer = 0; layer < 4; layer++) for (let i = 0; i < n; i++) {
      const u = ((i + rnd(i, t * 4 + layer, 11)) / n) * 2 - 1, reach = (0.7 + 0.1 * layer) * (0.86 + 0.26 * rnd(i, t + layer * 20, 12));
      const ex = cx + u * half * reach, ey = y0 + drop * (0.55 + 0.45 * Math.sqrt(1 - u * u * 0.75)) * reach + Math.abs(u) * 3;
      const sx = cx + u * half * 0.35, sy = y0 + 1.5;
      const tone = clamp((layer + 1) * 0.85 + (rnd(i, t, 13) > 0.72 ? 1 : 0) + (u > 0.3 ? 1 : u < -0.5 ? -1 : 0), 0, 5) | 0;
      pb.brush({ z: Z.mid - 0.012 - (tiers - t) * 0.001, occ: 0, emis: 0, mat: null, nx: clamp(u * 1.1, -0.9, 0.9), ny: -0.25 + 0.3 * (layer === 0), ztest: false });
      pb.line(sx + (ex - sx) * 0.45, sy + (ey - sy) * 0.45, ex, ey, R.green[tone], layer === 0 ? 3 : 1);
      if (layer === 3) pb.put(Math.round(ex), Math.round(ey), R.green[clamp(tone + 1, 0, 6)]);
    }
  }
  // a strand of beads winding down, then balls, then the bulbs' places
  for (let k = 0; k < 4; k++) {
    const y = top + 32 + k * 27, half = 11 + k * 9;
    for (let i = -half, j = 0; i <= half; i += 3, j++) pb.brush({ z: 0.44, nx: 0, ny: 0, emis: 0, ztest: true }).rect(Math.round(cx + i), Math.round(y + 7.5 * (1 - (i / half) ** 2) + i * 0.12), 2, j % 2 ? 1 : 2, R.cream[j % 2 ? 3 : 5]);
  }
  const balls = [[-5, 25, 'red'], [6, 34, 'cream'], [-12, 47, 'red'], [3, 51, 'red'], [15, 55, 'cream'], [-19, 69, 'cream'], [-6, 65, 'orange'], [11, 72, 'red'], [22, 76, 'red'], [-13, 83, 'red'], [2, 82, 'cream']];
  for (const [ux, uy, c] of balls) {
    const x = cx + P(ux) + 0.5, y = top + P(uy) + 0.5, X = Math.floor(x), Y = Math.floor(y);
    pb.brush({ ztest: true });
    surf(pb, shapeEllipse(x, y, 4, 4), round({ of: 'sphere', bands: 4 }), R[c], 3, 0.43);
    pb.brush({ z: 0.41, nx: 0, ny: 0 }).rect(X + 1, Y - 2, 1, 2, R[c][5]).put(X, Y - 2, R[c][5]);
    pb.brush({ z: 0.43 }).rect(X - 1, Y - 5, 2, 1, R.metal[5]).put(X, Y - 6, R.metal[3]);
  }
  const spots = [[1, 16], [-4, 34], [8, 26], [-9, 39], [10, 45], [-3, 45], [17, 65], [-14, 58], [4, 60], [-22, 77], [-3, 74], [16, 82], [24, 69], [-9, 76], [8, 79], [-21, 83]];
  spots.forEach(([dx, dy], i) => BULBS.push({ x: cx + P(dx), y: top + P(dy), c: i % 8 === 3 ? 'blue' : i % 3 === 1 ? 'red' : 'warm', g: i % 4 }));
  // the star on the tree's leader: each point with a lit and a shaded half
  pb.brush({ z: 0.45, emis: 0, nx: 0, ny: 0, mat: null, ztest: true }).rect(cx - 1, top + 2, 3, 9, R.green[2]).rect(cx, top + 2, 1, 9, R.green[4]);
  const sx = cx + 0.5, sy = top - 1.5, star = starPoints(sx, sy, 10.5, 4.2), [dim, body, hot] = DAY ? [R.orange[2], R.orange[3], R.orange[4]] : [BULB.warm[2], BULB.warm[2], BULB.warm[3]];
  pb.brush({ z: 0.42, emis: DAY ? 0 : 100, nx: 0, ny: 0, mat: null, ztest: true }).poly(star, body);
  for (let i = 0; i < 10; i += 2) pb.poly([[sx, sy], star[i], star[i + 1]], dim);
  pb.ellipse(sx, sy, 2.5, 2.5, hot);
  pb.brush({ emis: 0 });
}

function gift(pb, x, y, w, h, d, paper, ribbon) {
  surf(pb, polyS([[x, y - h], [x + 4, y - h - d], [x + w + 3.4, y - h - d], [x + w, y - h]]), formPlane({ pitch: 60 }), paper, 4, Z.front);
  const px = P(x), dots = (F) => { const a = (F.x - px) % 8, b = (F.y + 400 - P(y)) % 8; return (a === 2 || a === 3) && b === 2 || a === 6 && (b === 5 || b === 6) ? 1 : 0; };
  box(pb, x, y - h, w, h, paper, 3, Z.front - 0.004, { pattern: dots });
  surf(pb, polyS([[x + w, y], [x + w, y - h], [x + w + 3.4, y - h - d], [x + w + 3.4, y - d]]), formPlane({ yaw: -50 }), paper, 2, Z.front - 0.002);
  const m = P(x + (w >> 1) - 1), t = P(y - h);
  boxPx(pb, m, t, 5, P(y) - t, ribbon, 4, Z.front - 0.01);
  pb.brush({ z: Z.front - 0.014, nx: 0, ny: 0, occ: 0, emis: 0, mat: null }).rect(m + 2, t + 1, 1, P(y) - t - 2, ribbon[3]);
  surf(pb, shapePoly([[m, t], [m + 6, t - P(d)], [m + 11, t - P(d)], [m + 5, t]]), formFlat(), ribbon, 5, Z.front - 0.01);
  // the bow
  const bx = m + 5, by = t - 3;
  for (const s of [-1, 1]) {
    // a tail cut on the slant, a loop that lies over it, its inside dark, a crease
    pb.brush({ z: Z.top, nx: s * 0.3, ny: -0.3, occ: 0, emis: 0, mat: null }).poly([[bx + s * 1.5, by + 1], [bx + s * 4.5, by + 1], [bx + s * 9, by + 7], [bx + s * 7.5, by + 6.4], [bx + s * 6, by + 8]], ribbon[3]);
    surf(pb, shapeEllipse(bx + s * 6, by - 1, 5.4, 3.7), formFlat(), ribbon, 4, Z.top - 0.002);
    pb.brush({ z: Z.top - 0.004, nx: 0, ny: 0 }).ellipse(bx + s * 6.6, by - 0.8, 3, 1.4, ribbon[1]).line(bx + s * 4, by - 4, bx + s * 8, by - 4, ribbon[5]);
  }
  pb.brush({ z: Z.top - 0.006 }).rect(bx - 2, by - 3, 4, 5, ribbon[5]).rect(bx + 1, by - 3, 1, 5, ribbon[3]);
}

function lamp(pb) {
  const M = DAY ? R.metal.map((_, i) => R.metal[Math.max(0, i - 2)]) : R.metal;  // by day it stands against the light
  surf(pb, ellS(219, 153, 13, 4), round({ of: 'dome' }), M, 3, Z.mid);
  surf(pb, ellS(219, 151, 12, 3.5), round({ of: 'dome' }), M, 4, Z.mid - 0.003);
  surf(pb, ellS(219, 149.4, 6, 2.2), round({ of: 'dome' }), M, 5, Z.mid - 0.005);
  const arm = (a, b, w, z) => { const s = curveS([a, b], w); surf(pb, s, formBevel(s, { profile: 'ridge' }), M, 4, z); };
  arm([219, 150], [208, 112], 2.6, Z.mid - 0.008); arm([223, 148], [212.6, 113], 1.2, Z.mid - 0.006);
  arm([209, 112], [243, 76], 2.6, Z.mid - 0.01); arm([213, 115.5], [246, 81.5], 1.2, Z.mid - 0.008);
  // the springs: a coil beside each arm
  for (const [ax, ay, bx, by] of [[216, 131, 212.4, 118], [219, 107, 229, 96.5]]) for (let i = 0; i <= 12; i++) {
    const t = i / 12; pb.brush({ z: Z.mid - 0.012, nx: 0, ny: 0, occ: 0, emis: 0, mat: null }).rect(P(ax + (bx - ax) * t), P(ay + (by - ay) * t), 2, 1, M[i % 2 ? 2 : 6]);
  }
  for (const [x, y, r] of [[209, 112, 3.8], [219, 149, 2.8], [244, 77, 2.8]]) {
    surf(pb, ellS(x, y, r, r), round({ of: 'sphere' }), M, 5, Z.mid - 0.014);
    pb.brush({ z: Z.mid - 0.03, nx: 0, ny: 0, occ: 0, emis: 0, mat: null }).rect(P(x) - 1, P(y) - 1, 2, 2, M[2]);
  }
  // the shade: a bell, open below, its rim an ellipse where the bulb shows
  const s = profS(LAMP.x, 71, 22, (t) => 4 + 13 * Math.pow(t, 0.75));
  surf(pb, s, round({ of: 'cone', light: [0.4, 1], bands: 6 }), R.cream, DAY ? 2 : 3, Z.front, { emis: DAY ? 0 : 22, pattern: (F) => (F.y < 110 ? -2 : F.y < 117 ? -1 : 0) - (F.y === 132 ? 1 : 0) });
  box(pb, LAMP.x - 3, 67, 6, 5, M, 4, Z.front - 0.02);
  pb.brush({ z: Z.front - 0.03, nx: 0, ny: 0, occ: 0, emis: 0, mat: null }).rect(374, 103, 8, 1, M[2]).rect(374, 105, 8, 1, M[2]);
  // by day the bulb is off: the inside of the shade is in its own shadow
  pb.brush({ z: Z.front - 0.006, emis: DAY ? 0 : 105, nx: 0, ny: 0, mat: null });
  pb.ellipse(378, 139.5, 25.5, 4.8, DAY ? R.cream[1] : BULB.warm[2]);
  pb.brush({ emis: DAY ? 0 : 100, z: Z.front - 0.008 }).ellipse(378, 141, 12, 3, DAY ? R.cream[3] : BULB.warm[3]);
  pb.brush({ emis: 0, z: Z.front - 0.01 });
  for (let x = -25; x < 25; x++) pb.put(378 + x, Math.round(139 - 4.8 * Math.sqrt(1 - ((x + 0.5) / 25.7) ** 2)), R.cream[5]);
}

function laptop(pb) {
  const M = R.metal, x = 405, y = 157, w = 93, h = 62;
  const lid = shapeRect(x, y, w, h); lid.m[0] = lid.m[w - 1] = 0;
  slab(pb, lid, M, 4, Z.mid);
  pb.brush({ z: Z.mid - 0.004, emis: 0, nx: 0, ny: 0, mat: null, occ: 0 }).rect(x + 3, y + 3, w - 6, h - 8, 0x10182c).rect(x + (w >> 1), y + 4, 1, 1, M[2]);
  const sx = x + 4, sy = y + 5, sw = w - 8, sh = h - 12;
  pb.brush({ z: Z.mid - 0.006, emis: 0, mat: UNLIT }).rect(sx, sy, sw, sh, SCREEN[0]);
  pb.rect(sx, sy, sw, 4, SCREEN[1]).rect(sx, sy + 4, 14, sh - 4, SCREEN[1]).rect(sx + 17, sy, 16, 4, SCREEN[0]).rect(sx + 19, sy + 1, 9, 1, SCREEN[4]).rect(sx + 36, sy + 1, 8, 1, SCREEN[2]);
  for (let i = 0; i < 3; i++) pb.put(sx + 2 + i * 3, sy + 1, SCREEN[2]);
  for (let i = 0; i < 10; i++) pb.rect(sx + 2 + (i % 4 ? 2 : 0), sy + 7 + i * 4, [8, 6, 7, 5, 9, 6, 5, 7, 8, 5][i], 1, SCREEN[i === 3 ? 4 : 2]);
  // lines of an editor, as plain bars
  const lines = [[0, [8, 4], [15, 5], [5, 2]], [4, [12, 3], [7, 5]], [4, [5, 6], [14, 4], [6, 2]], [8, [18, 5], [7, 4]], [8, [7, 3], [10, 4]], [12, [5, 6], [9, 5]], [8, [13, 2]], [4, [6, 6]], [0, [9, 4], [13, 5]], [4, [5, 3]]];
  lines.forEach(([ind, ...runs], i) => {
    let px = sx + 17 + ind;
    pb.put(sx + 15, sy + 7 + i * 4, SCREEN[2]);
    for (const [n, c] of runs) { pb.rect(px, sy + 6 + i * 4, n, 2, SCREEN[c]); px += n + 2; }
  });
  pb.rect(sx + sw - 2, sy + 6, 1, 16, SCREEN[2]);
  pb.brush({ emis: 0, mat: null });
  // the deck: hinge, keys, pad, lip
  const f = y + h, deck = shapePoly([[x - 2, f], [x + w + 2, f], [x + w + 12, f + 21], [x - 12, f + 21]]);
  surf(pb, deck, formPlane({ pitch: 62 }), M, 4, Z.mid - 0.012);
  pb.brush({ z: Z.mid - 0.016, nx: 0, ny: -0.3, occ: 0 }).rect(x + 8, f, w - 16, 1, M[2]);
  for (let r = 0; r < 4; r++) {
    const ky = f + 3 + r * 3, a = x + 4 - Math.round(r * 1.4), b = x + w - 4 + Math.round(r * 1.4);
    for (let k = a, j = 0; k < b; j++) { const n = r === 3 && j === 5 ? 24 : 4; pb.rect(k, ky, Math.min(n, b - k), 2, M[1]).rect(k, ky, Math.min(n, b - k), 1, M[2]); k += n + 1; }
  }
  pb.rect(x + 31, f + 16, 31, 4, M[3]).rect(x + 31, f + 16, 31, 1, M[2]);
  boxPx(pb, x - 12, f + 21, w + 24, 3, M, 5, Z.mid - 0.018);
  pb.brush({ z: Z.mid - 0.03, nx: 0, ny: 0, occ: 0, emis: 0, mat: null }).rect(x + 39, f + 21, 15, 1, M[3]);
}

function mug(pb) {
  const { x, top } = PX.mug;
  surf(pb, shapeCurve([[x + 9, top + 5], [x + 16, top + 5.5], [x + 17, top + 11], [x + 15, top + 16], [x + 9, top + 17]], { width: 3 }), formFlat(), R.cream, 3, Z.front);
  surf(pb, shapeProfile(x, top, 24, (t) => (t > 0.92 ? 9 : t > 0.84 ? 10 : 10.5)), round({ of: 'cylinder', bands: 5 }), R.cream, 4, Z.front - 0.004, { light: { gloss: 0.3 } });
  pb.brush({ z: Z.front - 0.02, nx: 0, ny: 0, occ: 0, emis: 0, mat: null }).rect(x - 10, top + 11, 21, 3, R.navy[3]).rect(x - 10, top + 16, 21, 1, R.navy[4]);
  surf(pb, shapeEllipse(x + 0.5, top + 1, 10.5, 3.6), formFlat(), R.cream, 5, Z.front - 0.03);
  surf(pb, shapeEllipse(x + 0.5, top + 1.5, 8.5, 2.5), formFlat(), R.wood, 1, Z.front - 0.034);
  pb.brush({ z: Z.front - 0.05, nx: 0, ny: 0 }).rect(x - 4, top + 2, 5, 1, R.wood[3]);
}

function player(pb) {
  const { x, y } = PX.cd, s = shapeRect(x - 28, y - 28, 57, 60);
  for (const cy of [0, 59]) for (const cx of [0, 56]) { const dx = cx ? -1 : 1, dy = cy ? -1 : 1; s.m[cy * 57 + cx] = s.m[cy * 57 + cx + dx] = s.m[(cy + dy) * 57 + cx] = 0; }
  surf(pb, s, formBevel(s, { width: 2, profile: 'round' }), R.metal, 6, Z.sill);
  surf(pb, shapeEllipse(x + 0.5, y + 0.5, 24, 24), formFlat(), R.metal, 3, Z.sill - 0.02);
  surf(pb, shapeEllipse(x + 0.5, y + 0.5, 23, 23), formFlat(), R.metal, 2, Z.sill - 0.022);
  pb.brush({ z: Z.sill - 0.022, nx: 0, ny: 0, occ: 0, emis: 0, mat: null });
  for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) pb.put(x - 24 + i * 2 + j, y + 26 + j * 2, R.metal[3]);  // the speaker's holes
  pb.rect(x + 16, y + 26, 3, 2, R.metal[4]).rect(x + 21, y + 26, 3, 2, R.metal[4]);  // two keys
  // the pull cord and its knob
  pb.brush({ z: Z.sill - 0.01 }).rect(x, y + 32, 1, 36, R.cream[4]);
  surf(pb, shapeEllipse(x + 0.5, y + 71, 3.5, 4.5), round({ of: 'sphere' }), R.cream, 4, Z.sill - 0.012);
}

function books(pb) {
  // a lying stack on the right with a snow globe on it: cloth spines with bands and a pale label
  [[561, 225, 63, 10, 'navy', 3], [566, 215, 55, 9, 'cream', 4], [560, 206, 57, 9, 'frame', 3]].forEach(([x, y, w, h, c, b], i) => {
    boxPx(pb, x, y - h, w, h, R[c], b, Z.mid - i * 0.002);
    for (const bx of [x + 3, x + w - 8]) boxPx(pb, bx, y - h, 4, h, R[c], Math.min(b + 1, R[c].length - 1), Z.mid - 0.008);
    pb.brush({ z: Z.mid - 0.02, nx: 0, ny: 0, occ: 0, emis: 0, mat: null }).rect(x + 10, y - h + 2, 1, h - 4, R[c][b - 2]).rect(x + w - 11, y - h + 2, 1, h - 4, R[c][b - 2]).rect(x + 18, y - h + 4, w - 38, 1, R[c][b - 1]);
  });
  const gx = 586, gy = 179;
  surf(pb, shapeProfile(gx, 189, 8, (t) => 10.5 + 1.5 * t), round({ of: 'cylinder' }), R.wood, 1, Z.mid - 0.01);
  pb.brush({ z: Z.mid - 0.03, nx: 0, ny: 0, occ: 0, emis: 0, mat: null }).rect(gx - 11, 192, 23, 1, R.wood[4]);
  surf(pb, shapeEllipse(gx + 0.5, gy, 12, 12), round({ of: 'sphere' }), R.navy, 3, Z.mid - 0.012, { light: { gloss: 0.5 } });
  pb.brush({ z: Z.mid - 0.04, nx: 0, ny: -0.4, mat: null }).ellipse(gx + 0.5, gy + 7.5, 9, 3, R.metal[6]);
  // inside: a fir, a cabin with snow on its roof, flakes
  pb.poly([[gx - 6, gy - 5], [gx - 9, gy + 6], [gx - 3, gy + 6]], R.green[3]);
  pb.rect(gx - 3, gy + 1, 9, 6, R.frame[3]).poly([[gx - 5, gy + 2], [gx + 1.5, gy - 5], [gx + 8, gy + 2]], R.metal[7]);
  pb.brush({ emis: DAY ? 0 : 90 }).rect(gx, gy + 3, 3, 3, DAY ? R.navy[2] : GLOW); pb.brush({ emis: 0 });
  for (const [dx, dy] of [[-8, -3], [5, -7], [-3, -9], [8, -1], [0, -7], [3, -10]]) pb.put(gx + dx, gy + dy, SNOW);
  pb.brush({ z: Z.mid - 0.05, nx: 0, ny: 0 }).line(gx - 9, gy - 2, gx - 5, gy - 8, R.navy[5]).put(gx - 4, gy - 9, R.navy[5]);
  // a cup of pencils behind the mug
  for (const [x, t, c] of [[538, 163, 'orange'], [543, 157, 'navy'], [548, 166, 'cream'], [552, 160, 'metal']]) {
    boxPx(pb, x, t, 3, 36, R[c], 4, Z.back);
    pb.brush({ z: Z.back - 0.004, nx: 0, ny: 0, occ: 0, emis: 0, mat: null }).rect(x, t - 2, 3, 2, R.wood[5]).rect(x + 1, t - 4, 1, 2, R.wood[1]).rect(x + 2, t, 1, 20, R[c][2]);
  }
  surf(pb, profS(364, 121, 17, () => 7), round({ of: 'cylinder' }), R.metal, 3, Z.back - 0.006, { pattern: patternSum(patternOf('streaks', { cell: 2, along: 'v', amount: 0.2 }), (F) => (F.y === 183 || F.y === 202 ? 1 : 0)) });
  // a small shelf on the right wall, half in the dark: a jar, a box, two leaning books
  box(pb, 432, 88, 50, 3, R.frame, 3, Z.sill, grain('u'));
  for (const sx of [438, 473]) box(pb, sx, 91, 2, 6, R.metal, 3, Z.sill);
  surf(pb, profS(442, 75, 13, (t) => (t < 0.2 ? 4 : 5.5)), round({ of: 'cylinder' }), R.cream, 3, Z.sill - 0.01, { pattern: (F) => (F.y === 116 || F.y > 121 && F.y < 126 ? -1 : 0) });
  box(pb, 451, 78, 11, 10, R.frame, 4, Z.sill - 0.01, { pattern: (F) => (F.y === 121 ? -1 : 0) });
  const band = (y, y2) => ({ pattern: (F) => (F.y === y || F.y === y2 ? 1 : 0) });
  box(pb, 464, 66, 5, 22, R.navy, 4, Z.sill - 0.01, band(103, 126)); box(pb, 469, 69, 6, 19, R.cream, 3, Z.sill - 0.01, band(108, 110));
  // upright books at the far left, going into the dark
  let x = 74;
  ['navy', 'cream', 'frame', 'navy', 'wall', 'cream', 'navy'].forEach((c, i) => {
    const w = 6 + Math.round(rnd(i, 1, 21) * 3), h = 30 + Math.round(rnd(i, 2, 21) * 12), t = P(136 - h);
    box(pb, x, 136 - h, w, h, R[c], 3, Z.back);
    boxPx(pb, P(x), t + 7, P(x + w) - P(x), 2, R[c], 4, Z.back - 0.004); boxPx(pb, P(x), t + 11, P(x + w) - P(x), 1, R[c], 5, Z.back - 0.004); boxPx(pb, P(x), 194, P(x + w) - P(x), 2, R[c], 4, Z.back - 0.004);
    if (i % 2) boxPx(pb, P(x) + 3, t + 17, P(x + w) - P(x) - 6, 12, R.cream, 3, Z.back - 0.005);
    x += w;
  });
}

function small(pb) {
  // an open notebook with a pen: a cover, leaves under the page, ruled lines and writing
  surf(pb, polyS([[195, 164], [241, 164], [243, 178], [187, 178]]), formFlat(), R.navy, 2, Z.front + 0.004);
  surf(pb, polyS([[195.6, 163.6], [240.4, 163.6], [241.8, 177], [188.2, 177]]), formFlat(), R.cream, 2, Z.front + 0.002);
  surf(pb, polyS([[196, 163], [218, 163], [215, 176], [189, 176]]), formPlane({ pitch: 60, yaw: 12 }), R.cream, DAY ? 3 : 4, Z.front);
  surf(pb, polyS([[218.6, 163], [240, 163], [241, 176], [215.6, 176]]), formPlane({ pitch: 60, yaw: -12 }), R.cream, DAY ? 4 : 5, Z.front);
  pb.brush({ z: Z.front - 0.004, nx: 0, ny: 0, occ: 0, emis: 0, mat: null });
  for (let i = 0; i < 6; i++) {
    let x = 296 - Math.round(i * 1.6);
    for (const n of [[9, 6, 8], [6, 11], [12, 5, 6], [8, 9, 5], [5, 7, 9], [10, 4]][i]) { pb.rect(x, 248 + i * 3, n, 1, R.cream[2]); x += n + 2; }
    if (i < 3) pb.rect(332 - (i >> 1), 248 + i * 3, [20, 23, 12][i], 1, R.cream[3]);
  }
  const pen = curveS([[226, 174], [243, 167]], 1.7);
  surf(pb, pen, formBevel(pen, { profile: 'ridge' }), R.metal, 5, Z.top);
  pb.brush({ z: Z.top - 0.02, nx: 0, ny: 0 }).line(338, 262, 335, 263, R.metal[1]).line(352, 256, 353, 257, R.navy[3], 2).line(359, 252, 365, 250, R.metal[2]);
  // a plate of cookies: a star, two rounds
  surf(pb, ellS(290, 172, 19, 6.5), formFlat(), R.navy, 3, Z.front); surf(pb, ellS(290, 171.4, 18.4, 5.9), formFlat(), R.cream, 6, Z.front - 0.004);
  surf(pb, ellS(290, 171.5, 14.6, 4.3), formFlat(), R.cream, 3, Z.front - 0.007); surf(pb, ellS(290, 171.7, 14, 4), formFlat(), R.cream, 4, Z.front - 0.008);
  for (const x of [420, 450]) {
    const y = 255;
    surf(pb, shapeEllipse(x, y + 2, 7.6, 4.6), formFlat(), R.wood, 1, Z.top); surf(pb, shapeEllipse(x, y, 7.6, 4.6), round({ of: 'sphere', bands: 3 }), R.wood, 4, Z.top - 0.006);
    pb.brush({ z: Z.top - 0.03, nx: 0, ny: 0, mat: null });
    for (const [dx, dy, n] of [[-5, -1, 2], [1, 0, 2], [-1, -3, 2], [4, -2, 1], [-2, 2, 2], [4, 2, 1]]) pb.rect(x + dx, y + dy, n, 1, R.wood[0]);
  }
  surf(pb, shapePoly(starPoints(435.5, 258, 9.4, 4.4, 0.8)), formFlat(), R.wood, 1, Z.top - 0.014); surf(pb, shapePoly(starPoints(435.5, 256.4, 9.4, 4.4, 0.8)), formFlat(), R.orange, 2, Z.top - 0.02);
  pb.brush({ z: Z.top - 0.04, nx: 0, ny: 0, mat: null });
  for (const [px, py] of starPoints(435.5, 256.4, 6, 3, 0.8)) pb.put(Math.floor(px), Math.floor(py), R.cream[5]);  // its icing
  // three little landscapes pinned to the wall on the left: sky, a low sun, two ridges
  for (const [ux, uy, c, m] of [[80, 58, 'navy', 7], [97, 54, 'orange', 4], [114, 60, 'cloth', 10]]) {
    const x = P(ux), y = P(uy);
    boxPx(pb, x, y, 20, 24, R.cream, 4, Z.sill);
    pb.brush({ z: Z.sill - 0.03, nx: 0, ny: 0, mat: null }).rect(x + 3, y + 3, 14, 14, R[c][3]).rect(x + 3, y + 3, 14, 5, R[c][2]).rect(x + 18 - m, y + 6, 2, 2, R.cream[5]);
    pb.poly([[x + 3, y + 17], [x + 3, y + 12], [x + 3 + m, y + 8], [x + 17, y + 13], [x + 17, y + 17]], R.navy[2]).poly([[x + 3, y + 17], [x + 3, y + 15], [x + 11, y + 12], [x + 17, y + 15], [x + 17, y + 17]], R.navy[1]);
    pb.rect(x + 9, y - 2, 3, 3, R.metal[6]).rect(x + 9, y, 3, 1, R.metal[3]);
  }
  // mandarins, one of them opened
  for (const [x, y, r] of [[357, 161, 6], [369, 163, 6.5]]) {
    surf(pb, ellS(x, y, r, r * 0.88), round({ of: 'sphere', bands: 4 }), R.orange, 3, Z.front, { light: { gloss: 0.25 } });
    const X = P(x), Y = P(y - r * 0.68);
    pb.brush({ z: Z.front - 0.02, nx: 0, ny: -0.5, occ: 0, emis: 0, mat: null }).rect(X, Y, 2, 1, R.wood[1]).rect(X - 1, Y + 1, 1, 1, R.green[3]).rect(X + 2, Y + 1, 1, 1, R.green[3]);
    pb.brush({ nx: 0, ny: 0 }); for (const [dx, dy] of [[-4, 6], [1, 8], [4, 5], [-1, 4], [-5, 9], [5, 9]]) pb.put(X + dx, Y + dy, R.orange[2]);  // pores
  }
  for (const [a, b] of [[-7, 0], [6, -1], [-3, 3], [4, 3]]) {
    surf(pb, ellS(348 + a * 0.7, 171 + b * 0.6, 4, 2), formFlat(), R.orange, 4, Z.front); surf(pb, ellS(348 + a * 0.7, 170.6 + b * 0.6, 3, 1.2), formFlat(), R.orange, 5, Z.front - 0.002);
  }
  surf(pb, ellS(348, 169, 5, 3.4), round({ of: 'sphere' }), R.orange, 5, Z.front - 0.006, { pattern: (F) => { const d = F.x - 522, c = Math.abs(d) - (F.y - 249) * 0.3; return d === 0 || (c > 3 && c < 4.2) ? -2 : 0; } });
}

/** The string of lights over the window: where each bulb hangs (px) and the wire between the hooks. */
export const STRING = [];
function string(pb) {
  const hooks = [[186, 11], [230, 12], [275, 11], [320, 12], [364, 11]];
  let k = 0;
  for (let h = 0; h < 4; h++) {
    const [x0, y0] = scaled(hooks)[h], [x1, y1] = scaled(hooks)[h + 1], sag = [15, 12, 13.5, 15][h];
    const at = (x) => { const t = (x - x0) / (x1 - x0); return Math.round(y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)); };
    pb.brush({ z: 0.5, occ: 0, emis: 0, nx: 0, ny: 0, mat: null, ztest: true });
    for (let x = Math.ceil(x0); x <= x1; x++) for (let y = Math.min(at(x), at(x + 1)); y <= at(x); y++) pb.put(x, y, R.metal[(x >> 1) % 2 ? 0 : 1]);
    for (let j = 0; j < 4; j++, k++) {
      const x = P(hooks[h][0] + 6 + j * 11), y = at(x);
      pb.rect(x, y + 1, 3, 2, R.metal[3]).rect(x, y + 1, 3, 1, R.metal[4]);
      STRING.push({ x, y: y + 3, c: k % 7 === 4 ? 'blue' : k % 2 ? 'snow' : 'warm', g: k % 4 });
    }
  }
}

// ---- shadows and the fall into the dark ------------------------------------------------------------------------------

/** Shadows as occlusion, never as paint. Each is the thing's own footprint pushed away from the light and nothing else,
 *  so the lit side and the top of a thing never get a dark line: [x0, x1, back, foot, height, round?], units. */
const FOOT = [[154, 172, 148, 153, 26], [141, 159, 158, 163, 11], [172, 193, 163, 168, 13], [207, 231, 149, 156, 5, 1], [264, 338, 156, 161, 4],
  [334, 346, 152, 157, 15, 1], [375, 415, 145, 150, 18], [358, 370, 133, 138, 17, 1], [352, 362, 159, 166, 9, 1], [363.5, 374.5, 161, 168.4, 10, 1], [342, 354, 169, 173, 3, 1],
  [188, 242, 172, 178, 2], [272, 308, 168, 177.6, 3, 1], [75, 125, 132, 135.6, 24]];
/** What hangs on the wall or stands against it: [x0, y0, x1, y1, reach], units. */
const HUNG = [[379, 36, 415, 74, 4], [81, 59, 92, 73, 1.6], [98, 55, 109, 69, 1.6], [115, 61, 126, 75, 1.6], [433, 88, 481, 91, 2.5], [437, 76, 475, 88, 2], [75, 102, 124, 126, 3], [357, 106, 370, 126, 3]];

function castShadows(pb) {
  const [lx, ly] = DAY ? [275, 118] : LAMP.foot, zDesk = Math.round(Z.desk * 255), zWall = Math.round(Z.wall * 255);
  const steps = DAY ? [[1, 45], [0.6, 80], [0.25, 120]] : [[1, 80], [0.7, 140], [0.3, 200]];  // by day soft
  const push = (x0, y0, x1, y1, ux, uy, len, oval, on, k = 1) => {
    for (const [share, ao] of steps) for (let s = 0; s <= len * share; s += 0.5) {
      const ox = ux * s, oy = uy * s, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      for (let y = Math.ceil(y0 + oy); y < y1 + oy; y++) for (let x = Math.ceil(x0 + ox); x < x1 + ox; x++) {
        if (oval && ((x + 0.5 - cx - ox) / (x1 - x0) * 2) ** 2 + ((y + 0.5 - cy - oy) / (y1 - y0) * 2) ** 2 > 1) continue;
        if (on(pb.zAt(x, y))) pb.setAo(x, y, Math.round(ao * k), true);
      }
    }
  };
  for (const [x0, x1, back, foot, h, oval] of FOOT) {
    const dx = (x0 + x1) / 2 - lx, dy = (foot - ly) * 1.8, d = Math.hypot(dx, dy) || 1, len = Math.min(34, 2 + h * d / 62);
    push(x0 * K, back * K, x1 * K, foot * K, dx / d, dy / d * 0.55, len * K, oval, (z) => Math.abs(z - zDesk) < 9);
  }
  const [wx, wy] = DAY ? [275, 62] : [LAMP.x, LAMP.y];
  for (const [x0, y0, x1, y1, len] of HUNG) {
    const dx = (x0 + x1) / 2 - wx, dy = (y0 + y1) / 2 - wy, d = Math.hypot(dx, dy);
    push(x0 * K, y0 * K, x1 * K, y1 * K, dx / d, dy / d, len * K, 0, (z) => z >= zWall - 3, 0.8);
  }
}

/** The morning sun through the panes, low from the right behind the houses: baked as each px's own light (emissive),
 *  so the wood, the paper and the fruit keep their colour in it. The bars of the window and everything that stands in
 *  the beam leave their shadow. A point is x, its depth u on the desk (0 at the back, 1 at the front) and its height,
 *  all in units. */
const BEAM = { side: 62, drop: 84 };
const STANDING = [[128, 44, 198, 148], [138, 145, 163, 164], [169, 148, 198, 169], [205, 66, 270, 154], [269, 104, 333, 147],
  [332, 140, 352, 157], [356, 102, 372, 138], [372, 110, 418, 150], [350, 154, 376, 169]];  // x0, y0, x1, foot
const LYING = [[186, 163, 244, 179], [270, 164, 310, 179]];  // the notebook, the plate
const depthOf = (y) => (y - DESK.back) / (DESK.front - DESK.back);

function sunAt(pb, x, u, up) {
  const wx = x + BEAM.side * u, wh = up + BEAM.drop * u, dx = wx - WIN.x, wy = WIN.y + WIN.h - wh;
  if (!((dx >= 3 && dx < 65) || (dx >= 73 && dx < 135)) || wy < WIN.y + 3 || wy >= WIN.y + WIN.h - 4 || (wy >= WIN.y + 27 && wy < WIN.y + 29)) return 0;
  for (const [x0, y0, x1, foot] of STANDING) {
    const d = u - depthOf(foot);
    if (d < 0.03) continue;
    const px = x + BEAM.side * d, py = foot - 1 - up - BEAM.drop * d;
    if (px >= x0 && px < x1 && py >= y0 && py < foot && pb.zAt(Math.floor(px * K), Math.floor(py * K)) < Math.round(Z.back * 255) + 1) return 0;
  }
  return 1;
}

function sunlight(pb) {
  const zDesk = Math.round(Z.desk * 255), zCloth = Math.round(Z.cloth * 255), hits = [];
  const inside = ([x0, y0, x1, y1], x, y) => x >= x0 && x < x1 && y >= y0 && y < y1;
  for (let py = 0; py < P(DESK.front); py++) for (let px = 0; px < W; px++) {
    const i = (py * W + px) * 4, z = pb.aux[i], ny = (pb.aux[i + 3] - 128) / 127, x = (px + 0.5) / K, y = (py + 0.5) / K;
    if (!z) continue;
    let k = 0;
    const wood = Math.abs(z - zDesk) < 3;  // paper and china are pale already: a little sun, or the pen and the lines burn out
    if (y >= DESK.back && (wood || LYING.some((b) => inside(b, x, y)))) {
      for (const o of [-0.75, -0.25, 0.25, 0.75]) k += (wood ? 0.25 : 0.05) * sunAt(pb, x + o, depthOf(y), 0);
    } else if (z === zCloth && y > 10) {  // the curtains let the morning through, most beside the glass
      const near = 1 - clamp(Math.min(Math.abs(x - 200), Math.abs(x - 350)) / 24);
      k = 0.12 + 0.22 * Math.round(near * 4) / 4;
    } else if (y > WIN.y + WIN.h && y < WIN.y + WIN.h + 7.4 && x > WIN.x - 13 && x < WIN.x + WIN.w + 13 && z > zDesk) k = sunAt(pb, x, 0.06, 0);  // the sill
    else if (ny < -0.3) {
      const b = STANDING.find((s) => inside(s, x, y));
      if (b) k = 0.4 * sunAt(pb, x, depthOf(b[3]), b[3] - y);
    }
    if (k) hits.push(i, k);
  }
  for (let n = 0; n < hits.length; n += 2) {
    const i = hits[n], k = hits[n + 1];
    pb.aux[i + 1] = Math.round(210 * k);
    for (let c = 0; c < 3; c++) pb.albedo[i + c] = Math.round(pb.albedo[i + c] * (1 - k * 0.5 * (1 - SUN[c])));
  }
}

/** How much of the room is left at a px, 0 at the rim of the frame to 1. */
const S = (v) => v * v * (3 - 2 * v);
function room(x, y) {
  const n = (rnd(x >> 2, y >> 2, 31) - 0.5) * 0.05;
  return S(clamp((Math.min(x, W - 1 - x) - 3) / 217 + n)) * S(clamp((y - 1) / 17 + n)) * S(clamp((H - 1 - y) / 17 + n));
}

/** The morning mist over the rim, as boxes [x, y, w, h, share]: the page's colour is laid over the lit frame in 16 steps. */
export function mist() {
  const boxes = [];
  let above = new Map();
  for (let y = 0; y < H; y++) {
    const row = new Map();
    for (let x = 0, x0 = 0, was = -1; x <= W; x++) {
      const v = x < W ? Math.round((1 - room(x, y)) * 16) : -1;
      if (v === was) continue;
      if (was > 0) {
        const key = `${x0},${x},${was}`, b = above.get(key) ?? [x0, y, x - x0, 0, was / 16];
        if (!b[3]++) boxes.push(b);
        row.set(key, b);
      }
      x0 = x; was = v;
    }
    above = row;
  }
  return boxes;
}

/** The rim of the frame sinks to the page's colour: albedo goes to black, the env's toe does the rest. */
function sink(pb) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (!pb.aux[i]) continue;
    const k = room(x, y);
    if (k < 1) for (let c = 0; c < 3; c++) pb.albedo[i + c] = Math.round(pb.albedo[i + c] * k);
  }
}

/** @param {PixelBuf} pb */
export function paintRoom(pb) {
  BULBS.length = STRING.length = 0;
  wall(pb); windowFrame(pb); curtains(pb); desk(pb);
  player(pb); books(pb); tree(pb);
  gift(pb, 140, 164, 17, 11, 4, R.red, R.cream); gift(pb, 171, 169, 20, 12, 5, R.green, R.red);
  lamp(pb); laptop(pb); mug(pb); small(pb); string(pb);
  castShadows(pb);  // and no bakeOcclusion: it draws a dark ring round every thing
  if (DAY) sunlight(pb); else sink(pb);
}
