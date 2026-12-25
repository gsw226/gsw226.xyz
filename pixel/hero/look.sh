#!/bin/sh
# One quick look: frame 0 and the phone crop at 4x, into shots/.
S=~/.claude/skills/pixelcore/scripts
node $S/shot.mjs index.html --out shots/f.png --t "${1:-0}" --strict | tail -2
ffmpeg -v error -y -i shots/f.png -vf "crop=300:200:130:0,scale=1200:800:flags=neighbor" shots/c.png
ffmpeg -v error -y -i shots/f.png -vf "scale=1680:600:flags=neighbor" shots/w.png
