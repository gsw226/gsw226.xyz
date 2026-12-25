// Ramps (unlit material colours, dark to light) and the palette the lit frame snaps to.
import { rampFrom, buildPalette, litRamp, hexToLinear } from './engine/pixelcore.js';

export const NIGHT = 0x0c1222, SNOW = 0xf2f5fa, GLOW = 0xffc46b, COBALT = 0x4f74ff, RED = 0xe5484d, GREEN = 0x2f6b4f;

export const R = {
  wall: rampFrom([0x263050, 0x525f86, 0x8791b0], 7),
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

/** Tones that glow or are shown as they are. */
export const SKY = rampFrom([0x0f172b, 0x1a2645, 0x2a3b63], 6);
export const OUT = [0x182340, 0x202e50, 0x2b3c64, 0x33456d, 0x536a98, 0x8397be, 0xb4c3de];
export const BULB = { warm: [0x7a4a24, 0xc98a42, GLOW, 0xffe6b0], red: [0x6a1f2c, 0xb03540, RED, 0xffa08c], blue: [0x24346e, 0x3a55b8, COBALT, 0xa8bcff], snow: [0x6a7490, 0xa4aec4, 0xdce3f0, SNOW] };
export const SCREEN = [0x141c36, 0x1d2848, 0x33426c, COBALT, 0x8fa6e8, 0xc9d6f6, GLOW];

const LAMP = [1, 0.72, 0.42], COOL = hexToLinear(0x86a4e8);
const by = (c, k) => c.map((v) => v * k);
const luma = (c) => 0.299 * (c >> 16) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255);

/** Every ramp under the lamp (rich for the wall and the desk) and under the cool fill; nothing darker than the night. */
export function palette(env) {
  const fill = env.ambient.near, o = { fill, litClamp: env.litClamp, from: 0, to: 1 };
  const big = ['wall', 'wood'], ramps = [[NIGHT], SKY, OUT, BULB.warm, BULB.red, BULB.blue, BULB.snow, SCREEN, [0x101830, 0x161f38, 0x1d2742],
    [0xdcbc92, 0xe8c496, 0xf2cc92, 0xffd48c, 0xffdd9e]];  // last: the glow on the lamp's shade
  for (const [name, r] of Object.entries(R)) {
    const mid = r.slice(1, -1), n = big.includes(name) ? 10 : 6;
    ramps.push(litRamp(mid, by(LAMP, 2.4), { ...o, steps: n }), litRamp(mid, by(LAMP, 0.8), { ...o, steps: n - 1 }));
    if (name !== 'wood') ramps.push(litRamp(mid, by(COOL, 0.9), { ...o, steps: 4 }));
  }
  ramps.push(litRamp(R.metal.slice(3, 7), [0.8, 0.8, 0.95], { ...o, steps: 8 }));  // the laptop, between lamp and screen
  // where the desk and the wall sink into the night
  ramps.push(litRamp(R.wood.slice(2, 5), by([1, 0.78, 0.5], 1.9), { ...o, steps: 14 }));  // the pool on the desk, step by step
  ramps.push(rampFrom([NIGHT, 0x2a2024, 0x4a3228], 9), rampFrom([NIGHT, 0x1e2640, 0x343c58], 9));
  const all = buildPalette({ ramps });
  return [NIGHT, ...[...all].filter((c) => luma(c) > luma(NIGHT) + 0.5)];
}
