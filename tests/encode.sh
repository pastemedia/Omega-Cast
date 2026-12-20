#!/bin/bash
set -eu
dir=$(mktemp -d)
ffmpeg -loglevel error -listen 1 -i rtmp://127.0.0.1:19365/live/test -c copy -f flv "$dir/received.flv" &
receiver=$!
trap 'kill "$receiver" 2>/dev/null || true' EXIT
sleep 0.8
ffmpeg -loglevel error -fflags +genpts -f webm -i pipe:0 -c:v libx264 -pix_fmt yuv420p -g 60 -b:v 6000k -maxrate 6000k -bufsize 12000k -c:a aac -ar 48000 -b:a 160k -f flv rtmp://127.0.0.1:19365/live/test < /tmp/record.webm
wait "$receiver"
ffprobe -v error -show_entries stream=codec_name,width,height -of compact "$dir/received.flv"
ffmpeg -v error -i /tmp/record.webm -c copy "$dir/record.mkv"
ffprobe -v error -show_entries stream=codec_name,width,height -of compact "$dir/record.mkv"
ffmpeg -v error -xerror -i "$dir/received.flv" -f null -
