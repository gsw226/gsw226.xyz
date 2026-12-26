// Everything that stands still, painted once as unlit material (the engine lights it).
import { PixelBuf, paintSurface, shapeRect, shapePoly, shapeEllipse, shapeProfile, shapeCurve, formFlat, formPlane, formRound,
  formBevel, formRidged, patternOf, patternSum, bakeOcclusion, hash2 } from './engine/pixelcore.js';
import { R, SKY, OUT, BULB, SCREEN, GLOW, SNOW, SUN, DAY } from './colors.js';

export const W = 560, H = 200;
// depths, far to near
const Z = { wall: 0.56, frame: 0.55, cloth: 0.54, sill: 0.53, desk: 0.525, back: 0.5, mid: 0.47, front: 0.44, top: 0.41 };
/** The window's opening, the desk's back and front edge. */
export const WIN = { x: 206, y: 20, w: 138, h: 84 }, DESK = { back: 126, front: 182 };
export const LAMP = { x: 252, y: 97, foot: [252, 152] };
export const CD = { x: 397, y: 54, r: 14 }, MUG = { x: 340, top: 141 }, CURSOR = { x: 293, y: 134 };
const rnd = (a, b = 0, s = 1) => hash2(a, b, s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ---- outside ---------------------------------------------------------------------------------------------------------

export function paintSky(pb) {
  pb.brush({ z: 0.98, occ: 0, emis: 0 });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = clamp((y - 14) / 78) * 5 + (rnd(x >> 3, y >> 1, 5) - 0.5) * 0.7;
    pb.put(x, y, SKY[Math.round(clamp(v, 0, 5))]);
  }
}

const UNLIT = { unlit: true };

/** Apartment blocks far off: two tones, snow on the roof line, a few windows lit. */
export function paintBlocks(pb) {
  pb.brush({ z: 0.9, occ: 0, emis: 0, mat: UNLIT });
  const rows = [[200, 24, 66], [225, 15, 74], [243, 26, 61], [276, 20, 70], [297, 28, 58], [328, 22, 67]];
  rows.forEach(([x, w, y], i) => {
    pb.rect(x, y, w, H - y, OUT[1]).rect(x, y, 3, H - y, OUT[0]).rect(x, y, w, 1, OUT[3]);
    pb.rect(x + 6 + (i * 5) % 9, y - 4, 5, 4, OUT[1]).rect(x + 6 + (i * 5) % 9, y - 5, 5, 1, OUT[3]);
    for (let j = 0; j < 7; j++) for (let k = 0; k * 5 + 5 < w - 3; k++) {
      const lit = rnd(i * 31 + k, j, 9) > 0.87;
      pb.rect(x + 5 + k * 5, y + 5 + j * 6, 2, 3, lit && !DAY ? (rnd(k, j, 3) > 0.4 ? BULB.warm[2] : BULB.warm[1]) : OUT[2]);
    }
  });
}

/** Gabled roofs close by, thick with snow. */
export function paintRoofs(pb) {
  pb.brush({ z: 0.75, occ: 0, emis: 0, mat: UNLIT });
  const houses = [[214, 46, 78], [262, 40, 84], [309, 58, 76]];
  houses.forEach(([cx, half, top], i) => {
    for (let x = cx - half; x <= cx + half; x++) {
      const y = top + Math.round(Math.abs(x - cx) * 0.42), th = 4 + Math.round(rnd(x >> 2, i, 2) * 1.6);
      pb.rect(x, y, 1, H - y, OUT[2]);
      pb.rect(x, y, 1, th, x < cx ? OUT[4] : OUT[5]);
      pb.rect(x, y, 1, 1, OUT[6]);
      if (x % 7 === 0) pb.rect(x, y + th, 1, 2, OUT[4]);
    }
    const s = i === 1 ? -1 : 1, x = cx + s * 13;
    pb.rect(x, top - 6, 7, 14, OUT[1]).rect(x + 5, top - 6, 2, 14, OUT[2]).rect(x - 1, top - 8, 9, 3, OUT[5]).rect(x, top - 9, 7, 1, OUT[6]);
    const [pane, glass] = DAY ? [0x7d95b8, 0x647da3] : [BULB.warm[1], GLOW];
    pb.rect(cx - 4, top + 13, 8, 8, pane).rect(cx - 3, top + 14, 6, 6, glass).rect(cx, top + 13, 1, 8, OUT[1]).rect(cx - 4, top + 16, 8, 1, OUT[1]);
  });
}

// ---- the room --------------------------------------------------------------------------------------------------------

const round = (o) => (s) => formRound({ ...o, box: [s.x, s.y, s.w, s.h] });  // a round form fills its own shape
const surf = (pb, shape, form, ramp, body, z, more = {}) => paintSurface(pb, shape, typeof form === 'function' ? form(shape) : form, { ramp, body, occ: 0, ...more }, { z });
const box = (pb, x, y, w, h, ramp, body, z, more) => { const s = shapeRect(x, y, w, h); return surf(pb, s, formBevel(s, { width: 1 }), ramp, body, z, more); };

function wall(pb) {
  const hole = (x, y) => x >= WIN.x && x < WIN.x + WIN.w && y >= WIN.y && y < WIN.y + WIN.h;
  const s = shapeRect(0, 0, W, DESK.back + 2);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < W; x++) if (hole(x, y)) s.m[y * W + x] = 0;
  surf(pb, s, formRidged(formFlat(), { along: 'v', period: 15, profile: 'round' }), R.wall, 3, Z.wall, { wear: 0.12, vary: 0.25,
    pattern: patternSum(patternOf('boards', { cell: [400, 15], along: 'v' }), patternOf('streaks', { cell: 5, along: 'v', amount: 0.12 })) });
  // a thin rail along the top of the boards
  box(pb, 0, 118, W, 4, R.wall, 4, Z.wall - 0.004);
}

function windowFrame(pb) {
  const { x, y, w, h } = WIN, grain = { pattern: patternOf('streaks', { cell: 3, along: 'u', amount: 0.2 }) }, up = { pattern: patternOf('streaks', { cell: 3, along: 'v', amount: 0.2 }) };
  box(pb, x - 7, y - 7, w + 14, 7, R.frame, 3, Z.frame, grain);
  box(pb, x - 7, y, 7, h, R.frame, 3, Z.frame, up); box(pb, x + w, y, 7, h, R.frame, 3, Z.frame, up);
  // sashes, one step in
  for (const sx of [x, x + 70]) {
    box(pb, sx, y, 68, 3, R.frame, 2, Z.frame + 0.005, grain); box(pb, sx, y + h - 4, 68, 4, R.frame, 2, Z.frame + 0.005, grain);
    box(pb, sx, y, 3, h, R.frame, 2, Z.frame + 0.005, up); box(pb, sx + 65, y, 3, h, R.frame, 2, Z.frame + 0.005, up);
    box(pb, sx + 3, y + 27, 62, 2, R.frame, 2, Z.frame + 0.005, grain);
  }
  box(pb, x + 66, y, 6, h, R.frame, 3, Z.frame, up);
  box(pb, x + 71, y + 46, 2, 7, R.metal, 5, Z.frame - 0.01);  // the latch
  // snow settled on the outer ledges, and frost in the corners of the panes
  pb.brush({ z: 0.565, occ: 0, emis: 0, mat: UNLIT });
  for (const sx of [x + 3, x + 73]) for (let i = 0; i < 62; i++) {
    const e = Math.min(i, 61 - i), d = 2 + Math.round(2.6 * Math.exp(-e / 9) + 1.5 * rnd(i >> 2, sx, 4));
    pb.rect(sx + i, y + h - 4 - d, 1, d, OUT[5]).rect(sx + i, y + h - 4 - d, 1, 1, OUT[6]);
    const t = Math.round(1.6 * Math.exp(-e / 7) + rnd(i >> 2, sx, 6));
    if (t) pb.rect(sx + i, y + 27 - t, 1, t, t > 1 ? OUT[6] : OUT[5]);
    const f = Math.round(7 * Math.exp(-e / 4) * (0.6 + 0.4 * rnd(i, sx, 8)));
    for (let k = 0; k < f; k++) if ((i + k) % 2 === 0 || k < f - 3) pb.put(sx + i, y + 3 + k, OUT[3]);
  }
  const sill = shapeRect(x - 13, y + h + 1, w + 26, 6);
  surf(pb, sill, formPlane({ pitch: 55 }), R.frame, 4, Z.sill, grain);
  box(pb, x - 13, y + h + 6, w + 26, 4, R.frame, 3, Z.sill - 0.004, grain);
}

function curtains(pb) {
  box(pb, 172, 7, 208, 2, R.metal, 3, Z.cloth - 0.01);
  for (const cx of [171, 380]) surf(pb, shapeEllipse(cx, 8, 3, 3), round({ of: 'sphere' }), R.metal, 4, Z.cloth - 0.012);
  // gathered to the outer side, tied at two thirds
  const drape = (side, x0) => {
    const edge = (t) => (t < 0.66 ? 25 - 12 * Math.pow(t / 0.66, 1.7) : 13 + 7 * Math.sqrt((t - 0.66) / 0.34)), pts = [];
    for (let i = 0; i <= 24; i++) pts.push([x0 + side * edge(i / 24), 9 + i * 4.7]);
    pts.push([x0, 9 + 24 * 4.7], [x0, 9]);
    const s = shapePoly(pts);
    surf(pb, s, formFlat(), R.cloth, 3, Z.cloth, { pattern: (F) => {
      const t = (F.y - 9) / 113, u = Math.abs(F.x + 0.5 - x0) / edge(clamp(t)), f = u * 4.5 % 1;
      return f < 0.18 ? -2 : f < 0.4 ? -1 : f > 0.62 && f < 0.86 ? 1 : 0;
    } });
    for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) if (s.m[(y - s.y) * s.w + x - s.x]) {
      const f = Math.abs(x + 0.5 - x0) / edge(clamp((y - 9) / 113)) * 4.5 % 1;
      pb.setNormal(x, y, side * (f < 0.4 ? -0.6 : 0.5), 0);
    }
    const tx = side > 0 ? x0 - 1 : x0 - 14;
    box(pb, tx, 82, 15, 4, R.frame, 4, Z.cloth - 0.01);
  };
  drape(1, 177); drape(-1, 374);
}

function desk(pb) {
  const s = shapeRect(0, DESK.back, W, DESK.front - DESK.back);
  surf(pb, s, formPlane({ origin: [280, DESK.front], pitch: 58, horizon: 10 }), R.wood, 3, Z.desk, { wear: 0.2, vary: 0.35, light: { gloss: 0.12 },
    pattern: patternSum(patternOf('boards', { cell: [190, 24], along: 'u' }), patternOf('streaks', { cell: 4, along: 'u', amount: 0.3 })) });
  box(pb, 0, DESK.front, W, 5, R.wood, 4, Z.mid, { pattern: patternOf('streaks', { cell: 3, along: 'u', amount: 0.25 }) });
  surf(pb, shapeRect(0, DESK.front + 5, W, H - DESK.front - 5), formFlat(), R.wood, 2, Z.mid + 0.01);
  for (const x of [150, 236, 322]) {
    box(pb, x, DESK.front + 7, 82, 14, R.wood, 4, Z.mid, { pattern: patternOf('streaks', { cell: 3, along: 'u', amount: 0.25 }) });
    surf(pb, shapeEllipse(x + 41, DESK.front + 12, 3, 2), round({ of: 'sphere' }), R.metal, 4, Z.front);
  }
}

// ---- things on the desk ----------------------------------------------------------------------------------------------

export const BULBS = [];  // tree bulbs { x, y, c, g }
const TREE = { x: 163, top: 50, foot: 141 };

function tree(pb) {
  const { x: cx, top, foot } = TREE;
  // a small wooden tub
  surf(pb, shapeProfile(cx, foot - 2, 14, (t) => 11 - 2.5 * t), round({ of: 'cylinder' }), R.frame, 4, Z.mid);
  box(pb, cx - 10, foot + 3, 20, 2, R.wood, 1, Z.mid - 0.02);
  box(pb, cx - 2, foot - 12, 4, 12, R.wood, 1, Z.mid);
  // needles: tiers of drooping strokes, the lower tier first, each lighter at its tips
  const tiers = 9;
  for (let t = tiers - 1; t >= 0; t--) {
    const y0 = top + 4 + t * 8.1, half = 5 + t * 2.75, drop = 9 + t * 0.7, n = 16 + t * 7;
    for (let layer = 0; layer < 3; layer++) for (let i = 0; i < n; i++) {
      const u = ((i + rnd(i, t * 3 + layer, 11)) / n) * 2 - 1, reach = (0.72 + 0.14 * layer) * (0.86 + 0.26 * rnd(i, t + layer * 20, 12));
      const ex = cx + u * half * reach, ey = y0 + drop * (0.55 + 0.45 * Math.sqrt(1 - u * u * 0.75)) * reach + Math.abs(u) * 2;
      const sx = cx + u * half * 0.35, sy = y0 + 1;
      const tone = clamp(1 + layer + (rnd(i, t, 13) > 0.72 ? 1 : 0) + (u > 0.3 ? 1 : u < -0.5 ? -1 : 0), 0, 5);
      pb.brush({ z: Z.mid - 0.012 - (tiers - t) * 0.001, occ: 0, emis: 0, mat: null, nx: clamp(u * 1.1, -0.9, 0.9), ny: -0.25 + 0.3 * (layer === 0), ztest: false });
      const mx = sx + (ex - sx) * 0.45, my = sy + (ey - sy) * 0.45;
      pb.line(mx, my, ex, ey, R.green[tone], layer === 0 ? 2 : 1);
      if (layer === 2) pb.put(Math.round(ex), Math.round(ey), R.green[clamp(tone + 1, 0, 6)]);
    }
  }
  // a strand of beads winding down, then balls, then the bulbs' places
  const put = (x, y, ramp, r) => { pb.brush({ ztest: true }); surf(pb, shapeEllipse(x, y, r, r), round({ of: 'sphere', bands: 3 }), ramp, 3, 0.43); };
  for (let k = 0; k < 4; k++) {
    const y = top + 21 + k * 18, half = 7 + k * 6;
    for (let i = -half; i <= half; i += 2) pb.brush({ z: 0.44, nx: 0, ny: 0, emis: 0, ztest: true }).put(Math.round(cx + i), Math.round(y + 5 * (1 - (i / half) ** 2) + i * 0.12), R.cream[(i + half) % 4 ? 3 : 5]);
  }
  const balls = [[-5, 25, 'red'], [6, 34, 'cream'], [-12, 47, 'red'], [3, 51, 'red'], [15, 55, 'cream'], [-19, 69, 'cream'], [-6, 65, 'orange'], [11, 72, 'red'], [22, 76, 'red'], [-13, 83, 'red'], [2, 82, 'cream']];
  for (const [dx, dy, c] of balls) { put(cx + dx + 0.5, top + dy + 0.5, R[c], 2.6); pb.brush({ z: 0.41, nx: 0, ny: 0 }).put(cx + dx + 1, top + dy - 1, R[c][5]); pb.brush({ z: 0.43 }).put(cx + dx, top + dy - 3, R.metal[4]); }
  const spots = [[1, 16], [-4, 34], [8, 26], [-9, 39], [10, 45], [-3, 45], [17, 65], [-14, 58], [4, 60], [-22, 77], [-3, 74], [16, 82], [24, 69], [-9, 76], [8, 79], [-21, 83]];
  spots.forEach(([dx, dy], i) => BULBS.push({ x: cx + dx, y: top + dy, c: i % 8 === 3 ? 'blue' : i % 3 === 1 ? 'red' : 'warm', g: i % 4 }));
  // the star
  const sy = top - 1, star = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.8 : 7; star.push([cx + 0.5 + Math.cos(a) * r, sy + Math.sin(a) * r]); }
  pb.brush({ z: 0.42, emis: DAY ? 0 : 100, nx: 0, ny: 0, mat: null, ztest: true }).poly(star, DAY ? R.orange[3] : BULB.warm[2]);
  pb.rect(cx - 1, sy - 2, 3, 3, DAY ? R.orange[4] : BULB.warm[3]);
  pb.brush({ emis: 0 });
}

function gift(pb, x, y, w, h, d, paper, ribbon) {
  surf(pb, shapePoly([[x, y - h], [x + 4, y - h - d], [x + w + 4 - 1, y - h - d], [x + w, y - h]]), formPlane({ pitch: 60 }), paper, 4, Z.front);
  box(pb, x, y - h, w, h, paper, 3, Z.front - 0.004, { pattern: (F) => ((F.x - x) % 6 === 2 && (F.y - y + 60) % 6 === 2) || ((F.x - x) % 6 === 5 && (F.y - y + 60) % 6 === 5) ? 1 : 0 });
  surf(pb, shapePoly([[x + w - 1, y - 1], [x + w - 1, y - h], [x + w + 3, y - h - d], [x + w + 3, y - d]]), formPlane({ yaw: -50 }), paper, 2, Z.front - 0.002);
  const m = x + (w >> 1) - 1;
  box(pb, m, y - h, 3, h, ribbon, 4, Z.front - 0.01);
  surf(pb, shapePoly([[m, y - h], [m + 4, y - h - d], [m + 7, y - h - d], [m + 3, y - h]]), formFlat(), ribbon, 5, Z.front - 0.01);
  // the bow
  const bx = m + 3, by = y - h - 2;
  for (const s of [-1, 1]) {
    // a loop that lies over, its inside dark, and a tail
    pb.brush({ z: Z.top, nx: s * 0.3, ny: -0.3, occ: 0, emis: 0, mat: null }).line(bx + 0.5 + s * 2, by + 1, bx + 0.5 + s * 5, by + 4, ribbon[3], 2);
    surf(pb, shapeEllipse(bx + 0.5 + s * 4, by - 0.5, 3.5, 2.5), formFlat(), ribbon, 4, Z.top - 0.002);
    pb.brush({ z: Z.top - 0.004, nx: 0, ny: 0 }).rect(bx + (s > 0 ? 3 : -5), by - 1, 3, 1, ribbon[1]);
  }
  pb.brush({ z: Z.top - 0.006 }).rect(bx - 1, by - 2, 3, 4, ribbon[5]);
}

function lamp(pb) {
  const M = DAY ? R.metal.map((_, i) => R.metal[Math.max(0, i - 2)]) : R.metal;  // by day it stands against the light
  surf(pb, shapeEllipse(219, 153, 13, 4), round({ of: 'dome' }), M, 3, Z.mid);
  surf(pb, shapeEllipse(219, 150, 11, 3.4), round({ of: 'dome' }), M, 4, Z.mid - 0.004);
  const arm = (a, b, w, z) => { const s = shapeCurve([a, b], { width: w }); surf(pb, s, formBevel(s, { profile: 'ridge' }), M, 4, z); };
  arm([219, 150], [208, 112], 3, Z.mid - 0.008); arm([222, 148], [212, 113], 1.4, Z.mid - 0.006);
  arm([209, 112], [243, 76], 3, Z.mid - 0.01); arm([213, 115], [245, 82], 1.4, Z.mid - 0.008);
  for (const [x, y, r] of [[209, 112, 4], [219, 149, 3], [244, 77, 3]]) surf(pb, shapeEllipse(x, y, r, r), round({ of: 'sphere' }), M, 5, Z.mid - 0.014);
  // the shade: a bell, open below, its rim an ellipse where the bulb shows
  const s = shapeProfile(LAMP.x, 71, 22, (t) => 4 + 13 * Math.pow(t, 0.75));
  surf(pb, s, round({ of: 'cone', light: [0.4, 1] }), R.cream, DAY ? 2 : 3, Z.front, { emis: DAY ? 0 : 22, pattern: (F) => (F.y < 74 ? -2 : F.y < 79 ? -1 : 0) });
  box(pb, LAMP.x - 3, 67, 6, 5, M, 4, Z.front - 0.02);
  // by day the bulb is off: the inside of the shade is in its own shadow
  pb.brush({ z: Z.front - 0.006, emis: DAY ? 0 : 105, nx: 0, ny: 0, mat: null });
  pb.ellipse(LAMP.x, 93, 17, 3.2, DAY ? R.cream[1] : BULB.warm[2]);
  pb.brush({ emis: DAY ? 0 : 100, z: Z.front - 0.008 }).ellipse(LAMP.x, 94, 8, 2, DAY ? R.cream[3] : BULB.warm[3]);
  pb.brush({ emis: 0, z: Z.front - 0.01 });
  for (let x = -17; x < 17; x++) { const y = Math.round(93 - 3.2 * Math.sqrt(1 - (x / 17.2) ** 2)); pb.put(LAMP.x + x, y, R.cream[5]); }
}

function laptop(pb) {
  const M = R.metal, x = 270, y = 105, w = 62, h = 41;
  box(pb, x, y, w, h, M, 4, Z.mid);
  pb.brush({ z: Z.mid - 0.004, emis: 0, nx: 0, ny: 0, mat: null }).rect(x + 2, y + 2, w - 4, h - 5, 0x10182c);
  const sx = x + 3, sy = y + 3, sw = w - 6, sh = h - 7;
  pb.brush({ z: Z.mid - 0.006, emis: 0, mat: UNLIT }).rect(sx, sy, sw, sh, SCREEN[0]);
  pb.rect(sx, sy, sw, 3, SCREEN[1]).rect(sx, sy + 3, 9, sh - 3, SCREEN[1]);
  for (let i = 0; i < 6; i++) pb.rect(sx + 2, sy + 6 + i * 4, [5, 4, 5, 3, 4, 3][i], 1, SCREEN[i === 2 ? 4 : 2]);
  // lines of an editor, as plain bars
  const lines = [[0, [9, 4], [14, 5]], [3, [11, 3], [6, 5]], [3, [5, 6], [12, 4], [4, 2]], [6, [14, 5]], [6, [6, 3], [8, 4]], [3, [4, 6]], [0, [7, 4], [10, 5]], [3, [3, 3]]];
  lines.forEach(([ind, ...runs], i) => { let px = sx + 12 + ind; for (const [n, c] of runs) { pb.rect(px, sy + 6 + i * 3, n, 1 + (i % 9 === 9), SCREEN[c]); px += n + 2; } });
  pb.brush({ emis: 0, mat: null });
  // the deck
  const deck = shapePoly([[x - 1, y + h], [x + w + 1, y + h], [x + w + 8, y + h + 14], [x - 8, y + h + 14]]);
  surf(pb, deck, formPlane({ pitch: 62 }), M, 4, Z.mid - 0.012);
  for (let r = 0; r < 4; r++) {
    const ky = y + h + 2 + r * 2, a = x + 3 - r, b = x + w - 3 + r;
    for (let k = a; k < b; k += 4) pb.brush({ z: Z.mid - 0.016, nx: 0, ny: -0.3 }).rect(k, ky, 3, 1, M[1]);
  }
  pb.rect(x + 21, y + h + 10, 20, 3, M[3]);
  box(pb, x - 8, y + h + 14, w + 16, 2, M, 5, Z.mid - 0.018);
}

function mug(pb) {
  const { x, top } = MUG;
  const ring = shapeCurve([[x + 6, top + 4], [x + 11, top + 4], [x + 11, top + 10], [x + 6, top + 11]], { width: 2 });
  surf(pb, ring, formFlat(), R.cream, 3, Z.front);
  surf(pb, shapeProfile(x, top, 16, (t) => (t > 0.9 ? 6 : 7)), round({ of: 'cylinder' }), R.cream, 4, Z.front - 0.004, { light: { gloss: 0.3 } });
  box(pb, x - 7, top + 7, 14, 3, R.navy, 3, Z.front - 0.008);
  surf(pb, shapeEllipse(x, top + 0.5, 7, 2.5), formFlat(), R.cream, 5, Z.front - 0.03);
  surf(pb, shapeEllipse(x, top + 1, 5.5, 1.6), formFlat(), R.wood, 1, Z.front - 0.034);
}

function player(pb) {
  const { x, y } = CD, s = shapeRect(x - 19, y - 19, 38, 40);
  for (const [cx, cy] of [[0, 0], [37, 0], [0, 39], [37, 39]]) s.m[cy * 38 + cx] = 0;
  surf(pb, s, formBevel(s, { width: 2, profile: 'round' }), R.metal, 6, Z.sill);
  surf(pb, shapeEllipse(x, y, 16, 16), formFlat(), R.metal, 2, Z.sill - 0.022);
  for (let i = 0; i < 6; i++) pb.brush({ z: Z.sill - 0.022, nx: 0, ny: 0 }).rect(x - 16 + i * 2, y + 18, 1, 1, R.metal[3]);
  // the pull cord and its knob
  pb.brush({ z: Z.sill - 0.01 }).rect(x, y + 21, 1, 24, R.cream[4]);
  surf(pb, shapeEllipse(x + 0.5, y + 47, 2.5, 3), round({ of: 'sphere' }), R.cream, 4, Z.sill - 0.012);
}

function books(pb) {
  // a lying stack on the right with a snow globe on it
  [[374, 150, 42, 7, 'navy', 3], [377, 143, 37, 6, 'cream', 4], [373, 137, 38, 6, 'frame', 3]].forEach(([x, y, w, h, c, b], i) => {
    box(pb, x, y - h, w, h, R[c], b, Z.mid - i * 0.002);
    box(pb, x + 2, y - h, 2, h, R[c], b + 1, Z.mid - 0.008); box(pb, x + w - 6, y - h, 2, h, R[c], b + 1, Z.mid - 0.008);
  });
  const gx = 391, gy = 119;
  surf(pb, shapeProfile(gx, 126, 5, (t) => 7 + t), round({ of: 'cylinder' }), R.wood, 3, Z.mid - 0.01);
  surf(pb, shapeEllipse(gx, gy, 8, 8), round({ of: 'sphere' }), R.navy, 3, Z.mid - 0.012, { light: { gloss: 0.5 } });
  pb.brush({ z: Z.mid - 0.05, emis: 0, nx: 0, ny: 0, mat: null }).line(gx - 6, gy - 1, gx - 3, gy - 6, R.navy[5]);
  pb.brush({ z: Z.mid - 0.04, nx: 0, ny: -0.4, mat: null }).ellipse(gx, gy + 5, 6, 2, R.metal[6]);
  pb.poly([[gx - 4, gy + 1], [gx, gy - 3], [gx + 4, gy + 1]], R.metal[7]); pb.rect(gx - 3, gy + 1, 6, 4, R.frame[3]);
  pb.brush({ emis: DAY ? 0 : 90 }).rect(gx - 1, gy + 2, 2, 2, DAY ? R.navy[2] : GLOW); pb.brush({ emis: 0 });
  for (const [dx, dy] of [[-5, -2], [3, -5], [-2, -6], [5, 0]]) pb.put(gx + dx, gy + dy, SNOW);
  // a cup of pencils behind the mug
  for (const [x, t, c] of [[359, 108, 'orange'], [362, 104, 'navy'], [365, 110, 'cream'], [368, 106, 'metal']]) { box(pb, x, t, 2, 24, R[c], 4, Z.back); pb.put(x, t - 1, R.wood[2]); }
  surf(pb, shapeProfile(364, 121, 17, () => 7), round({ of: 'cylinder' }), R.metal, 3, Z.back - 0.006, { pattern: patternOf('streaks', { cell: 2, along: 'v', amount: 0.2 }) });
  // a small shelf on the right wall, half in the dark: a jar, a box, two leaning books
  box(pb, 432, 88, 50, 3, R.frame, 3, Z.sill);
  for (const sx of [438, 473]) box(pb, sx, 91, 2, 6, R.metal, 3, Z.sill);
  surf(pb, shapeProfile(442, 75, 13, (t) => (t < 0.2 ? 4 : 5.5)), round({ of: 'cylinder' }), R.cream, 3, Z.sill - 0.01);
  box(pb, 451, 78, 11, 10, R.frame, 4, Z.sill - 0.01);
  box(pb, 464, 66, 5, 22, R.navy, 4, Z.sill - 0.01); box(pb, 469, 69, 6, 19, R.cream, 3, Z.sill - 0.01);
  // upright books at the far left, going into the dark
  let x = 74;
  ['navy', 'cream', 'frame', 'navy', 'wall', 'cream', 'navy'].forEach((c, i) => {
    const w = 6 + Math.round(rnd(i, 1, 21) * 3), h = 30 + Math.round(rnd(i, 2, 21) * 12);
    box(pb, x, 136 - h, w, h, R[c], 3, Z.back); box(pb, x, 136 - h + 5, w, 2, R[c], 4, Z.back - 0.004); x += w;
  });
}

function small(pb) {
  // an open notebook with a pen
  const L = shapePoly([[196, 163], [218, 163], [215, 176], [189, 176]]), Rr = shapePoly([[219, 163], [240, 163], [241, 176], [216, 176]]);
  surf(pb, shapePoly([[195, 164], [241, 164], [243, 178], [187, 178]]), formFlat(), R.navy, 2, Z.front + 0.004);
  surf(pb, L, formPlane({ pitch: 60, yaw: 12 }), R.cream, DAY ? 3 : 4, Z.front); surf(pb, Rr, formPlane({ pitch: 60, yaw: -12 }), R.cream, DAY ? 4 : 5, Z.front);
  pb.brush({ z: Z.front - 0.004, nx: 0, ny: 0 });
  for (let i = 0; i < 4; i++) { pb.rect(197 - i, 166 + i * 2, [16, 13, 17, 9][i], 1, R.cream[2]); if (i < 2) pb.rect(221, 166 + i * 2, [14, 10][i], 1, R.cream[3]); }
  const pen = shapeCurve([[226, 174], [243, 167]], { width: 2 });
  surf(pb, pen, formBevel(pen, { profile: 'ridge' }), R.metal, 5, Z.top);
  // a plate of cookies: a star, two rounds
  surf(pb, shapeEllipse(290, 172, 19, 6.5), formFlat(), R.navy, 3, Z.front); surf(pb, shapeEllipse(290, 171.5, 18, 5.6), formFlat(), R.cream, 6, Z.front - 0.004);
  surf(pb, shapeEllipse(290, 171.5, 14, 4), formFlat(), R.cream, 4, Z.front - 0.008);
  for (const [x, y] of [[280, 170], [300, 170]]) {
    surf(pb, shapeEllipse(x, y + 1, 5, 3), formFlat(), R.wood, 1, Z.top); surf(pb, shapeEllipse(x, y, 5, 3), formFlat(), R.wood, 4, Z.top - 0.006);
    pb.brush({ z: Z.top - 0.01, nx: 0, ny: 0, mat: null }).rect(x - 3, y - 1, 2, 1, R.wood[0]).rect(x + 1, y, 2, 1, R.wood[0]).rect(x, y - 2, 1, 1, R.wood[0]);
  }
  const st = (dy) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.8 : 6.2; return [290.5 + Math.cos(a) * r, 171 + dy + Math.sin(a) * r * 0.8]; });
  surf(pb, shapePoly(st(1)), formFlat(), R.wood, 1, Z.top - 0.014); surf(pb, shapePoly(st(0)), formFlat(), R.orange, 2, Z.top - 0.02);
  // three little landscapes pinned to the wall on the left
  for (const [x, y, c, m] of [[80, 58, 'navy', 5], [97, 54, 'orange', 3], [114, 60, 'cloth', 2]]) {
    box(pb, x, y, 13, 16, R.cream, 4, Z.sill);
    pb.brush({ z: Z.sill - 0.03, nx: 0, ny: 0, mat: null }).rect(x + 2, y + 2, 9, 9, R[c][3]).poly([[x + 2, y + 11], [x + 2, y + 7], [x + 2 + m, y + 5], [x + 11, y + 9], [x + 11, y + 11]], R.navy[1]).rect(x + 6, y - 1, 2, 2, R.metal[6]);
  }
  // mandarins, one of them opened
  for (const [x, y, r] of [[357, 161, 6], [369, 163, 6.5]]) {
    surf(pb, shapeEllipse(x, y, r, r * 0.88), round({ of: 'sphere' }), R.orange, 3, Z.front, { light: { gloss: 0.25 } });
    pb.brush({ z: Z.front - 0.01, nx: 0, ny: -0.5 }).rect(Math.round(x), Math.round(y - r * 0.7), 2, 1, R.wood[1]);
  }
  for (const [a, b] of [[-7, 0], [6, -1], [-3, 3], [4, 3]]) surf(pb, shapeEllipse(348 + a * 0.7, 171 + b * 0.6, 4, 2), formFlat(), R.orange, 4, Z.front);
  surf(pb, shapeEllipse(348, 169, 5, 3.4), round({ of: 'sphere' }), R.orange, 5, Z.front - 0.006, { pattern: (F) => (F.x % 3 === 0 ? -1 : 0) });
}

/** The string of lights over the window: where each bulb hangs and the wire between the hooks. */
export const STRING = [];
function string(pb) {
  const hooks = [[186, 11], [230, 12], [275, 11], [320, 12], [364, 11]];
  let k = 0;
  for (let h = 0; h < 4; h++) {
    const [x0, y0] = hooks[h], [x1, y1] = hooks[h + 1], sag = [10, 8, 9, 10][h];
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / (x1 - x0), y = Math.round(y0 + (y1 - y0) * t + sag * 4 * t * (1 - t));
      pb.brush({ z: 0.5, occ: 0, emis: 0, nx: 0, ny: 0, mat: null, ztest: true }).put(x, y, R.metal[2]);
      if ((x - x0) % 11 === 6) { pb.rect(x, y + 1, 2, 1, R.metal[3]); STRING.push({ x, y: y + 2, c: k % 7 === 4 ? 'blue' : k % 2 ? 'snow' : 'warm', g: k % 4 }); k++; }
    }
  }
}

// ---- shadows and the fall into the dark ------------------------------------------------------------------------------

/** A cast shadow on the desk, away from the lamp: [foot x0, x1, foot y, height]. Written as occlusion, never as paint. */
function castShadows(pb) {
  const [lx, ly] = DAY ? [275, 118] : LAMP.foot, [soft, core] = DAY ? [45, 95] : [90, 190],  // by day away from the window, soft
     zDesk = Math.round(Z.desk * 255);
  const things = [[153, 173, 153, 26], [140, 159, 163, 11], [172, 194, 168, 13], [207, 231, 155, 5], [262, 340, 161, 4], [333, 347, 157, 15], [374, 416, 150, 20], [357, 371, 138, 17], [351, 363, 166, 9], [363, 376, 168, 10], [187, 243, 178, 2], [276, 304, 175, 3]];
  for (const [x0, x1, y, h] of things) {
    const cx = (x0 + x1) / 2, d = Math.hypot(cx - lx, (y - ly) * 1.8) || 1, len = Math.min(34, 3 + h * d / 62), ux = (cx - lx) / d, uy = (y - ly) * 1.8 / d * 0.55;
    for (const [grow, ao] of [[3, soft], [0, core]]) {
      const L = len + grow, s = shapePoly([[x0 - grow, y - 1], [x1 + grow, y - 1], [x1 + ux * L, y + 2 + uy * L + grow / 2], [x0 + ux * L, y + 2 + uy * L + grow / 2]]);
      for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) if (s.m[j * s.w + i]) {
        const px = s.x + i, py = s.y + j;
        if (Math.abs(pb.zAt(px, py) - zDesk) < 9) pb.setAo(px, py, ao, true);
      }
    }
  }
}

/** The morning sun through the panes, low from the right behind the houses: baked as each px's own light (emissive),
 *  so the wood, the paper and the fruit keep their colour in it. The bars of the window and everything that stands in
 *  the beam leave their shadow. A point is x, its depth u on the desk (0 at the back, 1 at the front) and its height. */
const BEAM = { side: 62, drop: 84 };
const STANDING = [[128, 44, 198, 148], [138, 145, 163, 164], [169, 148, 198, 169], [205, 66, 270, 154], [269, 105, 333, 147],
  [332, 140, 352, 157], [356, 102, 372, 138], [372, 110, 418, 150], [350, 154, 376, 169]];  // x0, y0, x1, foot
const LYING = [[186, 163, 244, 179], [270, 164, 310, 179]];  // the notebook, the plate
const depthOf = (y) => (y - DESK.back) / (DESK.front - DESK.back);

function sunAt(pb, x, u, up) {
  const wx = x + BEAM.side * u, wh = up + BEAM.drop * u, dx = wx - WIN.x, wy = WIN.y + WIN.h - wh;
  if (!((dx >= 3 && dx < 65) || (dx >= 73 && dx < 135)) || wy < WIN.y + 3 || wy >= WIN.y + WIN.h - 4 || (wy >= WIN.y + 27 && wy < WIN.y + 29)) return 0;
  for (const [x0, y0, x1, foot] of STANDING) {
    const d = u - depthOf(foot);
    if (d < 0.03) continue;
    const px = Math.round(x + BEAM.side * d), py = Math.round(foot - 1 - up - BEAM.drop * d);
    if (px >= x0 && px < x1 && py >= y0 && py < foot && pb.zAt(px, py) < Math.round(Z.back * 255) + 1) return 0;
  }
  return 1;
}

function sunlight(pb) {
  const zDesk = Math.round(Z.desk * 255), zCloth = Math.round(Z.cloth * 255), hits = [];
  const inside = ([x0, y0, x1, y1], x, y) => x >= x0 && x < x1 && y >= y0 && y < y1;
  for (let y = 0; y < DESK.front; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, z = pb.aux[i], ny = (pb.aux[i + 3] - 128) / 127;
    if (!z) continue;
    let k = 0;
    const wood = Math.abs(z - zDesk) < 3;  // paper and china are pale already: a little sun, or the pen and the lines burn out
    if (y >= DESK.back && (wood || LYING.some((b) => inside(b, x, y)))) k = (wood ? 0.5 : 0.1) * (sunAt(pb, x - 0.7, depthOf(y), 0) + sunAt(pb, x + 0.7, depthOf(y), 0));
    else if (z === zCloth && y > 10) {  // the curtains let the morning through, most beside the glass
      const near = 1 - clamp(Math.min(Math.abs(x - 200), Math.abs(x - 350)) / 24);
      k = 0.12 + 0.22 * Math.round(near * 3) / 3;
    } else if (y > WIN.y + WIN.h && y < WIN.y + WIN.h + 7 && x > WIN.x - 13 && x < WIN.x + WIN.w + 13 && z > zDesk) k = sunAt(pb, x, 0.06, 0);  // the sill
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
  return S(clamp((Math.min(x, W - 1 - x) - 2) / 145 + n)) * S(clamp((y - 1) / 11 + n)) * S(clamp((H - 1 - y) / 11 + n));
}

/** The morning mist over the rim, as runs [x, y, w, share]: the page's colour is laid over the lit frame in 16 steps. */
export function mist() {
  const runs = [];
  for (let y = 0; y < H; y++) for (let x = 0, x0 = 0, was = -1; x <= W; x++) {
    const v = x < W ? Math.round((1 - room(x, y)) * 16) : -1;
    if (v === was) continue;
    if (was > 0) runs.push([x0, y, x - x0, was / 16]);
    x0 = x; was = v;
  }
  return runs;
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
  bakeOcclusion(pb, { reach: 2, gap: 5, contact: 0.35, crevice: 0.2, levels: 1 });
  castShadows(pb);
  if (DAY) sunlight(pb); else sink(pb);
}
