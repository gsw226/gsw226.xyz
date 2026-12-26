#!/bin/sh
# One quick look at frame 0 of both versions, into shots/: n.png and d.png at 2x, nc.png and dc.png the desk at 4x.
S=~/.claude/skills/pixelcore/scripts
look() {
  node $S/shot.mjs "$2" --out "shots/$1.png" --scale 2 --t "${3:-0}" --strict | tail -2
  ffmpeg -v error -y -i "shots/$1.png" -vf "crop=900:300:380:280,scale=1800:600:flags=neighbor" "shots/$1c.png"
}
look n index.html "$1" & look d 'index.html?time=day' "$1" & wait
