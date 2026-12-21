#!/bin/bash
set -eu
dir=$(mktemp -d)
ffmpeg -loglevel error -listen 1 -i rtmp://127.0.0.1:19365/live/test -c copy -f flv "$dir/received.flv" &
receiver=$!
trap 'kill "$receiver" 2>/dev/null || true' EXIT
sleep 0.8
# Match Program.cs and EncoderProfiles.Video (software, 30 fps, 6000 kbps).
ffmpeg -loglevel error -fflags +genpts -analyzeduration 1000000 -probesize 2097152 -f webm -i pipe:0 -c:v libx264 -preset veryfast -tune zerolatency -pix_fmt yuv420p -bf 0 -g 60 -b:v 6000k -maxrate 6000k -bufsize 12000k -af aresample=48000:async=1000,asetpts=STARTPTS+N/SR/TB -c:a aac -ar 48000 -b:a 160k -f flv rtmp://127.0.0.1:19365/live/test < "${RECORD_FIXTURE:-/tmp/record.webm}"
wait "$receiver"
ffprobe -v error -show_entries stream=codec_name,width,height -of compact "$dir/received.flv"
ffmpeg -v error -i "${RECORD_FIXTURE:-/tmp/record.webm}" -c copy "$dir/record.mkv"
ffprobe -v error -show_entries stream=codec_name,width,height -of compact "$dir/record.mkv"
ffmpeg -v error -xerror -i "$dir/received.flv" -f null -
ffprobe -v error -select_streams a:0 -show_entries packet=dts_time -of csv=p=0 "$dir/received.flv" |
  awk 'NR>1 && $1<=previous {bad=1} {previous=$1} END {if (bad || NR<2) exit 1; print NR, "ordered audio packets"}'
