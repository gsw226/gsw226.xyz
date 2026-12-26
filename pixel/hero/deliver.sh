#!/bin/sh
# Records one version and writes its mp4 and png: `sh deliver.sh day` -> ../hero-day.*, `sh deliver.sh night` -> ../hero.*
# Run with engine/ in place, this folder served (pixelcore serve.mjs) and PX_PORT set.
# It encodes at the lowest crf that fits the size limit; CRF=<n> sets where it starts to try.
set -e
cd "$(dirname "$0")"
S=${PIXELCORE:-$HOME/.claude/skills/pixelcore}/scripts
case $1 in
  day) page='index.html?time=day' out=../hero-day max=700000 ;;
  night) page=index.html out=../hero max=1500000 ;;
  *) echo "day or night"; exit 1 ;;
esac
if [ -z "$KEEP" ]; then  # KEEP=1 encodes the frames of the last recording again
  rm -rf "shots/$1" && mkdir -p "shots/$1/a" "shots/$1/b"
  # the two halves and the seam check at the same time
  node $S/record.mjs "$page" --out "shots/$1/a.mp4" --seconds 4 --from 0 --fps 30 --frames "shots/$1/a" > "shots/$1/a.log" 2>&1 & a=$!
  node $S/record.mjs "$page" --out "shots/$1/b.mp4" --seconds 4 --from 4 --fps 30 --frames "shots/$1/b" > "shots/$1/b.log" 2>&1 & b=$!
  node $S/record.mjs "$page" --out "shots/$1/seam.mp4" --seconds 8 --fps 5 --check > "shots/$1/seam.log" 2>&1 & c=$!
  wait $a; wait $b; wait $c
fi
grep "SEAM OK" "shots/$1/seam.log"
crf=${CRF:-1}
while :; do
  ffmpeg -v error -y -framerate 30 -i "shots/$1/a/f_%05d.png" -framerate 30 -i "shots/$1/b/f_%05d.png" -an -filter_complex \
    "[0][1]concat=n=2:v=1,scale=1680:600:flags=neighbor:out_color_matrix=bt709:out_range=tv,format=yuv420p" \
    -c:v libx264 -preset veryslow -tune animation -crf "$crf" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart "shots/$1/out.mp4"
  size=$(wc -c < "shots/$1/out.mp4"); echo "crf $crf: $size bytes"
  [ "$size" -le $max ] && break
  crf=$((crf + 1))
done
mv "shots/$1/out.mp4" $out.mp4
ffmpeg -v error -y -i "shots/$1/a/f_00000.png" -vf "scale=1680:600:flags=neighbor,format=rgb24" $out.png
sh check.sh "$1"
