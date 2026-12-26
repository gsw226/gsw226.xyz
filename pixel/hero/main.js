// The window desk on Christmas night, and with ?time=day the same desk in the morning: an 8 s loop. paint.js holds what stands still, colors.js the palette; here are
// the light and everything that moves, each a pure function of r.time with whole cycles per loop.
import { createApp, setFrame, withUrlEnv, bakeScene, registerPalette, hexToLinear, cycle, wave, hash2, materialId } from './engine/pixelcore.js';
import { palette, dayPalette, R, BULB, SCREEN, OUT, NIGHT, EDGE, DAY, SNOW, GLOW, COBALT } from './colors.js';
import { W, H, WIN, LAMP, CD, MUG, CURSOR, BULBS, STRING, paintSky, paintBlocks, paintRoofs, paintRoom, mist } from './paint.js';

const T = 8, FPS = 30, SHOWN = materialId({ unlit: true });
setFrame(W, H);

const ENV = withUrlEnv(DAY ? {
  palette: 'day', loop: T,
  sky: { top: hexToLinear(EDGE), bottom: hexToLinear(EDGE) },
  ambient: { near: [1.28, 1.32, 1.24], far: [1, 1, 1], form: 0.35 },
  sun: { enabled: false, intensity: 0 },  // the sun comes in through the panes: paint.js sunlight()
  fog: { density: 0 }, gi: { intensity: 0.6, sky: [0, 0, 0], emissiveGain: 0.3 },
  litClamp: 0.9, occlusion: { fill: 0.62, key: 0.5 },
  bloom: { threshold: 1, halo: 0, radius: 6, intensity: 0.2 },
  lights: { dither: 0.02, wobble: 0.25, normal: 0.55, breath: 0 },
  grade: { dither: 0.02, shoulder: 0.96 },  // the default roll-off greys the page's near-white; past .98 its exp overflows in the darks
} : {
  palette: 'night', loop: T,
  sky: { top: hexToLinear(NIGHT), bottom: hexToLinear(NIGHT) },
  ambient: { near: [0.05, 0.065, 0.115], far: [0.2, 0.2, 0.2] },
  sun: { dir: [0.25, 0.97], color: hexToLinear(0x9db4f0), intensity: 0.05, wrap: 0.9 },
  fog: { density: 0 }, gi: { intensity: 0.6, sky: [0, 0, 0] },
  toe: hexToLinear(NIGHT), litClamp: 0.72, occlusion: { fill: 0.7, key: 0.62 },
  bloom: { threshold: 1, halo: 0, radius: 6, intensity: 1.2 },
  lights: { dither: 0.02, wobble: 0.25, normal: 0.55, breath: 0 },
  grade: { dither: 0.02 },
});
registerPalette(ENV.palette, DAY ? dayPalette(ENV) : palette(ENV));
const MIST_RUNS = DAY ? mist() : [];

const lin = { lamp: [1, 0.72, 0.42], warm: hexToLinear(GLOW), red: hexToLinear(0xff7a5c), snow: hexToLinear(0xdce6ff), cool: hexToLinear(0x86a4e8) };

/** Bulb level 0..1 of group g (0..3): all on at t = 0, then the groups dim one after another, twice a loop. */
const PHASE = [0, 0.4, 0.6, 0.8];
function level(t, g) {
  const c = cycle(t, T, 2, PHASE[g]);
  return c > 0.12 && c < 0.4 ? 1 - 0.8 * Math.sin((c - 0.12) / 0.28 * Math.PI) ** 2 : 1;
}

/** The disc, one picture per step of its turn: held light on the silver, a printed label that goes round. */
const STEPS = 40, HOLD = (T / 2) * FPS / STEPS;
const DISC = Array.from({ length: STEPS }, (_, s) => {
  const px = [], turn = s / STEPS * Math.PI * 2;
  for (let y = -CD.r; y < CD.r; y++) for (let x = -CD.r; x < CD.r; x++) {
    const dx = x + 0.5, dy = y + 0.5, r = Math.hypot(dx, dy);
    if (r > CD.r || r < 1.6) continue;
    const a = Math.atan2(dy, dx), b = ((a - turn) / (Math.PI * 2) + 2) % 1, sheen = Math.abs(Math.cos(a + 0.7));
    let c;
    if (r < 3) c = R.metal[6];
    else if (r < 7.5) c = b < 0.3 ? COBALT : b < 0.36 || b > 0.94 ? R.navy[4] : R.cream[5];
    else if (r > CD.r - 1.2) c = R.metal[6];
    else {
      const mark = (b > 0.52 && b < 0.68 && r > 9 && r < 12) || (b > 0.05 && b < 0.13 && r > 9);
      c = R.metal[Math.min(7, (sheen > 0.93 ? 7 : sheen > 0.75 ? 6 : 5) - (mark ? 2 : 0))];
    }
    px.push(x, y, c);
  }
  return px;
});

/** Snow: whole px a frame, straight down with a slow drift; the fall is one or two window heights per loop. By day the
 *  snow has stopped: two late flakes. */
const FALL = 120;
const FLAKES = DAY ? [{ n: 2, falls: 1, size: 2, z: 0.6, c: SNOW, drift: 5, seed: 5 }] : [
  { n: 70, falls: 1, size: 1, z: 0.8, c: OUT[5], drift: 3, seed: 3 },
  { n: 34, falls: 2, size: 2, z: 0.6, c: SNOW, drift: 5, seed: 8 },
];

const scene = {
  camera: { x: 0, y: 0 },
  enter(app) {
    const baked = bakeScene({
      seed: 1, view: [W, H], size: [W, H],
      layers: [{ name: 'sky', z: 0.98, parallax: 1 }, { name: 'blocks', z: 0.9, parallax: 1 }, { name: 'roofs', z: 0.75, parallax: 1 }, { name: 'room', z: 0.42, parallax: 1 }],
      stages: [
        { name: 'sky', paint: (c) => paintSky(c.layers.sky) }, { name: 'blocks', paint: (c) => paintBlocks(c.layers.blocks) },
        { name: 'roofs', paint: (c) => paintRoofs(c.layers.roofs) }, { name: 'room', paint: (c) => paintRoom(c.layers.room) },
      ],
    });
    app.renderer.setEnvironment(ENV);
    app.renderer.preloadPalette(ENV.palette);
    app.setLayers(baked);
  },
  time() {},
  render(r) {
    const t = r.time, b = r.batch, fx = r.fx, frame = Math.round(cycle(t, T, 1) * T * FPS) % (T * FPS);

    for (const f of FLAKES) {
      fx.style({ z: f.z, lit: false, blend: 'alpha' });
      for (let i = 0; i < f.n; i++) {
        const y = Math.floor(hash2(i, 1, f.seed) * FALL + frame / (T * FPS) * f.falls * FALL) % FALL;
        const x = Math.round(WIN.x - 4 + hash2(i, 2, f.seed) * (WIN.w + 8) + f.drift * wave(t, T, 1 + (i % 2), hash2(i, 3, f.seed)));
        fx.rect(x, WIN.y - 8 + y, f.size, f.size === 2 && i % 3 === 0 ? 1 : f.size, f.c, 1);
      }
    }

    // the disc
    b.style({ z: 0.5, occ: 0, emis: 0, outline: null, shade: 'flat' });
    const D = DISC[Math.floor(frame / HOLD) % STEPS];
    for (let i = 0; i < D.length; i += 3) b.rect(CD.x + D[i], CD.y + D[i + 1], 1, 1, D[i + 2]);

    // bulbs: glass and its small light
    const lv = PHASE.map((_, g) => level(t, g));
    for (const [list, z, h] of [[BULBS, 0.4, 2], [STRING, 0.49, 3]]) for (const p of list) {
      if (DAY) { b.style({ z, emis: 0 }).rect(p.x, p.y, 2, h, BULB[p.c][1]).rect(p.x, p.y, 1, 1, BULB[p.c][2]); continue; }
      const v = lv[p.g], step = v > 0.9 ? 3 : v > 0.6 ? 2 : v > 0.3 ? 1 : 0;
      b.style({ z, emis: 30 + Math.round((p.c === 'snow' ? 40 : 70) * v) }).rect(p.x, p.y, 2, h, BULB[p.c][Math.min(2, step)]);
      b.rect(p.x, p.y, 1, 1, BULB[p.c][step]);
    }

    // the cursor
    if (cycle(t, T, 8) < 0.5) b.style({ z: 0.455, emis: 0, mat: SHOWN }).rect(CURSOR.x, CURSOR.y, 2, 3, SCREEN[5]).style({ mat: 0 });

    // the lamp's cone in the air of the room, in two flat levels
    fx.style({ z: 0.5, lit: false, blend: 'add' });
    if (!DAY) for (const [w0, w1, len] of [[34, 104, 58], [22, 62, 48]]) fx.band(LAMP.x, LAMP.y, LAMP.x + 5, LAMP.y + len, w0, w1, GLOW, 0.07);

    // steam: two strands that climb and thin out
    fx.style({ z: 0.4, lit: false, blend: 'alpha' });
    for (const [ox, n, ph] of [[-2, 4, 0], [3, 2, 0.4]]) for (let h = 0; h < 40; h++) {
      const u = h / 40, x = MUG.x + ox + Math.round((1 + 4 * u) * Math.sin(6.283 * (h / 21 - cycle(t, T, n, ph))));
      const d = (0.55 + 0.45 * Math.sin(6.283 * (h / 30 - cycle(t, T, 2, ph)))) * (1 - u) * Math.min(1, h / 4);
      if (d > 0.12) fx.rect(x, MUG.top - 1 - h, d > 0.3 ? 2 : 1, 1, DAY ? SNOW : 0xdcd6d8, d > 0.45 ? 0.58 : 0.32);
    }

    // light
    const add = (name, x, y, color, intensity, radius, o) => r.addLight({ name, x, y, color, intensity, radius, kind: 'point', soft: true, gi: 0.2, ...o });
    if (DAY) add('window', 275, 84, [0.9, 0.96, 1], 0.5, 210);
    else {
    add('lamp', LAMP.x, LAMP.y + 8, lin.lamp, 0.62, 104, { important: true });
    add('desk pool', LAMP.x + 6, 158, [1, 0.8, 0.54], 0.52, 98, { aspect: 0.42, important: true });
    add('screen', 301, 146, lin.cool, 0.4, 44, { aspect: 0.6 });
    add('window', 275, 112, lin.cool, 0.14, 120);
    const tw = lv.map((v) => 0.6 + 0.4 * v);  // half of a pool is its neighbours' bulbs, so it dips less than one bulb
    add('tree top', 163, 66, lin.warm, 0.34 * tw[0], 26); add('tree left', 150, 112, lin.red, 0.36 * tw[1], 30); add('tree right', 178, 124, lin.warm, 0.34 * tw[2], 30);
    add('string a', 208, 20, lin.warm, 0.3 * tw[0], 28); add('string b', 252, 18, lin.snow, 0.26 * tw[1], 28);
    add('string c', 297, 19, lin.warm, 0.3 * tw[2], 28); add('string d', 342, 20, lin.snow, 0.26 * tw[3], 28);
    add('player', CD.x - 2, CD.y, [1, 0.84, 0.64], 0.32, 27);
    }

    // the morning mist over the rim
    fx.style({ z: 0, lit: false, blend: 'alpha' });
    for (const [x, y, w, a] of MIST_RUNS) fx.rect(x, y, w, 1, EDGE, a);

    // the outermost px are the page's own colour
    fx.style({ z: 0, lit: false, blend: 'alpha' });
    fx.rect(0, 0, W, 1, EDGE, 1); fx.rect(0, H - 1, W, 1, EDGE, 1); fx.rect(0, 0, 1, H, EDGE, 1); fx.rect(W - 1, 0, 1, H, EDGE, 1);
  },
  inspect: () => ({ loop: T }),
  boxes: () => [
    { name: 'player', x: CD.x - 20, y: CD.y - 20, w: 40, h: 42 },
    { name: 'steam', x: MUG.x - 9, y: MUG.top - 25, w: 20, h: 24 },  // its dense part: above it thins out on purpose
  ],
};

const app = await createApp({ canvas: document.getElementById('view'), width: W, height: H, seed: 1, scenes: { main: scene }, initial: 'main' });
app.start();
