# Building Omega Cast on Linux

This source snapshot builds a test-signed x64 Windows release candidate. The supplied Windows setup already contains the dependencies. Developing or rebuilding the installer needs the following tools.

- .NET SDK 10.0.405 with Windows targeting enabled. Uses Microsoft.Web.WebView2 1.0.4402.50 and .NET 10.0.16 Windows runtime packs.
- GCC and MinGW-w64 14.2 with Windows headers 12.0, NSIS 3.11 with amd64-unicode support, Python 3, unzip, sha256sum, 7-Zip.
- Install GNU make, tar and NASM 2.16 or later. For a suffixed MinGW C compiler, export CC_WIN=x86_64-w64-mingw32-gcc-posix alongside CXX. The build compiles an encoder-only static library and bundles its license and patent notice.
- Place the three unmodified downloads below in a private build directory. The build script verifies their SHA-256 values. Microsoft and Gyan update rolling download links. For a new version verify the upstream package, review release notes and licenses, update the pin and retest before shipping.

| File | Upstream |
|---|---|
| libvpx.tar.gz | [libvpx 1.17.0 source](https://deb.debian.org/debian/pool/main/libv/libvpx/libvpx_1.17.0.orig.tar.gz) |
| ffmpeg.zip | https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip (9.1 essentials, FFmpeg revision 74e4393595) |
| MicrosoftEdgeWebView2RuntimeInstallerX64.exe | https://go.microsoft.com/fwlink/?linkid=2124701 (offline x64), build snapshot https://msedge.sf.dl.delivery.mp.microsoft.com/filestreamingservice/files/d12b912b-206f-4527-a4ae-0133f69b69e6/MicrosoftEdgeWebView2RuntimeInstallerX64.exe |

```sh
export DEPS=/absolute/path/to/dependencies
export CXX=x86_64-w64-mingw32-g++-posix
bash packaging/build.sh
# Replace the path with the staging directory printed by the build.
bash packaging/verify.sh /tmp/tmp.example
```

The build publishes the .NET host, native renderer and hardware worker, stages the FFmpeg executable with the studio, creates an explicit uninstall manifest and bundles the Microsoft runtime separately. The verifier extracts setup, compares every payload file and compares the runtime installer directly. NSIS supports interactive or silent installation with /S. Keep signing material outside the source tree. For public deployment use a trusted organization certificate to sign staged binaries and the uninstaller, sign the final setup and regenerate the checksums. Do not alter third-party signed binaries.

## Authenticode

Install OpenSSL and osslsigncode 2.9. The default build creates a temporary self-signed test certificate valid for 90 days, uses SHA-256 Authenticode on the host, renderer, hardware worker, NSIS uninstaller and final installer, and verifies each against that certificate. The private key is discarded on exit. The public certificate is copied to deliverables/RC53-test.pem. Test signatures lack a trusted chain and timestamp. Never install this certificate as a trust anchor. Use the release checksum to check a downloaded installer.

For a publisher build set SIGN_MODE=publisher, SIGN_PFX to a protected certificate bundle with chain, SIGN_PASSWORD_FILE to a protected password file, and SIGN_TSA to an HTTPS RFC 3161 timestamp service. Use a secured build environment with a CA store suitable for verifying the signer and timestamp. The script stops if signing or verification fails. Do not commit credentials or put secrets in shell arguments. Hardware or cloud signing providers that require their own signing tool need a provider-specific adapter in sign.sh. Verify on clean Windows with SignTool verify /pa /all /v on each first-party binary. Confirm the intended publisher and timestamp before publishing. This branch has only been exercised with a test certificate.

## Tests

Run Node with Playwright and Chromium available. Set CHROME if the executable is outside /usr/bin/chromium. Run `node tests/mapping.cjs` with WebGL 2 available. Run `node tests/broadcast.cjs` then `bash tests/transport.sh` with SRT-enabled FFmpeg and a free loopback UDP port 19977. The listener deliberately exits before the publisher. Confirm the final decoded RGBA frame check passes. Run `node tests/plugins.cjs`, `node tests/production.cjs`, `node tests/live.cjs`, `node tests/smoke.cjs`, `node tests/multiview.cjs` and `node tests/runner.cjs`, then `bash tests/encode.sh` with FFmpeg and ffprobe installed. The latter uses a short-lived loopback RTMP receiver. FFmpeg may report end-of-stream I/O when the test publisher closes. Decode errors cause failure.

The portable protocol unit test runs as part of the build. For native Windows integration compile tests/renderer_windows.cpp with MinGW using -std=c++17 -municode -static -lgdi32. On an isolated test desktop of at least 1024 × 720, pass the full absolute path of OmegaRenderer.exe as its only argument. The test replaces the primary screen temporarily with output frames. Keep it off audience-facing monitors. It checks shared mapping, colour, freeze, bars, manual and emergency blackout and a stalled producer. OmegaRenderer.exe --check-shaders checks the HLSL without opening a display.

## Windows release gates

1. Use disposable Windows 11 x64 machines with network disconnected. Exercise setup without WebView2 and with current WebView2. Check start, shortcuts, same-version reinstallation, preservation of user data and removal. Check the installer fails cleanly with inadequate space.
2. Test the shipped FFmpeg for each selected hardware encoder. Check Windows Credential Manager load, forget and user isolation with fake keys. Verify live keys never enter project exports.
3. Verify Wall A, Wall B and stage on three extended displays plus the operator monitor. Test Ctrl+Shift+F9, F10 and F11 with both modifiers. Verify the number, position and orientation of every cabinet with the actual processors, then test blend overlap, moving scenes, disconnected monitors and mixed refresh rates. Blank each independently and check the other feed continues. Check that private messages never reach audience, portrait or recording. Verify the correct secondary monitor on mixed DPI, at 1920 × 1080 and the actual LED processor timing. Measure latency, colour, test pattern alignment and resolution. Simulate loss of producer and display. Check recovery and inspect the emergency shortcut registration.
4. Rehearse the four-camera workflow, PDF playback, graphics and portrait changes. Use a sync slate to measure audio offset and check each audio route individually. Confirm hot unplug, loss of storage and network outage do not interrupt unrelated feeds.
5. With authorized private accounts check actual feeds and termination at each provider. Complete an eight-hour simultaneous record, stream and LED test. Log actual dropped frames at the receivers, encoder errors, peak memory, disk consumption and A/V offset. Require under 0.1% local frame loss and sync within 50 ms. Current automated tests do not establish these thresholds.

Run `node tests/director.cjs` from the repository root with Playwright and Chromium available. The test uses a local studio route, mock PTZ settings and synthetic controller events. It generates a guest link without opening a receiver. On Windows, verify WebView2 permission prompts, guest audio isolation, PTZ movement and MIDI reconnection with the intended hardware before use.

Run `node tests/present.cjs` for the playlist, synthetic PowerPoint archive, confidence view and clicker checks. Set PPTX_FIXTURE to a separate two-slide .pptx with titles Opening and Closing and body text on both slides for an additional interoperability check. The offline studio bundles JSZip 3.10.1 under its MIT option. See studio/JSZip-LICENSE.txt.
Run `node tests/presentation-studio.cjs` with Python and ReportLab available for the PDF fixture. It checks timed playback, blackout cancellation, theme routing, entrance pixels, stage lookahead, playlist design validation and speaker note import.

Run `node tests/switcher.cjs` with Playwright and Chromium. Test actual NDI Webcam discovery and audio with NDI Tools and a LAN sender on Windows. Rehearse unplugging the sender, reconnecting and switching while recording. Check headphone isolation and measure dropped frames on the target 4K setup.

Run `node tests/workspace.cjs` with Playwright and Chromium. The test uses a disposable browser profile to exercise layout persistence, drag-and-drop, live scene protection, title opacity, diagnostic export and fallback after corrupting a test project. Verify WebView2 startup and shutdown behavior separately on Windows before deploying.

Run `node tests/reliability.cjs` with Playwright, Chromium, FFmpeg and ffprobe. The simulated WebView2 bridge uses two RTMP listeners on 127.0.0.1 ports 19461 and 19462. The test disconnects the primary and verifies decoded backup media and packet timestamp order. Run `bash tests/segments.sh` for segment and truncation checks. Set WINDOWS_FFMPEG to the absolute path of the packaged ffmpeg.exe with wine64 on PATH to test that muxer. The truncation test intentionally causes a premature end-of-file warning.

Run `node tests/projection.cjs` with Chromium and Playwright for color pixels, layout persistence, timing and mapping stress tests. On a dedicated Windows test desktop, compile tests/renderer_windows.cpp as a Unicode console executable linked with GDI32. Pass the full OmegaRenderer.exe path as its one argument. Set OMEGA_SOAK=1 to require continued progress over twelve five-second windows. This test covers the primary monitor and temporarily displays test colors and blackout. Keep it off production displays.

## RC31 rehearsal

Run `node tests/performance.cjs` for the sample window, sensitive field exclusion and heartbeat alarm. Run `bash tests/soak.sh` with FFmpeg and ffprobe on Linux for a 120-second synthetic local RTMP session. Set SOAK_SECONDS for 10–86400 seconds. Port 19376 must be free. The capture stays in a temporary directory. Allow roughly 650 MB per hour.

On a dedicated virtual desktop, the renderer test checks static redraws, the time from the end of the heartbeat loop to the latch (1500 ms maximum), visible blackout (1800 ms maximum), continued blackout after heartbeat restoration and a fresh picture after release. The last heartbeat precedes the end of the loop by approximately 50 ms. Set OMEGA_SOAK=1 for one minute of continuous frame submission before the safety checks.

Run `node tests/replay.cjs` for camera group filtering, direct cuts, angle switching at a shared playback time, unavailable-angle fallback, trimming, buffer isolation, playback after trimming, blackout and session cleanup. Decode the downloaded clip with `ffmpeg -v error -xerror -i /tmp/rc21clip.webm -f null -`. Check physical camera latency against a shared time reference and confirm live audio and graphics remain appropriate during replay.

The RC31 renderer test waits for an acknowledged startup picture before measuring. Run it only on an isolated test desktop. It temporarily suspends the main thread of the test renderer it launches, keeps the producer heartbeat active and checks the separate blackout window and reason 4. It then verifies recovery and a 641-pixel texture with padded row pitch. The 1,500 ms latch and 1,800 ms black limits apply to both heartbeat and render failures. Rehearse with physical displays before use.

Run `node tests/switcher.cjs` to check WebGL keying across same-size updates and a dimension change. Run `node tests/performance.cjs` to verify deferred thumbnail progress and the separate renderer alarm. Use `SOAK_SECONDS=180 bash tests/soak.sh` for three minutes of synthetic RTMP on loopback.

Run `node tests/audio-production.cjs` to check stereo loudness, independent gain, speech reduction and release, mute and stream assignment. Run `node tests/audio.cjs` for stems and `node tests/broadcast.cjs` for the Live B encoder track. On Windows, use a sync slate to check actual output delays and listen to each destination after reconnecting.

Run `node tests/performance.cjs` for deterministic pacing, preview recovery and blackout controls. Run `node tests/cadence.cjs` on a quiet system for a recorded 1080p static scene. Compare packet counts, duration and maximum gaps. The capture test checks continuity and decoding, without certifying a frame rate.

On an isolated Wine desktop run `bash tests/device-reset.sh` with MinGW and wine64 available. This compiles a separate test renderer that throws DXGI_ERROR_DEVICE_RESET once during upload. The packaged binary omits that test code. Repeat on physical Windows hardware with a second display before deployment.

Run `node tests/recording.cjs` and repeat with `DIRECT_RECORD=1` in Chromium with H.264 support. The test simulates the WebView2 bridge, checks acknowledgements and decodes real captured chunks. Run `bash tests/audio-clock.sh` for the export fixture. Set WINDOWS_FFMPEG to the packaged executable for a Wine run. On Windows, repeat on real WebView2 with direct recording, segmentation and stream destinations active.

To exercise the export against captured timing gaps, set RECORD_FIXTURE to an absolute temporary output filename for the Chromium recording test. Pass the same value to tests/audio-clock.sh. Use .mkv with DIRECT_RECORD=1 and .webm with the default codec. The script checks that the final audio and video durations differ by less than 50 ms. Use a test slate to measure actual synchronization.

Run `node tests/pipeline.cjs` with Playwright and Chromium to simulate frame acknowledgements and check simultaneous Program and portrait routing. On a Linux cross-build system with .NET 10 and Wine, set WINDOWS_FFMPEG to the Windows path of the packaged FFmpeg executable and run `FPS=24 bash tests/native-video.sh`. Repeat with FPS=30. Set LIVE=1 DURATION=15 for a local RTMP listener on port 19391. PORTABLE=1 relays the same timestamped video pipe to Linux FFmpeg. The test requires at least 90% of the requested frames and both final timestamps within 250 ms of the requested duration. The standalone test builds the Windows worker and feeds a loop of 30 JPEGs and one minute of synthetic Opus. It checks encoded packet counts and decode, independent of browser rendering. Verify the full WebView2 bridge, live server and selected hardware encoder on Windows separately.

### Windows timing test

Use Git Bash with the .NET 10 SDK, FFmpeg and ffprobe on PATH. Put the bundled ffmpeg.exe first. Run `LIVE=1 DURATION=15 FPS=24 bash tests/native-video.sh` and then `FPS=30 bash tests/native-video.sh`. Set a job timeout if running on CI. Check the decoded receiver file and the audio and video end timestamps. A clean packet count can still include repeated frames.

### RC31 rehearsal

Run `PROBE=1 DURATION=1 FPS=30 bash tests/native-video.sh` with the same Windows setup. The test requires a working x264 encode and decode, and prints each successful profile. Verify NVENC, Quick Sync and AMF separately on machines with the corresponding hardware and drivers. Repeat at the intended frame rate. Run `LIVE=1 DURATION=180 FPS=24 bash tests/native-video.sh` for the local stream. Check the final timestamps and repeat counts. A passing software test does not establish hardware availability.

Run `node tests/production.cjs` for simulated Auto startup and established-stream recovery, manual pinning, backup progression and the case where software did not pass its probe. Run `node tests/reliability.cjs` for a local RTMP interruption and backup decode.

### RC31 simultaneous output rehearsal

With the same Windows prerequisites, run `bash tests/concurrent.sh` from Git Bash. Allow at least 1 GB of temporary storage and use a job timeout. The default run launches a 180-second Program recording and local RTMP sender at 1080p24 in separate working directories. Set FPS and DURATION to change the target. Both workers have to pass the packet, timing and decode checks, and their start times must be within 10% of the capture duration. This is a standalone software encoding test.

Run `node tests/performance.cjs` to exercise pressure thresholds, recovery, manual preview control, counter reset and diagnostics redaction. On venue equipment compare both receivers with the control preview during a moving shot. Check display hotkeys and audio sync independently.

### RC31 multi-destination test

With the RC29 prerequisites, run `DUAL_LIVE=1 bash tests/concurrent.sh`. Reserve local ports 19391 and 19392. The first worker encodes a 720×1280 portrait stream with 120 ms of audio delay. The other encodes a 1920×1080 stream with no delay. The test checks receiver dimensions, monotonic track timestamps, packet counts, end timing, overlap and full decode. Silence detection expects the portrait tone to start between 100 and 170 ms, allowing for AAC priming. Check physical lip sync separately.

Run `node tests/reliability.cjs` for duplicate primary and backup route warnings, delay validation and local failover, `node tests/pipeline.cjs` for native stream and recording isolation, and `node tests/broadcast.cjs` for SRT configuration.

### RC31 integrated rehearsal

With the same Windows prerequisites, run `REHEARSAL=1 bash tests/concurrent.sh`. Reserve local ports 19391 and 19392 and allow 2 GB of temporary space. This starts three independent .NET workers on one host for native Program recording, landscape RTMP and portrait RTMP. Each file must pass full decode, packet timing and dimension checks. The test checks capture start times and the portrait tone offset.

Run `node tests/pipeline.cjs` with Chromium. The test simulates display buffers while a recording and two stream jobs deliver pictures. Check the lock, expired request, changed device state and independent restore. On an isolated Windows desktop, run the packaged renderer harness in `tests/renderer_windows.cpp`. After manual blackout it should remain black when Picture is selected without a new upload. Then verify a fresh red frame appears. Never run this harness on an audience display.

## RC32 operator checks

Run node tests/readiness.cjs and node tests/multiview.cjs with Playwright and Chromium.
The first test simulates Windows notifications and uses local sample scenes.
On Windows, check the reported recording drive space, disconnect and reconnect
a screen, then select Refresh. Confirm that overlays appear only in the studio.

## RC33 signal and retry checks

Run node tests/input-recovery.cjs with Playwright and Chromium. It injects an
oscillator into the microphone channel, samples the five buses and simulates
network loss, manual retry, cancellation, expiry and reconnection. Run node
tests/reliability.cjs separately for the local FFmpeg RTMP interruption test.

## RC34 composition checks

Run node tests/composition.cjs, node tests/graphics.cjs and node tests/switcher.cjs
with Chromium and Playwright. Check split boundaries and title placement on
the intended physical outputs. Rehearse animated removal and immediate clearing
while a scheduled transition runs.

## RC35 operator controls

Run node tests/operator.cjs, node tests/replay.cjs and node tests/camera.cjs
with Chromium and Playwright. Rehearse operator focus, camera group paging,
returning from a paused replay and emergency blackout on the target Windows system.

## RC36 timing checks

Run node tests/playlists.cjs, node tests/runner.cjs, node tests/present.cjs
and node tests/presentation-studio.cjs using Chromium and Playwright.
Verify the local clock and run a short playlist on the target PC with real
media, stage output, a clicker and a recording in progress.

## RC37 render checks

Run node tests/render-load.cjs and node tests/performance.cjs under Playwright
and Chromium. The first test counts Wall A and portrait render calls over
120 simulated 30 fps ticks, forcing revision changes on each tick. It verifies
normal and Economy tile cadence, then connects simulated outputs and checks
all 120 submissions. These counts measure scheduling, not GPU throughput.
On Windows, compare reports at the venue resolution with moving video,
hardware encoding, connected displays and private receiver playback.

## RC38 interface checks

Run `node tests/interface.cjs` with Playwright and Chromium installed. Set CHROME to override /usr/bin/chromium. The test checks five viewport sizes, search and type filters, cue selection and canvas pixel isolation using the sample project.

## RC39 video I/O

The cross-build compiles engine/hardware.cpp and links Windows COM libraries. No vendor redistributables are staged. Run `node tests/hardware.cjs` with Chromium to exercise the simulated host and run `OmegaHardware.exe scan` in a Windows terminal to inspect device discovery. The build runs tests/wire.cpp for SDI pixel conversion and NDI stride handling.

For acceptance on Windows, install the x64 NDI Runtime and Blackmagic Desktop Video. On a private LAN, send moving bars with frame IDs into each input and check a different receiver or SDI analyzer on each output. Test every intended rate, card profile and connector. Verify chroma, black/white levels, aspect, pacing, disconnect, reconnect, blackout, cold start and shutdown. Exercise simultaneous streams and recording. Do not approve a live installation from the simulated tests alone.

## RC40 embedded audio checks

Run `node tests/hardware.cjs` with Chromium and Playwright. Compile the Windows test with `x86_64-w64-mingw32-g++ -std=c++17 -O2 -static tests/hardware_windows.cpp -lole32 -loleaut32 -luuid -o hardware-test.exe`. Run it on Windows or Wine. It checks frame counts, fractional rates, clock mismatch, wrapping, silence and delays without vendor libraries.

On the target Windows system, send distinct left and right tones and a flash with an aligned click. Check capture and output on independent NDI and SDI receivers. Measure offset before and after trim, then again after an hour at 29.97 and 59.94. Test master mute, independent blackout, cable loss, driver interruption and operator reconnection. Verify that delayed material does not replay after blackout. Record driver versions and actual receiver measurements before deployment.

## RC41 sports checks

Run `node tests/sports.cjs`, `node tests/replay.cjs`, `node tests/director.cjs` and `node tests/operator.cjs` with Chromium and Playwright. Decode the speed export with `ffmpeg -v error -i /tmp/sports41.webm -f null -`. On the Windows production machine, rehearse three moving views, continuous recording and the intended outputs. Confirm that a second event captured during replay contains the live picture. Monitor memory, render misses, actual capture cadence and the scoreboard on each receiver.

## RC43 Full HD replay

Full HD capture requires WebCodecs VP8 and Opus encoding and AudioWorklet. Studio blocks playout when either track is missing or final packet timestamps differ by more than 250 ms. Export the clip to inspect it.

Run `node tests/disk-replay.cjs`, then `python3 tests/replay-sync.py` with FFmpeg and ffprobe on PATH. The browser records a green flash and a tone into the same WebM. The decode test checks both streams, compares onset timestamps and fails at an absolute offset of 150 ms or more. This is a coarse regression guard. Check a sync slate and the actual receiver on the intended Windows workstation. Test low storage and profile persistence, master mute, recorded versus live commentary, continued live capture, closing during a save, and an interrupted playback. Check for missing action at recording boundaries before relying on a segmented recorder.

Run `node tests/angles-hd.cjs` followed by `python3 tests/angles-hd.py` on the Linux test host. The first test uses three sample scenes, checks encoder identity across a cut and exercises trim persistence and return to live. The second decodes six WebM files and checks keyframes, dimensions, distinct pictures, decoded audio and frame timestamps. Repeat with moving cameras on the Windows system while monitoring GPU video encode activity. The WebCodecs preference alone cannot verify hardware use.

## RC44 replay

Run `node tests/replay-native.cjs` for the simulated slot test and repeat the RC43 capture tests for live angle switching. Build `tests/native-replay.cpp` as a static x64 console executable with MinGW g++ -std=c++17 -O2 -static. Place it beside OmegaReplay.dll in an isolated writable folder. Run it there and decode moving.ivf with FFmpeg. This measures synthetic input generation, CPU conversion, encoding and file writes. It excludes UI rendering and WebView2 copies.

On the Windows bench select Native C++ and verify that each enabled camera can be recorded, stopped and restarted. Monitor real capture fps, overload, close during encode, muted alternate views, clock drift, and return to live. Repeat with Auto codec and verify the actual video encode engine in Task Manager. A browser support result is only a preference.

## RC45 replay performance checks

- Run `bash tests/qsv-pipe.sh` with the .NET 10 SDK, FFmpeg and ffprobe. This checks the managed pipe using software VP9 and tries a Quick Sync startup. On hosts without QSV the device check should reject it.
- Run `node tests/replay-native.cjs`, `node tests/replay-fallback.cjs` and `node tests/replay-soak.cjs`. The fallback test simulates the native host. The sustained run reports browser capture throughput for at least 30 seconds, including queue skips. Its integrity checks can pass even when the 30 fps goal is missed.
- Build and run tests/native-replay.cpp as described for RC44. It now schedules 900 pictures at 30 fps and counts completions after their individual deadlines. Use ffprobe to count decoded frames. The build compares the optimized BT.601 conversion to the scalar reference with tests/replay-pixels.cpp.
- On Windows, select Intel QSV on a VP9 encode-capable Intel adapter, check the displayed backend and Task Manager video encode activity, and compare sustained capture, motion, receiver sync and storage usage with Native C++ and Auto codec. Check single and multiple angles, a driver interruption, manual saves, and restart. Confirm that an unavailable device falls back before recording starts.

## RC46 replay and output tests

Run the following commands from the repository root. Use FFmpeg with libaom and libvpx and install Playwright and Chromium. The test fixture directory is temporary.

```bash
export REPLAY_FIXTURES=$(mktemp -d)
bash tests/qsv-pipe.sh
node tests/replay-fallback.cjs
ffmpeg -v error -xerror -i "$REPLAY_FIXTURES/export.webm" -f null -
node tests/angles-hd.cjs
python3 tests/angles-hd.py
REPLAY_STRESS=1 node tests/broadcast.cjs
ffmpeg -v error -xerror -i /tmp/direct7.mkv -f null -
```

The managed pipe checks both VP9 and AV1 with software codecs, then attempts the three vendor encoders. The simulated bridge exercises NVIDIA mid-capture failure, AMD and Intel startup rejection, and CPU fallback. The extended broadcast test holds a local browser encoder open with a simulated output bridge for at least 90 seconds during replay capture. It does not transmit to a platform.

Build checks cover 112 mapped texture layouts and untouched padding. On physical Windows equipment, measure Direct3D upload timing and check calibration, blackout, device reset, alignment and recovery. Exercise each vendor encoder on supported drivers. Check motion, keyframe independence, audio, storage and recovery during a private long-duration stream.

## RC47 compositor, memory and endurance

Run `node tests/composite.cjs` for shared-buffer ownership, frame reuse and diagnostic priorities. Run `node tests/performance.cjs` in Chromium for the real canvas producer with a simulated GPU port. Run `node tests/mux-benchmark.cjs /path/to/rc46` from the RC47 root to compare Blob construction and median time for 13 iterations, plus byte equality across VP8 and multi-cluster AV1 fixtures. Times vary with hardware and load.

Cross-compile `tests/composite.cpp` with the same flags and libraries as engine/renderer.cpp and run the test executable on Windows. It reads back nine shader results before presentation, including a cached pair, an alpha change and a normal frame. On an extended physical display, verify fades, wipes, Barn doors, Hold, calibration, emergency blackout and release during a transition. Recheck with a mapped wall, live graphics, video, WARP, an LED preview and multiview to exercise canvas fallback. Verify available RAM against Windows counters.

`REPLAY_STRESS=1 node tests/broadcast.cjs` samples the simulated sender every ten seconds for 18 intervals while recording replay. Override REPLAY_STRESS_INTERVALS with an integer of at least nine. The harness retains media in memory. Monitor resource usage and use a real receiver for longer tests. Decode /tmp/direct7.mkv with FFmpeg and check monotonically increasing packet timestamps per stream. Rehearse a full show with the intended encoders, real cameras, a private stream and a separate receiver before relying on it.

## RC48 camera and endurance checks

Run the RC47 compositor checks with the current renderer and studio together. The new payload has two 32-bit layer IDs before the RGBA planes. Test independent ID changes and all ten pixel readbacks. In Chromium, tests/performance.cjs creates a live 1920 × 1080 capture track and checks direct input, transformed fallback, native fallback, blackout and GPU transition eligibility. Run tests/replay-native.cjs to check profile selection with positive and unavailable capability reports.

Run `BROADCAST_SOAK=1 node tests/broadcast.cjs` for 720 ten-second intervals. Chromium feeds its H.264 and Opus output to local FFmpeg. The simulated host acknowledges each write and sends synthetic status updates. The test fails on a job replacement, stalled decoder, replay error, missing retained clips, decoder error or short output. It keeps no full-show file. Set REPLAY_STRESS_INTERVALS to a smaller value of at least nine for a smoke test. Verify a real network receiver, audio sync and sustained frame rate separately.

## RC49 native group and hardware checks

Run `node tests/replay-batch.cjs` to check simultaneous copy completion, timestamps and release during a pending transfer. Run `bash tests/replay-group.sh` with .NET 10 and FFmpeg to exercise the real host scheduler with three pinned mappings and software VP9 encoders. The shared slot remains owned by the worker until both the pipe write and the validated response have completed. Do not resize the slot without updating both sides.

Before rehearsal, run **Performance → Test GPU sharing** or `OmegaRenderer.exe --check-sharing`. The tool creates two hardware devices on the default adapter, uses a keyed mutex to alternate access to one 1920 × 1080 texture and checks six center pixels. Exit 0 means all colors matched. Codes 10–11 indicate device creation or adapter failure, 12 sharing unavailable, 13 staging resource failure, 14 synchronization failure, 15 readback failure and 16 pixel mismatch.

On the intended Windows computer, select each hardware encoder in turn. Arm three views and move all cameras. Record per-view frame rates, queue depths, latency and skipped submissions under normal show load. Check that every view survives a segment cut, blackout, source loss and device recovery. Export the diagnostic report. Check timestamps, motion and audio at a separate receiver.

## RC50 encoder selection, replay reuse and backup recovery

Run `PORTABLE=1 PROBE=1 FPS=30 DURATION=2 bash tests/native-video.sh` for a local FFmpeg measurement. Repeat with 24 and 60 or use the Windows Settings panel on the target machine. The benchmark uses 1080p testsrc2 at 6 Mbps for two seconds of video per encoder. Timing includes startup and drain. Only exact decoded frame counts qualify. Check the selected profile, driver behavior and CPU headroom under simultaneous recording and streaming.

Create a scratch directory, set REPLAY_FIXTURES to its absolute path and export it. Run `bash tests/qsv-pipe.sh` followed by `node tests/replay-still.cjs`. The latter uses a simulated adapter backed by real AV1 keyframes. The alternate angle changes halfway through the test. Both output tracks must decode, preserve timestamps and match their source pictures. Run `node tests/performance.cjs` for direct capture, canvas fallback, resize normalization and blackout isolation.

Run `node tests/production.cjs` for simulated ranking and encoder failure. Run `node tests/reliability.cjs` for local RTMP interruption and backup decoding. On the production machine, repeat with private primary and backup destinations and a separate receiver. Verify that the selected audio bus, delay and routing persist. Observe any interruption during reconnect.

## RC51 studio checks

Run `node tests/studio51.cjs` with Playwright and Chromium. Set `CHROME` for another Chromium executable and optionally point `SHOTS` to an existing screenshot directory. Tests use the bundled sample show, a simulated host and placeholder destinations. The start confirmation is dismissed. Check the same layouts at Windows display scaling settings on the intended workstation before a live show.

## RC52 panel and audio bench

Run `node tests/studio52.cjs` with the RC51 browser prerequisites. The test opens two more Chromium pages in the same context and uses the studio session identifier. It tests the UI message path. It does not launch Windows tool windows.

On the target Windows 11 x64 workstation, record the GPU and driver, WebView2 version, audio interface, output cards, display scaling and sample rate. Use a private test show, a downstream monitor and a physical blackout switch. Retain a copy of the exported diagnostics before and after each run.

1. Start with three extended displays. Detach the mixer and scene cues to the spare operator screen. Check mute, fader, and keyboard focus at 100%, 125% and 150% scaling. Open a studio dialog. Verify both panels lock, then unlock when it closes. Close and reopen each window.
2. Put a recognizable test pattern on the audience output. Verify the tool panels minimize when moved onto a reserved output and when their display becomes reserved. Check an actual receiver during the move. A visible desktop or control window fails the run.
3. Feed a left/right identification signal into Media. Save A with centered pan, B with the Live B media send reduced and panned left. Record both receiver feeds while switching A/B and undoing. Check the 250 ms ramp, unchanged Live A, master mute, and isolation of disabled routes. Check for clicks and sync drift.
4. Import a JPEG thumbnail, export the show and open it on a second computer. Confirm only the source shelf uses the thumbnail. Check Preview, Program, LED and an independent recording against the original source.
5. Use Performance to test GPU sharing while idle. Run the intended NDI or SDI sources, encoder and audience routes with panels open. Check the receiver after cable loss and reconnection. Archive the diagnostics, duration, dropped frame counts, receiver A/V offset and observed recovery time. Record untested devices explicitly.

## RC53 graphics rehearsal

Run `node tests/studio53.cjs` with Playwright and Chromium. The optional SHOTS directory receives designer and playlist screenshots. Run graphics.cjs, composition.cjs, present.cjs and presentation-studio.cjs separately for the existing layer, wall and timed presentation checks.

On the target Windows machine, configure separate Program, portrait and LED outputs. Import the CSV and JSON samples under docs. Take a different row to each output. Verify that replacing the table or selecting a new row leaves every live title unchanged. Reopen the show and confirm the saved template prompts for missing fields until the correct table is loaded. Check clock rollover, animation smoothness, long names, font fallback and clearance from LED seams on the receivers. Search a long playlist and verify Preview actions leave Program unchanged. Repeat with hardware encoding active.
