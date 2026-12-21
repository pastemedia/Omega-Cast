#!/usr/bin/env bash
# Synthetic, local-only RTMP rehearsal. SOAK_SECONDS=3600 for a longer run.
set -euo pipefail
seconds=${SOAK_SECONDS:-120}
[[ "$seconds" =~ ^[1-9][0-9]*$ ]] && ((seconds>=10 && seconds<=86400)) || exit 2
dir=$(mktemp -d)
url=rtmp://127.0.0.1:19376/live/rehearsal
file="$dir/capture.flv"
timeout "$((seconds+90))" ffmpeg -nostdin -loglevel error -listen 1 -i "$url" -c copy -f flv "$file" &
receiver=$!
trap 'kill "$receiver" 2>/dev/null || true' EXIT
sleep 1
timeout "$((seconds+60))" ffmpeg -nostdin -loglevel error -re -f lavfi -i testsrc2=size=640x360:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t "$seconds" -c:v libx264 -threads 2 \
  -preset ultrafast -g 60 -b:v 1200k -maxrate 1200k -bufsize 2400k \
  -af aresample=48000:async=1000,asetpts=STARTPTS+N/SR/TB -c:a aac -ar 48000 -b:a 160k -f flv "$url"
wait "$receiver"
trap - EXIT
ffmpeg -v error -xerror -threads 2 -i "$file" -f null -
ffprobe -v error -show_entries packet=stream_index,dts_time -of csv=p=0 "$file" |
 awk -F, -v seconds="$seconds" '
 {i=$1; if(count[i] && ($2<=last[i] || $2-last[i]>0.1))bad=1;last[i]=$2;count[i]++}
 END {
   print "Video packets",count[0],"audio packets",count[1],"end times",last[0],last[1]
   if(bad || count[0]!=seconds*30 || count[1]<seconds*46 || last[0]<seconds-0.1 || last[1]<seconds-0.1 || (last[0]-last[1])^2>0.01)exit 1
 }'
echo "$seconds s RTMP continuity passed"
