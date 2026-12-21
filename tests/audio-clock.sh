#!/bin/bash
# Exercise the same filter graph as Recording.cs on a short video with
# longer audio and a 300 ms dropout in the middle of both tracks.
set -euo pipefail
capture=${RECORD_FIXTURE:-}
if [[ -n "$capture" ]]; then capture=$(realpath "$capture"); fi
dir=$(mktemp -d)
cd "$dir"
if [[ -n "$capture" ]]; then
  cp "$capture" input.webm
else
  ffmpeg -v error -f lavfi -i testsrc2=s=320x180:r=15:d=2 -f lavfi -i sine=frequency=660:sample_rate=48000:duration=4 \
  -vf "select='not(between(t,0.5,0.8))'" -fps_mode vfr -af "aselect='not(between(t,0.5,0.8))'" \
  -c:v libvpx -deadline realtime -c:a libopus input.webm
fi
sha256sum input.webm > original.sha256
runner=(ffmpeg)
if [[ -n "${WINDOWS_FFMPEG:-}" ]]; then runner=(wine64 "$WINDOWS_FFMPEG"); fi
timeout 60 "${runner[@]}" -nostdin -loglevel error -n -i input.webm -map 0:v:0 -map 0:a:0 \
  -vf fps=30:start_time=0,tpad=stop_mode=clone:stop=-1 \
  -af aresample=48000:async=1000:first_pts=0:min_hard_comp=0.05 \
  -c:v libx264 -preset veryfast -tune zerolatency -bf 0 -crf 19 -pix_fmt yuv420p -c:a aac -shortest -movflags +faststart -f mp4 output.mp4
sha256sum -c original.sha256
ffmpeg -v error -xerror -i output.mp4 -f null -
ffprobe -v error -show_streams -of json output.mp4 > streams.json
python3 - <<'PY'
import json, os
v,a=json.load(open('streams.json'))['streams']
print(v['nb_frames'],v['duration'],a['duration'])
assert v['avg_frame_rate']=='30/1' and a['codec_name']=='aac'
if not os.getenv('RECORD_FIXTURE'): assert abs(float(a['duration'])-4)<0.075
assert abs(float(v['duration'])-float(a['duration']))<0.05
print('Audio-clock MP4 passed')
PY
