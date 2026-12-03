#!/bin/bash
# usage: build.sh spec.json outdir final.mp4
set -e
SPEC=$1; OUT=$2; FINAL=$3
HERE=$(cd "$(dirname "$0")" && pwd)
cd "$HERE"
mkdir -p "$OUT"
INFO=$(python3 render.py "$SPEC" "$OUT" info)
N=$(echo "$INFO" | python3 -c "import json,sys; print(len(json.load(sys.stdin)))")
pids=()
for ((i=0;i<N;i++)); do python3 render.py "$SPEC" "$OUT" scene $i & pids+=($!); done
for p in "${pids[@]}"; do wait $p; done
: > "$OUT/vlist.txt"; : > "$OUT/alist.txt"
for ((i=0;i<N;i++)); do
  D=$(echo "$INFO" | python3 -c "import json,sys; print(json.load(sys.stdin)[$i]['dur'])")
  A=$(echo "$INFO" | python3 -c "import json,sys; print(json.load(sys.stdin)[$i]['audio'])")
  ffmpeg -y -loglevel error -i "$A" -af "adelay=300,apad" -t "$D" -ar 44100 -ac 1 "$OUT/w$i.wav"
  echo "file 'v$i.mp4'" >> "$OUT/vlist.txt"; echo "file 'w$i.wav'" >> "$OUT/alist.txt"
done
ffmpeg -y -loglevel error -f concat -safe 0 -i "$OUT/vlist.txt" -c copy "$OUT/vj.mp4"
ffmpeg -y -loglevel error -f concat -safe 0 -i "$OUT/alist.txt" -c copy "$OUT/voice.wav"
TOT=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/vj.mp4")
python3 music.py "$OUT/bed.wav" $(python3 -c "print($TOT+1)") >/dev/null
# transition whooshes (glass style only; silent track otherwise)
STYLE=$(python3 -c "import json; print(json.load(open('$SPEC')).get('style',''))")
if [ "$STYLE" = "glass" ]; then
  python3 sfx.py "$OUT/sfx.wav" $(echo "$INFO" | python3 -c "import json,sys; print(' '.join(str(x['dur']) for x in json.load(sys.stdin)))")
else
  ffmpeg -y -loglevel error -f lavfi -i anullsrc=r=44100:cl=stereo -t 1 "$OUT/sfx.wav"
fi
# music under the voice, ducked further while the narrator speaks; whooshes on scene cuts
ffmpeg -y -loglevel error -i "$OUT/voice.wav" -i "$OUT/bed.wav" -i "$OUT/sfx.wav" -filter_complex \
 "[0:a]aformat=channel_layouts=stereo,asplit=2[v1][v2];[1:a]volume=0.06[m];[m][v2]sidechaincompress=threshold=0.02:ratio=6:attack=30:release=500[md];[2:a]volume=0.10[fx];[v1][md][fx]amix=inputs=3:duration=first:normalize=0,afade=t=out:st=$(python3 -c "print($TOT-1.2)"):d=1.2,loudnorm=I=-14:TP=-1.5:LRA=11[a]" \
 -map "[a]" -ar 44100 "$OUT/mix.wav"
ffmpeg -y -loglevel error -i "$OUT/vj.mp4" -i "$OUT/mix.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 160k -shortest -movflags +faststart "$FINAL.part.mp4"
mv "$FINAL.part.mp4" "$FINAL"
CT=$(python3 -c "import json; print(json.load(open('$SPEC')).get('cover_time',2.5))")
python3 render.py "$SPEC" "$OUT" still 0 "$CT" "${FINAL%.mp4}_cover.png"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$FINAL"
