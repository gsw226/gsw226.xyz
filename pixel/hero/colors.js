// Ramps (unlit material colours, dark to light) and the palette the lit frame snaps to.
import { rampFrom, buildPalette, litRamp, hexToLinear } from './engine/pixelcore.js';

/** `?time=day` is the same desk on Christmas morning; without it the page is the night. */
export const DAY = new URLSearchParams(location.search).get('time') === 'day';
export const NIGHT =0x0c1222, SNOW = 0xf2f5fa, GLOW = 0xffc46b, COBALT = 0x4f74ff, RED = 0xe5484d, GREEN = 0x2f6b4f;

export const R = {
  wall: rampFrom(DAY ? [0x3a4560, 0x6b7892, 0x9aa5ba] : [0x263050, 0x525f86, 0x8791b0], 7),  // daylight greys the blue
  wood: rampFrom([0x38261e, 0x7c5a44, 0xbc9470], 7),   // the desk
  frame: rampFrom([0x3a3030, 0x8a7460, 0xc8b294], 7),  // the window's wood
  cloth: rampFrom([0x4a4650, 0x9a9098, 0xd8ccc4], 7),
  green: rampFrom([0x122a26, GREEN, 0x6fae7c], 7),
  red: rampFrom([0x5a1a26, RED, 0xff9a8a], 6),
  cream: rampFrom([0x6c655c, 0xb8ac98, 0xf0e6d2], 7),
  metal: rampFrom([0x2a303e, 0x7c8596, 0xdde2ea], 8),
  navy: rampFrom([0x1a2340, 0x33477c, 0x6f86c0], 6),
  orange: rampFrom([0x7a3c1c, 0xd8883c, 0xffc88a], 6),
};

export const MIST = 0xf1f4f9;                // the morning page's own colour
export const EDGE = DAY ? MIST : NIGHT;      // what the frame fades to

/** Tones that glow or are shown as they are. */
export const SKY = DAY ? rampFrom([0x9cc7ee, 0xc6def2, 0xfdeedb], 6) : rampFrom([0x0f172b, 0x1a2645, 0x2a3b63], 6);
export const OUT = DAY ? [0x9db6d6, 0xb3c9e3, 0x98afce, 0xe6eef8, 0xbfd2ec, 0xfff1dc, 0xfffcf6]
  : [0x182340, 0x202e50, 0x2b3c64, 0x33456d, 0x536a98, 0x8397be, 0xb4c3de];
export const BULB = { warm: [0x7a4a24, 0xc98a42, GLOW, 0xffe6b0], red: [0x6a1f2c, 0xb03540, RED, 0xffa08c], blue: [0x24346e, 0x3a55b8, COBALT, 0xa8bcff], snow: [0x6a7490, 0xa4aec4, 0xdce3f0, SNOW] };
export const SCREEN = [0x141c36, 0x1d2848, 0x33426c, COBALT, 0x8fa6e8, 0xc9d6f6, GLOW];

export const SUN = [1, 0.95, 0.62];         // the morning sun, linear
const LAMP = [1, 0.72, 0.42], COOL = hexToLinear(0x86a4e8);
const by = (c, k) => c.map((v) => v * k);
const luma = (c) => 0.299 * (c >> 16) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255);

/** The morning's colours: every ramp in the room's daylight, the ones the sun reaches in the sun, and on into the mist. */
export function dayPalette(env) {
  const full = by(env.ambient.near, 1.25), dim = by(full, 0.32), sun = SUN.map((v) => v * 1.65);
  const o = { litClamp: env.litClamp, from: 0, to: 1, grade: env.grade }, fog = hexToLinear(MIST);
  const ramps = [[MIST], SKY, OUT, ...Object.values(BULB).map((b) => b.slice(1, 3)), SCREEN];
  for (const [name, r] of Object.entries(R)) {
    const mid = r.slice(1, -1), big = name === 'wall' || name === 'wood';
    ramps.push(litRamp(mid, by(full, 0.75), { ...o, fill: dim, steps: big ? 12 : 8 }));
    // no sunlit orange: the sunny wood would snap to it in patches
    if (!['wall', 'navy', 'orange'].includes(name)) ramps.push(litRamp(mid, sun, { ...o, fill: full, steps: 5 }));
  }
  ramps.push(litRamp(R.wood.slice(2, 4), by(sun, 2.1), { ...o, litClamp: 0.97, fill: full, steps: 9 }));  // the sun on the desk
  for (const [name, steps, shares] of [['wall', 5, [0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 0.94]], ['wood', 5, [0.15, 0.3, 0.45, 0.6, 0.75, 0.88]], ['navy', 3, [0.3, 0.6]], ['cream', 3, [0.3, 0.6]], ['frame', 3, [0.3, 0.6]]])
    for (const fogAmount of shares) ramps.push(litRamp(R[name].slice(2, 5), by(full, 0.7), { ...o, fill: dim, steps, fog, fogAmount }));
  return buildPalette({ ramps });
}

/** Every ramp under the lamp (rich for the wall and the desk) and under the cool fill; nothing darker than the night. */
export function palette(env) {
  const fill = env.ambient.near, o = { fill, litClamp: env.litClamp, from: 0, to: 1 };
  const big = ['wall', 'wood'], ramps = [[NIGHT], SKY, OUT, BULB.warm, BULB.red, BULB.blue, BULB.snow, SCREEN, [0x101830, 0x161f38, 0x1d2742],
    [0xdcbc92, 0xe8c496, 0xf2cc92, 0xffd48c, 0xffdd9e]];  // last: the glow on the lamp's shade
  for (const [name, r] of Object.entries(R)) {
    const mid = r.slice(1, -1), n = big.includes(name) ? 10 : 6;
    ramps.push(litRamp(mid, by(LAMP, 2.4), { ...o, steps: n }));
    if (name !== 'wood') ramps.push(litRamp(mid, by(LAMP, 0.8), { ...o, steps: n - 1 }));  // the wood has its own long ramp below
    if (name !== 'wood') ramps.push(litRamp(mid, by(COOL, 0.9), { ...o, steps: 4 }));
  }
  ramps.push(litRamp(R.metal.slice(3, 7), [0.8, 0.8, 0.95], { ...o, steps: 8 }));  // the laptop, between lamp and screen
  // where the desk and the wall sink into the night
  ramps.push(litRamp(R.wood.slice(2, 5), by([1, 0.78, 0.5], 1.9), { ...o, steps: 14 }));  // the pool on the desk, step by step
  ramps.push(rampFrom([NIGHT, 0x2a2127, 0x4b352d, 0x6d4c3b, 0x94694d], 16), rampFrom([NIGHT, 0x1e2640, 0x343c58, 0x50587a], 13));
  ramps.push(rampFrom([0x4a4038, 0x7d7060, 0xa89c88], 5));  // cream and paper out of the lamp's reach
  ramps.push(rampFrom([0x5c3a2c, 0x85503a, 0xa5633f], 6));  // the desk under the tree's red and warm bulbs
  const all = buildPalette({ ramps });
  const olive = (c) => luma(c) < 48 && (c >> 16) > (c & 255) && (c >> 16) - ((c >> 8) & 255) < 9;  // the desk's fall into the dark would snap to it in a band
  return [NIGHT, ...[...all].filter((c) => luma(c) > luma(NIGHT) + 0.5 && !olive(c))];
}
