"""Decode the two three-camera cuts exported by angles-hd.cjs."""
import hashlib
import json
import subprocess

for start in (0, 3):
    audio, pictures, cadence = set(), set(), set()
    for n in range(start, start + 3):
        path = f'/tmp/view43-{n}.webm'
        def run(*args):
            return subprocess.check_output(['ffmpeg', '-v', 'error', '-xerror', '-i', path, *args, '-'])
        video = json.loads(subprocess.check_output([
            'ffprobe', '-v', 'error', '-select_streams', 'v', '-show_packets',
            '-show_streams', '-of', 'json', path]))
        stream = video['streams'][0]
        assert (stream['width'], stream['height']) == (1920, 1080)
        packets = video['packets']
        assert packets[0]['pts'] == 0 and 'K' in packets[0]['flags']
        cadence.add(tuple(p['pts'] for p in packets))
        audio.add(hashlib.sha256(run('-map', '0:a', '-f', 's16le')).digest())
        pictures.add(hashlib.sha256(run('-map', '0:v', '-vf', 'scale=64:36', '-f', 'rawvideo')).digest())
    assert len(cadence) == len(audio) == 1
    assert len(pictures) == 3
    times = cadence.pop()
    print(f'3 unique angles, identical PCM and timestamps, {len(times)} frames, {(len(times)-1)*1000/times[-1]:.1f} fps')
