#!/bin/sh
# Copies the files the game needs into the folder given. Used by deploy.sh and by the iPhone app.
set -eu
out=$1
cd "$(dirname "$0")/.."
mkdir -p "$out/planes/models" "$out/icons"
cp index.html manifest.json "$out/"
cp icons/*.png "$out/icons/"
cp -R vendor "$out/"
cp planes/models/*.glb "$out/planes/models/"
find src -name '*.js' | while read -r f; do mkdir -p "$out/$(dirname "$f")"; cp "$f" "$out/$f"; done
