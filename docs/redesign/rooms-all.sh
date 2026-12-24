#!/bin/sh
# Runs the named parts of rooms-check side by side. sh docs/redesign/rooms-all.sh <outDir> lobby live ...
out=$1; shift
for p in "$@"; do node docs/redesign/rooms-check.mjs $p "$out/rooms-$p" > "$out/$p.log" 2>&1 & done
wait
for p in "$@"; do echo "== $p"; grep -v "^ok" "$out/$p.log" | cut -c1-500 | head -30; grep -c "^ok" "$out/$p.log"; done
