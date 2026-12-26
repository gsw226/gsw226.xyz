#!/bin/zsh
# Records the loop and writes ../lamp.mp4 and ../lamp.png, then checks both against the contract.
# `deliver.sh day` does the same for the morning: ../lamp-day.mp4 and ../lamp-day.png.
# Run from this folder with the page served (pixelcore serve.mjs) and PX_PORT set. CRF=<n> sets the quality.
# The defaults are the lowest that keep the night under 800 KB; the day stops at 1, since 0 is a lossless profile browsers do not play.
set -e
S=${PIXELCORE:-$HOME/.claude/skills/pixelcore}
page=index.html out=../lamp frames=shots/frames edge=0c1222 crf=14
if [[ $1 == day ]]; then page='index.html?time=day' out=../lamp-day frames=shots/frames-day edge=f1f4f9 crf=1; fi
if [[ -z $KEEP ]]; then  # KEEP=1 encodes the frames of the last recording again
  rm -rf $frames && mkdir -p $frames
  node $S/scripts/record.mjs $page --out $frames.mp4 --seconds 8 --fps 30 --check --frames $frames | grep -E "SEAM|t=8|OK"
fi
first=$(ls $frames/*.png | head -1)
pattern=$(echo $first | sed -E 's/0*[0-9]+\.png$//')
digits=$(echo ${first#$pattern} | sed 's/\.png//')
ffmpeg -v error -y -framerate 30 -start_number $((10#$digits)) -i "${pattern}%0${#digits}d.png" -frames:v 240 -an \
  -vf "scale=1680:420:flags=neighbor:out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -c:v libx264 -preset veryslow -crf ${CRF:-$crf} -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart $out.mp4
ffmpeg -v error -y -i $first -vf "scale=1680:420:flags=neighbor,format=rgb24" $out.png
ffprobe -v error -count_frames -show_entries stream=codec_name,pix_fmt,width,height,r_frame_rate,nb_read_frames,codec_type:format=duration,size -of default=nw=1 $out.mp4
ffmpeg -v error -i $out.png -f rawvideo -pix_fmt rgb24 - | node -e '
const b = require("fs").readFileSync(0), W = 1680, H = 420, bad = [], hex = process.argv[1], edge = parseInt(hex, 16);
const at = (x, y) => b.readUIntBE((y * W + x) * 3, 3);
for (let x = 0; x < W; x++) if (at(x, 0) !== edge) bad.push([x, 0]);
for (let y = 0; y < H; y++) for (const x of [0, W - 1]) if (at(x, y) !== edge) bad.push([x, y]);
const L = (c) => 0.2126 * (c >> 16) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255);
let darker = 0; for (let i = 0; i < W * H; i++) if (L(b.readUIntBE(i * 3, 3)) < L(0x0c1222) - 0.01) darker++;
console.log(`edge px off #${hex}: ${bad.length}; px darker than #0c1222: ${darker}`); process.exit(bad.length || b.length !== W * H * 3 ? 1 : 0);' $edge
