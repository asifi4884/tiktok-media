#!/bin/bash
# publish.sh <file.mp4>... : puts videos on branch bizim-blok-video (always ONE commit, force-pushed, newest 18 files kept)
# so the repository does not grow. Prints the public URLs for Buffer.
set -e
R=$(git -C "$(dirname "$0")" rev-parse --show-toplevel); D=$(mktemp -d); B=bizim-blok-video; U=$(git -C "$R" remote get-url origin)
cd "$D"; git init -q; git remote add origin "$U"
if git fetch -q --depth 1 origin $B 2>/dev/null; then git checkout -q FETCH_HEAD -- . ; sleep 1; fi
for f in "$@"; do cp "$f" .; touch "$(basename "$f")"; done
N=" "; for f in "$@"; do N="$N$(basename "$f") "; done
ls | sort -r | while read -r x; do case "$N" in *" $x "*) ;; *) echo "$x";; esac; done | tail -n +15 | xargs -r rm -f
git checkout -q --orphan pub 2>/dev/null || true; git add -A
git -c user.name=Claude -c user.email=noreply@anthropic.com commit -qm "Bizim Blok videos"
git push -q -f origin HEAD:refs/heads/$B
for f in "$@"; do echo "https://raw.githubusercontent.com/asifi4884/tiktok-media/$B/$(basename "$f")"; done; rm -rf "$D"
