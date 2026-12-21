#!/usr/bin/env bash
# Run tests/broadcast.cjs first. Only synthetic media and loopback addresses.
set -euo pipefail
dir=$(mktemp -d)
ffprobe -v error -select_streams v:0 -show_entries stream=codec_name -of csv=p=0 /tmp/direct7.mkv |grep -x h264
ffmpeg -v error -xerror -i /tmp/iso7.webm -f null -
ffmpeg -v error -f webm -i pipe:0 -c:v copy -af aresample=48000:async=1000,asetpts=STARTPTS+N/SR/TB -c:a aac -ar 48000 -b:a 160k -f flv "$dir/direct.flv" </tmp/direct7.mkv
ffmpeg -v error -xerror -i "$dir/direct.flv" -f null -
# Hold the listener open long enough for stream discovery.
opts='transtype=live&latency=120000&pkt_size=1316&pbkeylen=32&passphrase=temporaryTest'
timeout 25 ffmpeg -v warning -i "srt://127.0.0.1:19977?mode=listener&$opts" -t 2 -c copy -f mpegts "$dir/received.ts" &
receiver=$!
trap 'kill "$receiver" 2>/dev/null || true' EXIT
sleep 1
timeout 20 ffmpeg -v warning -re -stream_loop -1 -i "$dir/direct.flv" -t 8 -c copy -f mpegts "srt://127.0.0.1:19977?mode=caller&$opts" || test -s "$dir/received.ts"
wait "$receiver"
ffprobe -v error -show_entries stream=codec_name,width,height -of compact "$dir/received.ts"
ffmpeg -v error -xerror -i "$dir/received.ts" -an -vf 'fps=25,scale=960:540:force_original_aspect_ratio=decrease,pad=960:540:(ow-iw)/2:(oh-ih)/2' -pix_fmt rgba -frames:v 1 -f rawvideo "$dir/first.rgba"
test "$(stat -c %s "$dir/first.rgba")" = 2073600
echo 'Direct FLV, ISO decoding and encrypted SRT transport passed'
