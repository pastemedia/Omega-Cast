#!/usr/bin/env bash
# Two independent workers, clocks, audio feeds and FFmpeg processes on one host.
set -euo pipefail
export DURATION=${DURATION:-180} FPS=${FPS:-24}
logs=$(mktemp -d)
echo "Logs $logs"
if [[ ${DUAL_LIVE:-0} == 1 ]];then
  first=portrait
  PORTRAIT=1 LIVE=1 bash tests/native-video.sh >"$logs/$first" 2>&1 &
else
  first=record
  LIVE=0 bash tests/native-video.sh >"$logs/$first" 2>&1 &
fi
record=$!
LIVE=1 bash tests/native-video.sh >"$logs/live" 2>&1 &
live=$!
rc=0
wait "$record" || rc=1
wait "$live" || rc=1
for label in "$first" live;do
  echo "=== $label ==="
  tail -20 "$logs/$label"
done
((rc==0))
awk -v seconds="$DURATION" '/^CaptureStart / {t[++n]=$2+0}
  END {if(n!=2) exit 1; d=t[1]-t[2]; if(d<0)d=-d;
       print "Capture start difference",d,"ms"
       if(d>seconds*100) exit 1}' "$logs/$first" "$logs/live"
echo "Concurrent capture passed"
