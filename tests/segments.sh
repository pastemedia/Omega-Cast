#!/usr/bin/env bash
set -euo pipefail
work=$(mktemp -d)
cd "$work"
ffmpeg -v error -f lavfi -i testsrc2=size=160x90:rate=5 -f lavfi -i sine=frequency=450 -t 126 -c:v libvpx -deadline realtime -g 10 -c:a libopus source.webm
run_muxer() {
 if [[ -n "${WINDOWS_FFMPEG:-}" ]]; then
   wine64 "$WINDOWS_FFMPEG" "$@"
 else
   ffmpeg "$@"
 fi
}
run_muxer -hide_banner -loglevel error -n -f webm -i pipe:0 -map 0:v:0 -map '0:a:0?' -c copy -f segment -segment_format matroska -segment_time 60 -reset_timestamps 1 'Program-%05d.mkv' <source.webm
test "$(find . -name 'Program-*.mkv' | wc -l)" = 3
head -c "$(( $(stat -c %s source.webm) * 8 / 10 ))" source.webm > interrupted.webm
sha256sum interrupted.webm > before.sha
run_muxer -nostdin -hide_banner -loglevel error -n -protocol_whitelist file -fflags +genpts+discardcorrupt -f matroska -i interrupted.webm -map 0:v:0 -map '0:a:0?' -c copy -f matroska recovered.mkv
sha256sum -c before.sha
for file in *.mkv; do
 ffprobe -v error -show_entries format=duration -of csv=p=0 "$file"
 test "$(ffprobe -v error -show_entries stream=index -of csv=p=0 "$file" | wc -l)" = 2
 ffmpeg -v error -xerror -i "$file" -f null -
done
echo 'Three independent segments and recovered recording decoded'
