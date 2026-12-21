#!/usr/bin/env bash
# Independent capture clocks on one host. Each worker validates its received file.
set -euo pipefail
export DURATION=${DURATION:-180} FPS=${FPS:-24}
logs=$(mktemp -d)
echo "Logs $logs"
labels=(record live)
if [[ ${REHEARSAL:-0} == 1 ]]; then
  labels=(record live portrait)
elif [[ ${DUAL_LIVE:-0} == 1 ]]; then
  labels=(portrait live)
fi
pids=()
files=()
for label in "${labels[@]}"; do
  live=1 portrait=0
  case "$label" in
    record) live=0 ;;
    portrait) portrait=1 ;;
  esac
  LIVE=$live PORTRAIT=$portrait bash tests/native-video.sh >"$logs/$label" 2>&1 &
  pids+=("$!")
  files+=("$logs/$label")
done
rc=0
for pid in "${pids[@]}"; do wait "$pid" || rc=1; done
for label in "${labels[@]}"; do
  echo "=== $label ==="
  tail -20 "$logs/$label"
done
((rc==0))
awk -v seconds="$DURATION" -v expected="${#labels[@]}" '/^CaptureStart / {
    if(!n || $2+0<first) first=$2+0
    if(!n || $2+0>last) last=$2+0
    n++
  } END {
    if(n!=expected) exit 1
    print "Capture start difference",last-first,"ms"
    if(last-first>seconds*100) exit 1
  }' "${files[@]}"
echo "Concurrent capture passed"
