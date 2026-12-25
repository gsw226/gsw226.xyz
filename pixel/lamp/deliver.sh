#!/bin/zsh
# Records the loop and writes ../lamp.mp4 and ../lamp.png, then checks both against the contract.
# Run from this folder with the page served (pixelcore serve.mjs) and PX_PORT set. CRF=<n> sets the quality.
set -e
S=${PIXELCORE:-$HOME/.claude/skills/pixelcore}
if [[ -z $KEEP ]]; then  # KEEP=1 encodes the frames of the last recording again
  rm -rf shots/frames && mkdir -p shots/frames
  node $S/scripts/record.mjs index.html --out shots/loop.mp4 --seconds 8 --fps 30 --check --frames shots/frames | grep -E "SEAM|t=8|OK"
fi
first=$(ls shots/frames/*.png | head -1)
pattern=$(echo $first | sed -E 's/0*[0-9]+\.png$//')
digits=$(echo ${first#$pattern} | sed 's/\.png//')
ffmpeg -v error -y -framerate 30 -start_number $((10#$digits)) -i "${pattern}%0${#digits}d.png" -frames:v 240 -an \
  -vf "scale=1120:280:flags=neighbor:out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -c:v libx264 -preset veryslow -crf ${CRF:-18} -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart ../lamp.mp4
ffmpeg -v error -y -i $first -vf "scale=1120:280:flags=neighbor,format=rgb24" ../lamp.png
ffprobe -v error -count_frames -show_entries stream=codec_name,pix_fmt,width,height,r_frame_rate,nb_read_frames,codec_type:format=duration,size -of default=nw=1 ../lamp.mp4
ffmpeg -v error -i ../lamp.png -f rawvideo -pix_fmt rgb24 - | node -e '
const b = require("fs").readFileSync(0), W = 1120, H = 280, bad = [];
const at = (x, y) => b.readUIntBE((y * W + x) * 3, 3);
for (let x = 0; x < W; x++) if (at(x, 0) !== 0x0c1222) bad.push([x, 0]);
for (let y = 0; y < H; y++) for (const x of [0, W - 1]) if (at(x, y) !== 0x0c1222) bad.push([x, y]);
const L = (c) => 0.2126 * (c >> 16) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255);
let darker = 0; for (let i = 0; i < W * H; i++) if (L(b.readUIntBE(i * 3, 3)) < L(0x0c1222) - 0.01) darker++;
console.log(`edge px off #0C1222: ${bad.length}; px darker than #0C1222: ${darker}`); process.exit(bad.length || b.length !== W * H * 3 ? 1 : 0);'
