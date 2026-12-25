#!/bin/sh
# Checks the two delivered files against the contract with the page: size, length, codec, weight, edge colour.
cd "$(dirname "$0")/.." || exit 1
fail=0
is() { if [ "$2" = "$3" ]; then echo "ok   $1: $2"; else echo "FAIL $1: $2 (want $3)"; fail=1; fi; }
v=$(ffprobe -v error -select_streams v -show_entries stream=codec_name,width,height,pix_fmt,r_frame_rate,nb_frames -of csv=p=0 hero.mp4)
is video "$v" "h264,1120,400,yuv420p,30/1,240"
is length "$(ffprobe -v error -show_entries format=duration -of csv=p=0 hero.mp4)" "8.000000"
is streams "$(ffprobe -v error -show_entries format=nb_streams -of csv=p=0 hero.mp4)" "1"
is faststart "$(head -c 200000 hero.mp4 | LC_ALL=C grep -aob -e moov -e mdat | head -1 | cut -d: -f2)" "moov"
size=$(wc -c < hero.mp4); is "under 900 KB ($size)" "$([ "$size" -le 900000 ] && echo yes)" "yes"
is still "$(ffprobe -v error -show_entries stream=width,height -of csv=p=0 hero.png)" "1120,400"
for c in 1120:1:0:0 1120:1:0:399 1:400:0:0 1:400:1119:0; do
  is "edge $c" "$(ffmpeg -v error -i hero.png -vf "crop=$c" -f rawvideo -pix_fmt rgb24 - | xxd -p -c 3 | sort -u | tr '\n' ' ')" "0c1222 "
done
exit $fail
