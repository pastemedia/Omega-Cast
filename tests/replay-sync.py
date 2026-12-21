"""Measure the green flash and tone written by tests/disk-replay.cjs."""
import json
import re
import subprocess
import sys

path = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hd42.webm'
streams = json.loads(subprocess.check_output([
    'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', path
]))['streams']
assert any(s['codec_name']=='vp8' and s['width']==1920 and s['height']==1080 for s in streams)
assert any(s['codec_name']=='opus' and s['sample_rate']=='48000' and s['channels']==2 for s in streams)
report = subprocess.run([
    'ffmpeg', '-hide_banner', '-i', path,
    '-vf', 'scale=16:16,signalstats,metadata=mode=print:key=lavfi.signalstats.YAVG',
    '-af', 'silencedetect=n=-40dB:d=0.15', '-f', 'null', '-'
], check=True, capture_output=True, text=True).stderr
tone = float(re.search(r'silence_end: ([\d.]+)',report)[1])
picture = None
previous = 0
for line in report.splitlines():
    timestamp = re.search(r'pts_time:([\d.]+)',line)
    if timestamp:
        current = float(timestamp[1])
    level = re.search(r'YAVG=([\d.]+)',line)
    if level:
        if float(level[1]) > 155:
            picture = current
            break
        previous = current
assert picture is not None and previous > 0
print(f'1920x1080 VP8, stereo 48 kHz Opus. Flash {picture:.3f}s, tone {tone:.3f}s, audio offset {(tone-picture)*1000:+.1f} ms')
# A coarse integration guard, not a lip sync certification.
assert abs(tone-picture)<0.150

packets = json.loads(subprocess.check_output([
    'ffprobe','-v','error','-show_packets','-of','json',path
]))['packets']
def timestamps(kind):
    return [float(p['pts_time']) for p in packets if p['codec_type']==kind]
v,a = timestamps('video'),timestamps('audio')
print(f'Last packet separation {abs(v[-1]-a[-1])*1000:.1f} ms, {(len(v)-1)/(v[-1]-v[0]):.1f} fps')
assert abs(v[-1]-a[-1]) <= .250
