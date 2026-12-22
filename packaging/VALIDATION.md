# 1.0.0 validation record

Installer SHA-256

`8abe84f869f683b836d0351b6569da9c4be06f3b94be90fad207f0e7ae6829a7`

Test certificate

`sha256 Fingerprint=1A:D4:6E:01:69:20:A8:E6:6C:35:53:73:8C:87:25:00:3E:11:03:81:93:F3:A4:82:52:37:56:19:89:94:32:EA`

- The test-signed installer passed extraction and payload comparison. Six Authenticode signatures verified against the temporary test certificate. Wine with simulated WebView2 registration installed RC53, upgraded it to 1.0.0 and removed 1.0.0. The native protocol and wire tests ran during the Windows cross-build.
- Simulated an interrupted swap with a foreign file in staging. Setup restored the RC53 payload and refused to activate the contaminated staging directory. After removing the test marker, the upgrade matched the packaged 1.0.0 files.
- All 45 existing browser programs passed across runs. The initial three-angle HD run under concurrent compilation flagged a 669 ms mismatch. The unchanged test passed in isolation. The new import test passed, along with repeat checks for smoke, workspace, performance, studio51 and studio53.
- The cross-build matched 1,048,576 scalar reference pixels and passed 112 upload layout cases. See the [audit](AUDIT-v1.md) for measurement methods, known limitations and remaining hardware validation.

# RC53 validation record

Installer SHA-256

`36c12a87705cfb4f71b3c357e92b25094fd5b22d310d56a9b2252e71f3ce4d86`

Test certificate

`sha256 Fingerprint=98:78:FF:CE:C8:E6:E2:CA:3D:AD:8E:02:22:7C:85:65:DF:0C:AB:53:AF:9D:5E:8B:FE:AF:79:90:42:52:B2:FB`

- The test-signed installer passed extraction and payload comparison. Six Authenticode signatures verified against the temporary test certificate. Wine with simulated WebView2 registration installed RC52, upgraded it to RC53 and removed RC53. The native protocol and wire tests ran during the Windows cross-build.
- The workspace, sports, replay, director, interface, hardware, audio, audio production and performance regression suites passed.
- The new studio test exercised four visually distinct layouts, CSV and JSON binding, invalid import recovery, missing-field blocking, draft isolation, clock cache refresh and filtered cue browsing. Existing graphics, composition, presentation, presentation design and the previous two studio suites passed. The RC51 thumbnail wait timed out twice while browser tests or packaging ran concurrently. It passed in isolation with the original timeout.
- The cross-build matched 1,048,576 scalar reference pixels and passed 112 upload layout cases.

The UI tests used sample media and a simulated native bridge. Physical Windows devices, receiver timing, real account ingest and an extended endurance run remain unverified for this release.

# RC52 validation record

Installer SHA-256

`67d87ff2880f02b18a264c450ca330f3e6ac52cc6d86b350624dfed191f55a56`

Test certificate

`sha256 Fingerprint=F6:C4:EE:63:16:3A:87:00:B9:03:3B:30:04:DB:CF:B2:93:2B:A4:49:35:17:E9:6E:DE:94:D4:3F:99:8E:9A:84`

- The test-signed installer passed extraction and payload comparison. Six Authenticode signatures verified against the temporary test certificate. Wine with simulated WebView2 registration installed RC51, upgraded it to RC52 and removed RC52. The native protocol and wire tests ran during the Windows cross-build.
- The workspace, sports, replay, director, interface, hardware, audio, audio production and performance regression suites passed.
- The RC52 suite verified a saved thumbnail through reload and clearing, two simulated panel windows, live fader and mute control, stale cue rejection, preview isolation in direct-cut mode, panel locking, saved snapshots, canceled recall, confirmed recall, undo and manual send adjustment. The earlier RC51 desktop layout and broadcast setup checks also passed.
- Production routing and local primary retry with decoded RTMP backup passed.
- The cross-build matched 1,048,576 scalar reference pixels and passed 112 upload layout cases.

The UI tests used sample media and a simulated native bridge. Physical Windows devices, receiver timing, real account ingest and an extended endurance run remain unverified for this release.

# RC51 validation record

Installer SHA-256

`7b219d7a94d6eb764b694f0c2323a718249f84fe68f96753126f9f51dd342d63`

Test certificate

`sha256 Fingerprint=89:A7:CC:40:1D:F8:7A:08:DA:58:50:40:77:DC:BD:CA:14:B8:02:5D:61:4E:AB:FF:73:B7:D9:EE:3F:50:2E:67`

- The test-signed installer passed extraction and payload comparison. Six Authenticode signatures verified against the temporary test certificate. Wine with simulated WebView2 registration installed RC50, upgraded it to RC51 and removed RC51. The native protocol and wire tests ran during the Windows cross-build.
- The workspace, sports, replay, director, interface, hardware, audio, audio production and performance regression suites passed.
- The RC51 Chromium suite checked 1280×720, 1440×960 and 1920×1080 layouts, light and dark themes, four and eight slots, page-relative shortcuts, Program location, saved preferences and poster replacement. Setup skipped a simulated active destination and preserved the selected audio bus. Dismissing the publish confirmation left streams stopped.
- Production routing and local RTMP recovery passed. The backup decoded with 439 ordered audio packets after an interruption and primary retry.
- The cross-build matched 1,048,576 scalar reference pixels and passed 112 upload layout cases.

The UI tests used sample media and a simulated native bridge. Physical Windows devices, receiver timing, real account ingest and an extended endurance run remain unverified for this release.

# RC50 validation record

Installer SHA-256

`adbcec15b3d2589e8586856cc0ab5a6a955ff1d2a189eeeffd21dfd702739e35`

Test certificate

`sha256 Fingerprint=EE:72:7D:1E:97:FA:82:3C:7C:83:B4:1D:F9:C6:6D:86:15:20:AE:10:56:D2:D2:09:DA:53:35:62:43:D5:BE:C4`

- The test-signed installer passed extraction and payload comparison. Six Authenticode signatures verified against the temporary test certificate. Wine with simulated WebView2 registration installed RC49, upgraded it to RC50 and removed RC50. The native protocol and wire tests ran during the Windows cross-build.
- The workspace, sports, replay, director, interface, hardware, audio, audio production and performance regression suites passed.
- The software transport decoded 12 VP9 and 12 AV1 frames. Chromium cued an AV1 clip from the software fixture and FFmpeg decoded the exported 1080p WebM with Opus. The simulated bridge tested NVIDIA mid-recording failure, fresh CPU capture, and Intel and AMD startup rejection. These checks do not establish performance with the physical devices.
- All 112 texture upload layout cases passed, including alignment, driver padding, software fallback and guard bytes. The native Direct3D renderer cross-compiled. No physical display or GPU timings were available.
- On Linux, the .NET H.264 benchmark verified 60 decoded frames at the 1080p30 setting. The software encoder measured 75.6 fps including startup and drain. No vendor encoder passed on this host. Simulated profile results exercised Quick Sync to NVENC to software fallback and kept the network retry budget intact.
- A local FFmpeg RTMP primary was interrupted. A primary retry and switch to the backup produced decodable video and 410 ordered audio packets. No public platform was contacted.
- Chromium exercised direct 1080p video transfer into a native-style slot, canvas fallback, resolution normalization and shared blackout. Two simulated AV1 views used 14 adapter submissions for 24 frames. Ten repeated stills reused independent keyframes, with matching source bytes and fresh timestamps. FFmpeg decoded both tracks. The three-worker managed VP9 harness also passed.
- Ten Direct3D pixel checks passed under Wine. The renderer returned code 12 for shared textures on the virtual display. Native replay still transfers RGBA through shared system memory. Real hardware throughput and GPU texture sharing remain unverified.

The earlier two-hour soak was run on RC48. It was not repeated on RC50.

- Chromium kept all three video encoder instances across a cut. The test checked adjacent segment offsets, saved a frame range on an alternate view, reloaded, verified the in point and watched a take return live. FFmpeg decoded six exported files and checked dimensions, opening keyframes, distinct sample pictures, audio and frame timing within each set.

3 unique angles, identical PCM and timestamps, 9 frames, 2.7 fps
3 unique angles, identical PCM and timestamps, 14 frames, 3.4 fps

Three separate Program-only recordings checked with a synthetic flash and tone. Positive offset means that audio followed the flash.

1920x1080 VP8, stereo 48 kHz Opus. Flash 1.015s, tone 1.026s, audio offset +11.4 ms
Last packet separation 17.0 ms, 12.4 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.023s, tone 1.069s, audio offset +45.9 ms
Last packet separation 48.0 ms, 7.9 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.156s, tone 1.227s, audio offset +70.7 ms
Last packet separation 59.0 ms, 4.4 fps

The flash and multicamera tests used sample scenes, Chromium on a virtual Linux host and automatic encoder selection. They cannot verify Windows GPU acceleration, moving camera synchronization, frame-exact playout, uninterrupted long recordings or performance on real broadcast hardware. Use the installer for controlled rehearsals only.

# RC49 validation record

Installer SHA-256

`86f114c27ca3ce951ba6a76a84d3bffb0e006e423233b9098d7fc3e8290e5567`

Test certificate

`sha256 Fingerprint=D8:52:0D:52:6D:39:0C:84:AB:ED:C7:BA:BA:6D:B1:41:CD:57:28:AA:A3:37:9D:4F:20:20:8E:C2:7A:A2:2D:CC`

- The test-signed installer passed extraction and payload comparison. Six Authenticode signatures verified against the temporary test certificate. Wine with simulated WebView2 registration installed RC48, upgraded it to RC49 and removed RC49. The native protocol and wire tests ran during the Windows cross-build.
- The workspace, sports, replay, director, interface, hardware, audio, audio production and performance regression suites passed.
- The software transport decoded 12 VP9 and 12 AV1 frames. Chromium cued an AV1 clip from the software fixture and FFmpeg decoded the exported 1080p WebM with Opus. The simulated bridge tested NVIDIA mid-recording failure, fresh CPU capture, and Intel and AMD startup rejection. These checks do not establish performance with the physical devices.
- All 112 texture upload layout cases passed, including alignment, driver padding, software fallback and guard bytes. The native Direct3D renderer cross-compiled. No physical display or GPU timings were available.
- The browser batch test held the first two completed copies until the third arrived, published one group with a common timestamp, accepted packets out of order and released pending mappings safely during shutdown. A .NET harness used pinned buffers and three simultaneous FFmpeg software VP9 encoders. It rejected a missing slot and returned 12 packets with distinct pictures across views. Physical multicamera hardware and vendor GPU drivers were unavailable.
- Wine on a virtual display passed ten Direct3D compositor pixel checks and compiled the production shaders. The two-device texture probe returned code 12, indicating that the shared texture or keyed mutex was unavailable. A successful sharing transfer still needs a physical Windows adapter. The probe is isolated from the live replay path.
- RC49 sends a single bridge command per native multicamera picture group. The FFmpeg transport no longer retains a managed 8,294,400-byte frame array per angle or explicitly copies a whole input through Marshal.Copy. Startup still uses a temporary probe array. Process memory consumption and end-to-end throughput gains were not measured.

The two-hour soak in the preceding record was run on RC48. It was not repeated on RC49.

- Chromium kept all three video encoder instances across a cut. The test checked adjacent segment offsets, saved a frame range on an alternate view, reloaded, verified the in point and watched a take return live. FFmpeg decoded six exported files and checked dimensions, opening keyframes, distinct sample pictures, audio and frame timing within each set.

3 unique angles, identical PCM and timestamps, 9 frames, 1.8 fps
3 unique angles, identical PCM and timestamps, 19 frames, 4.0 fps

Three separate Program-only recordings checked with a synthetic flash and tone. Positive offset means that audio followed the flash.

1920x1080 VP8, stereo 48 kHz Opus. Flash 1.053s, tone 1.056s, audio offset +2.6 ms
Last packet separation 14.0 ms, 11.9 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.152s, tone 1.176s, audio offset +23.7 ms
Last packet separation 49.0 ms, 8.7 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 0.970s, tone 0.954s, audio offset -15.7 ms
Last packet separation 60.0 ms, 8.6 fps

The flash and multicamera tests used sample scenes, Chromium on a virtual Linux host and automatic encoder selection. They cannot verify Windows GPU acceleration, moving camera synchronization, frame-exact playout, uninterrupted long recordings or performance on real broadcast hardware. Use the installer for controlled rehearsals only.

# RC48 validation record

Installer SHA-256

`d2f0536e20288c51dd7737051d02a91d45fd5a6dc0f1c3cef8f05e0bca31f46e`

Test certificate

`sha256 Fingerprint=22:22:E7:F4:63:CB:3C:A6:12:C5:43:FC:99:F6:EB:6B:6C:6E:93:B5:5D:9E:5C:6C:49:DC:C7:0E:6C:67:8C:3E`

- The test-signed installer passed extraction and payload comparison. Six Authenticode signatures verified against the temporary test certificate. Wine with simulated WebView2 registration installed RC47, upgraded it to RC48 and removed RC48. The native protocol and wire tests ran during the Windows cross-build.
- The workspace, sports, replay, director, interface, hardware, audio, audio production and performance regression suites passed.
- The software transport decoded 12 VP9 and 12 AV1 frames. Chromium cued an AV1 clip from the software fixture and FFmpeg decoded the exported 1080p WebM with Opus. The simulated bridge tested NVIDIA mid-recording failure, fresh CPU capture, and Intel and AMD startup rejection. These checks do not establish performance with the physical devices.
- All 112 texture upload layout cases passed, including alignment, driver padding, software fallback and guard bytes. The native Direct3D renderer cross-compiled. No physical display or GPU timings were available.
- Ten Direct3D pixel checks passed under Wine on a virtual display, including changing one texture while retaining the other. Chromium checked a live 1080p canvas capture stream, direct WebCodecs input, transforms, shared blackout and native fallback. The direct path avoids an intermediate 1920 × 1080 RGBA canvas per qualifying input. Internal browser and driver copies were not measured. Profile probes were simulated.
- The same Chromium broadcast job advanced at all 720 checkpoints over 7217.9 seconds. A local FFmpeg process consumed the live Matroska stream and decoded 165,230 video frames over 7221.27 media seconds. All six retained replay clips passed coverage checks. Replay averaged 14.02 fps with 16,199 busy skips. Sender telemetry was simulated. No platform or network delivery was tested. Other tests and the Windows cross-build shared this four-core host during part of the run.

[All 720 ten-second samples](RC48-endurance.csv)

- Chromium kept all three video encoder instances across a cut. The test checked adjacent segment offsets, saved a frame range on an alternate view, reloaded, verified the in point and watched a take return live. FFmpeg decoded six exported files and checked dimensions, opening keyframes, distinct sample pictures, audio and frame timing within each set.

3 unique angles, identical PCM and timestamps, 8 frames, 1.8 fps
3 unique angles, identical PCM and timestamps, 19 frames, 4.2 fps

Three separate Program-only recordings checked with a synthetic flash and tone. Positive offset means that audio followed the flash.

1920x1080 VP8, stereo 48 kHz Opus. Flash 1.056s, tone 1.066s, audio offset +10.2 ms
Last packet separation 60.0 ms, 10.0 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.028s, tone 1.037s, audio offset +8.9 ms
Last packet separation 58.0 ms, 10.4 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.247s, tone 1.296s, audio offset +48.6 ms
Last packet separation 50.0 ms, 5.1 fps

The flash and multicamera tests used sample scenes, Chromium on a virtual Linux host and automatic encoder selection. They cannot verify Windows GPU acceleration, moving camera synchronization, frame-exact playout, uninterrupted long recordings or performance on real broadcast hardware. Use the installer for controlled rehearsals only.

# RC47 validation record

Installer SHA-256

`61b419acad00cc967e50df72f47eac61b42fdbb3f079345eb351c72ec0eef205`

Test certificate

`sha256 Fingerprint=33:D5:31:1A:36:DB:CE:3A:66:CF:97:AE:90:7E:5F:7D:01:CA:6F:56:3A:FD:D2:13:CC:A8:57:BD:02:97:04:A0`

- The test-signed installer passed extraction and payload comparison. Six Authenticode signatures verified against the temporary test certificate. Wine with simulated WebView2 registration installed RC46, upgraded it to RC47 and removed RC47. The native protocol and wire tests ran during the Windows cross-build.
- The workspace, sports, replay, director, interface, hardware, audio, audio production and performance regression suites passed.
- The software transport decoded 12 VP9 and 12 AV1 frames. Chromium cued an AV1 clip from the software fixture and FFmpeg decoded the exported 1080p WebM with Opus. The simulated bridge tested NVIDIA mid-recording failure, fresh CPU capture, and Intel and AMD startup rejection. These checks do not establish performance with the physical devices.
- All 112 texture upload layout cases passed, including alignment, driver padding, software fallback and guard bytes. The native Direct3D renderer cross-compiled. No physical display or GPU timings were available.
- Wine on a virtual display compiled the shaders and returned the expected colors at all nine sampled pixels. No physical GPU, WebView2 or LED scanout was tested. Chromium with a simulated port submitted distinct images, reused the pair and returned to normal dimensions.
- For a synthetic 800-packet segment, 13 Node runs per version gave 26.65 ms median assembly time in RC46 and 7.93 ms in RC47. Blob constructions fell from 1,671 to one. VP8 and multi-cluster AV1 outputs matched byte for byte. This measures mux assembly and object count only. Whole-process memory and CPU consumption remain unmeasured.
- In 180.88 seconds of local Chromium replay capture, one simulated broadcast job advanced through 18 checkpoints. Six retained clips passed coverage checks. Replay averaged 12.56 fps with 533 busy skips. FFmpeg decoded 3,963 H.264 pictures and 2,900 Opus frames without errors. No timestamp reversals were found. Final packet timestamps were 183.641 and 183.644 seconds. Sender feedback was simulated. No live network or platform delivery was tested.

- Chromium kept all three video encoder instances across a cut. The test checked adjacent segment offsets, saved a frame range on an alternate view, reloaded, verified the in point and watched a take return live. FFmpeg decoded six exported files and checked dimensions, opening keyframes, distinct sample pictures, audio and frame timing within each set.

3 unique angles, identical PCM and timestamps, 7 frames, 1.6 fps
3 unique angles, identical PCM and timestamps, 18 frames, 4.3 fps

Three separate Program-only recordings checked with a synthetic flash and tone. Positive offset means that audio followed the flash.

1920x1080 VP8, stereo 48 kHz Opus. Flash 1.087s, tone 1.125s, audio offset +37.9 ms
Last packet separation 25.0 ms, 14.4 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 0.983s, tone 1.034s, audio offset +51.2 ms
Last packet separation 49.0 ms, 11.4 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.034s, tone 1.067s, audio offset +32.6 ms
Last packet separation 25.0 ms, 15.7 fps

These short tests used sample scenes, Chromium on a virtual Linux host and automatic encoder selection. They cannot verify Windows GPU acceleration, moving camera synchronization, frame-exact playout, uninterrupted long recordings or performance on real broadcast hardware. Use the installer for controlled rehearsals only.

# RC46 validation record

Installer SHA-256

`17d4489122986824efa52b4bf4dc07aca1a68dafa4a799e7ac4d018dffcc6f98`

Test certificate

`sha256 Fingerprint=08:40:2A:F6:46:1F:2F:C4:4B:6F:7E:E1:75:CE:B0:26:7B:61:F2:55:A0:68:56:FB:7A:5E:6A:54:79:5F:FB:A7`

- The test-signed installer passed extraction and payload comparison. Six Authenticode signatures verified against the temporary test certificate. Wine with simulated WebView2 registration installed RC45, upgraded it to RC46 and removed RC46. The native protocol and wire tests ran during the Windows cross-build.
- The workspace, sports, replay, director, interface, hardware, audio, audio production and performance regression suites passed.
- The bundled Windows FFmpeg accepted both AV1 argument sets under Wine. NVENC reported a missing nvcuda.dll and AMF reported a missing amfrt64.dll. Actual GPU capture was unavailable. The managed pipe encoded 12 VP9 and 12 AV1 frames through software codecs. FFmpeg decoded both files.
- Chromium cued an AV1 clip from the software fixture and FFmpeg decoded the exported 1080p WebM with Opus. The simulated bridge tested NVIDIA mid-recording failure, fresh CPU capture, and Intel and AMD startup rejection. These checks do not establish performance with the physical devices.
- All 112 texture upload layout cases passed, including alignment, driver padding, software fallback and guard bytes. The native Direct3D renderer cross-compiled. No physical display or GPU timings were available.
- The first stress run omitted sender progress updates. The 30-second watchdog replaced the encoder twice, leading to timestamp resets when the test joined separate sessions. The corrected test sends progress reports, requires the same job throughout and checks a single local H.264/Opus output. It uses a simulated SRT bridge and does not transmit to a platform.

The corrected run used one broadcast job for the full 90.84-second observation window. Studio delivered 1,163 browser replay pictures (12.80 fps) and skipped 188 busy capture attempts. All six retained clips passed the track checks. The locally captured output included startup and shutdown, with 2,005 decoded H.264 pictures at 1920 × 1080 and 1,483 decoded Opus frames. FFmpeg decoded the file without errors. The last audio and video packet timestamps were 93.011 and 92.971 seconds. No timestamp reversals were found. This is a short local stability check, not a network or long-duration production certification.

- Chromium kept all three video encoder instances across a cut. The test checked adjacent segment offsets, saved a frame range on an alternate view, reloaded, verified the in point and watched a take return live. FFmpeg decoded six exported files and checked dimensions, opening keyframes, distinct sample pictures, audio and frame timing within each set.

3 unique angles, identical PCM and timestamps, 8 frames, 1.7 fps
3 unique angles, identical PCM and timestamps, 18 frames, 4.3 fps

Three separate Program-only recordings checked with a synthetic flash and tone. Positive offset means that audio followed the flash.

1920x1080 VP8, stereo 48 kHz Opus. Flash 1.079s, tone 1.082s, audio offset +3.3 ms
Last packet separation 9.0 ms, 16.2 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.076s, tone 1.074s, audio offset -1.7 ms
Last packet separation 49.0 ms, 11.9 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.108s, tone 1.037s, audio offset -71.0 ms
Last packet separation 60.0 ms, 10.0 fps

These short tests used sample scenes, Chromium on a virtual Linux host and automatic encoder selection. They cannot verify Windows GPU acceleration, moving camera synchronization, frame-exact playout, uninterrupted long recordings or performance on real broadcast hardware. Use the installer for controlled rehearsals only.

# RC45 validation record

Installer SHA-256

`1c4a11c9755ba83be11866885b2c2b210a645a01004cbf6d30e261149723f61b`

Test certificate

`sha256 Fingerprint=2D:C8:94:1B:85:6F:6F:CC:7E:23:BE:96:AF:1F:85:67:D8:C1:AB:09:41:7D:6E:99:2F:EB:34:1A:90:4F:E8:E9`

- The test-signed installer passed extraction and payload comparison. Six Authenticode signatures verified against the temporary test certificate. Wine with simulated WebView2 registration installed RC44, upgraded it to RC45 and removed RC45. The native protocol and wire tests ran during the Windows cross-build.
- The workspace, sports, replay, director, interface, hardware, audio, audio production and performance regression suites passed.
- The scalar RC44 and SSE2 RC45 Windows DLLs were tested under Wine with 900 synthetic moving-bar frames scheduled at 30 fps. A late frame completed after the next frame deadline. The tests included input generation and file writes, excluding the Studio UI, cameras, shared memory, audio and competing encoders. FFmpeg decoded all 900 pictures from each run. The optimized conversion matched the original for 1,048,576 test pixels.

RC44 baseline

900 paced moving synthetic 1080p frames in 29.980 s, 30.0 fps, 176 late frames
stream,vp8,1920,1080,900

RC45

900 paced moving synthetic 1080p frames in 29.976 s, 30.0 fps, 133 late frames
stream,vp8,1920,1080,900

In this pair of runs, on-time delivery went from 724/900 (80.4%) to 767/900 (85.2%). Virtual-machine scheduling can affect timing. A 30 fps average here does not establish sustained 30 fps in Studio.

- In a separate 33.28-second Studio capture on this virtual host, browser VP8 delivered 285 frames at the measurement point, averaging 8.56 fps with 105 busy skips. Four clips passed the track coverage checks after stopping. The target reduced from 30 to 15 fps. This missed the 30 fps performance goal.
- The .NET FFmpeg transport test used software VP9 and decoded 12 pictures. The physical Intel GPU was unavailable and the Quick Sync startup check rejected it. A separate simulated WebView host tested CPU retry, direct RGBA transfer, recording and slot release. Native capture in Windows WebView2 and actual GPU encoding remain unverified.
- Simulated pressure on two angles confirmed that pacing responds to the slower view, reduces the target after two pressured intervals and restores it after four healthy intervals.
- Chromium kept all three video encoder instances across a cut. The test checked adjacent segment offsets, saved a frame range on an alternate view, reloaded, verified the in point and watched a take return live. FFmpeg decoded six exported files and checked dimensions, opening keyframes, distinct sample pictures, audio and frame timing within each set.

3 unique angles, identical PCM and timestamps, 8 frames, 2.1 fps
3 unique angles, identical PCM and timestamps, 14 frames, 3.2 fps

Three separate Program-only recordings checked with a synthetic flash and tone. Positive offset means that audio followed the flash.

1920x1080 VP8, stereo 48 kHz Opus. Flash 1.098s, tone 1.096s, audio offset -2.4 ms
Last packet separation 44.0 ms, 16.7 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.106s, tone 1.104s, audio offset -2.4 ms
Last packet separation 37.0 ms, 16.0 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.092s, tone 1.106s, audio offset +14.2 ms
Last packet separation 44.0 ms, 15.1 fps

These short tests used sample scenes, Chromium on a virtual Linux host and automatic encoder selection. They cannot verify Windows GPU acceleration, moving camera synchronization, frame-exact playout, uninterrupted long recordings or performance on real broadcast hardware. Use the installer for controlled rehearsals only.

# RC44 validation record

Installer SHA-256

`d73300fd6f900d57cde9dd8bac890aff802287d67e6ef90ee4cd9992ef7086d9`

Test certificate

`sha256 Fingerprint=2E:7B:88:30:76:23:79:3E:FF:3D:5D:DB:C6:99:D9:28:E8:7E:D7:D9:6F:6B:77:A5:D9:03:45:01:74:94:90:68`

- The test-signed installer passed extraction and payload comparison. Six Authenticode signatures verified against the temporary test certificate. Wine with simulated WebView2 registration installed RC43, upgraded it to RC44 and removed RC44. The native protocol and wire tests ran during the Windows cross-build.
- The workspace, sports, replay, director, interface, hardware, audio, audio production and performance regression suites passed.
- The Windows C++ encoder was tested under Wine with a synthetic moving bar. FFmpeg decoded all frames. The speed below excludes camera input, composition, WebView2 transfers, audio, disk replay and concurrent angles. It is an encoder microbenchmark only.

300 moving synthetic 1080p frames in 4.620 s, 64.9 fps
stream,vp8,1920,1080,300

- The simulated shared-buffer test checked hardware VP9 preference, native selection, frame ownership, drain, missing keyframe rejection and cleanup. The Windows DLL and bridge were tested separately. Actual native capture in WebView2 remains unverified.
- A first switching test found the replay stayed in its starting state on air. Clearing that state lets the trim end check run and allows mid-play view changes. The regression switches during playout, checks the same audio source and clock, pauses the alternate view and checks fallback.
- Chromium kept all three video encoder instances across a cut. The test checked adjacent segment offsets, saved a frame range on an alternate view, reloaded, verified the in point and watched a take return live. FFmpeg decoded six exported files and checked dimensions, opening keyframes, distinct sample pictures, audio and frame timing within each set.

3 unique angles, identical PCM and timestamps, 9 frames, 2.4 fps
3 unique angles, identical PCM and timestamps, 14 frames, 3.1 fps

Three separate Program-only recordings checked with a synthetic flash and tone. Positive offset means that audio followed the flash.

1920x1080 VP8, stereo 48 kHz Opus. Flash 1.013s, tone 1.048s, audio offset +34.9 ms
Last packet separation 36.0 ms, 9.9 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.032s, tone 1.048s, audio offset +15.6 ms
Last packet separation 40.0 ms, 10.7 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.099s, tone 1.104s, audio offset +4.6 ms
Last packet separation 49.0 ms, 10.0 fps

These short tests used sample scenes, Chromium on a virtual Linux host and automatic encoder selection. They cannot verify Windows GPU acceleration, moving camera synchronization, frame-exact playout, uninterrupted long recordings or performance on real broadcast hardware. Use the installer for controlled rehearsals only.

# RC43 validation record

Installer SHA-256

`53b7066a7eb8610ed81c9dc25026f49990eb5998cba7bebca896d7c4fb80cb5c`

Test certificate

`sha256 Fingerprint=65:D9:F4:F1:63:BE:09:DB:63:85:59:91:A4:31:9D:5E:DA:D2:91:8F:7B:A3:18:C7:79:8A:4D:E3:A0:54:87:C2`

- The test-signed installer passed extraction and payload comparison. Five Authenticode signatures verified against the temporary test certificate. Wine with simulated WebView2 registration installed RC42, upgraded it to RC43 and removed RC43. The native protocol and wire tests ran during the Windows cross-build.
- The workspace, sports, replay, director, interface, hardware, audio, audio production and performance regression suites passed.
- Two earlier failures exposed a 319 ms video tail gap and an overflowing Opus input queue. RC43 waits for the next submitted picture at a cut and batches audio in blocks of 2,048 sample frames. The 250 ms endpoint guard remains active. Sustained overload can stop capture.
- Chromium kept all three video encoder instances across a cut. The test checked adjacent segment offsets, saved a frame range on an alternate view, reloaded, verified the in point and watched a take return live. FFmpeg decoded six exported files and checked dimensions, opening keyframes, distinct sample pictures, audio and frame timing within each set.

3 unique angles, identical PCM and timestamps, 9 frames, 1.9 fps
3 unique angles, identical PCM and timestamps, 17 frames, 3.6 fps

Three separate Program-only recordings checked with a synthetic flash and tone. Positive offset means that audio followed the flash.

1920x1080 VP8, stereo 48 kHz Opus. Flash 1.006s, tone 1.008s, audio offset +1.6 ms
Last packet separation 35.0 ms, 11.3 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.137s, tone 1.120s, audio offset -17.4 ms
Last packet separation 40.0 ms, 10.7 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.152s, tone 1.202s, audio offset +50.2 ms
Last packet separation 20.0 ms, 10.7 fps

These short tests used sample scenes, Chromium on a virtual Linux host and automatic encoder selection. They cannot verify Windows GPU acceleration, moving camera synchronization, frame-exact playout, uninterrupted long recordings or performance on real broadcast hardware. Use the installer for controlled rehearsals only.

# RC42 validation record

Installer SHA-256

`7001179664fdffe4d94f05745384a43103050079d8e67171e6e1a3acc022ade2`

Test certificate

`sha256 Fingerprint=82:07:EB:AE:84:66:D1:A9:C6:11:E8:3C:9D:14:F7:63:1B:6B:9B:4A:C3:C0:4F:9A:B3:32:B9:BE:77:7D:B1:B5`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, hardware worker, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. Installer extraction matched the staged payload. Under Wine with simulated WebView2 registration, RC41 installed, upgraded to RC42 and matched both staged payloads. Removal passed.
- Chromium saved 1080p clips, reopened the library after reload, switched Live A/B and Record between commentary and replay, and exercised a simulated close request, master mute, blackout and storage rollback. The original timer-based prototype had one flash-to-tone offset of −284 ms during a 511 ms frame gap. A later prototype lost 1.6 seconds of picture. RC42 now uses explicit WebCodecs timestamps, flushes both encoders and blocks playout when final packet timestamps differ by more than 250 ms. Three separate exported files were decoded with FFmpeg. Positive values indicate audio after video.

1920x1080 VP8, stereo 48 kHz Opus. Flash 1.140s, tone 1.112s, audio offset -28.3 ms
Last packet separation 93.0 ms, 7.9 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.113s, tone 1.096s, audio offset -17.4 ms
Last packet separation 124.0 ms, 10.9 fps
1920x1080 VP8, stereo 48 kHz Opus. Flash 1.151s, tone 1.197s, audio offset +46.0 ms
Last packet separation 62.0 ms, 10.2 fps

- The coarse 150 ms onset test is a regression guard. It does not certify receiver lip sync or sustained frame rate. The native close dialog, actual WebView2 persistence, disk pressure and capture during a real show still need Windows validation.
- Portable tests covered Rec.709 YUV conversion, channel order and input stride. Chromium exercised simulated hardware routes and audio. No physical NDI or DeckLink equipment was available.
- The sports test checked buffer rollover with an on-air frame held, speed changes while paused, ordered playback of two trimmed clips, return to live, shot-clock pause and expiry, possession, score undo and blackout. FFmpeg decoded a silent 640 × 360 VP8 half-speed WebM. Actual capture rate and memory use need measurement on target hardware.
- Replay tests covered multiple angles, fallback, trim and highlight export. Director controls and score graphics were exercised in the sample show.
- Chromium checked the Studio layout at 1024×768, 1280×720, 1366×768, 1440×960 and 1920×1080. With sample images loaded, toggling framing guides left the Preview and Program canvas pixels identical. Search, type filtering, empty results, shortcut handling, filter reset and selection of a filtered shot passed.
- The hardware, audio, audio production, sports, replay, director and interface suites ran again after the encoder change. The wider regression run preceded that change. Regression suites passed for workspace, smoke, multiview, readiness, operator controls, camera, switcher, graphics, performance, render load, composition, show runner, playlists, pipeline, broadcast, audio, audio production and reliability.
- This run used simulated sources and browser events. It did not verify a real WebView2 installation, GPU encoding, physical LED or stage screens, platform delivery or long-duration stability. Rehearse on the intended hardware and keep independent blackout available.

# RC41 validation record

Installer SHA-256

`c526e92a25fbc6abbe6e168ea01f186ae82c2455a48c557d572e93dbdafe6081`

Test certificate

`sha256 Fingerprint=88:EF:96:9D:5D:CF:2E:08:18:32:82:79:B0:1E:BA:36:91:34:91:78:0E:6C:BB:A3:FF:7E:EE:AD:FB:10:19:A8`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, hardware worker, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. Installer extraction matched the staged payload. Under Wine with simulated WebView2 registration, RC40 installed, upgraded to RC41 and matched both staged payloads. Removal passed.
- Portable tests covered Rec.709 YUV conversion, channel order and input stride. Chromium exercised simulated hardware routes and audio. No physical NDI or DeckLink equipment was available.
- The sports test checked buffer rollover with an on-air frame held, speed changes while paused, ordered playback of two trimmed clips, return to live, shot-clock pause and expiry, possession, score undo and blackout. FFmpeg decoded a silent 640 × 360 VP8 half-speed WebM. Actual capture rate and memory use need measurement on target hardware.
- Replay tests covered multiple angles, fallback, trim and highlight export. Director controls and score graphics were exercised in the sample show.
- Chromium checked the Studio layout at 1024×768, 1280×720, 1366×768, 1440×960 and 1920×1080. With sample images loaded, toggling framing guides left the Preview and Program canvas pixels identical. Search, type filtering, empty results, shortcut handling, filter reset and selection of a filtered shot passed.
- Regression suites passed for workspace, smoke, multiview, readiness, operator controls, camera, switcher, graphics, performance, render load, composition, show runner, playlists, pipeline, broadcast, audio, audio production and reliability.
- This run used simulated sources and browser events. It did not verify a real WebView2 installation, GPU encoding, physical LED or stage screens, platform delivery or long-duration stability. Rehearse on the intended hardware and keep independent blackout available.

# RC40 validation record

Installer SHA-256

`00b7910d52e964c1620371dcce8f51e36db7c20d8fcea9692c3dd6447b259c27`

Test certificate

`sha256 Fingerprint=22:D0:85:65:7A:AF:E5:EB:A4:93:E1:1F:8D:F5:A4:37:A9:8F:E6:D7:86:F4:14:F3:24:E4:9B:7A:3B:23:FD:FA`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, hardware worker, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. Installer extraction matched the staged payload. Under Wine with simulated WebView2 registration, RC39 installed, upgraded to RC40 and matched both staged payloads. Removal passed.
- Portable tests covered Rec.709 YUV conversion, channel order and input stride. Under Wine the Windows worker reported missing drivers, and a simulated SDI callback test checked padded frames, pending-frame drops, blackout and the stale-frame timeout. Chromium exercised simulated discovery, simultaneous Program outputs, ingest, loss of signal, invalid buffers and release.
- Chromium passed a synthetic tone through the Live A limiter to both output buffers and verified master mute, input scheduling, delay bounds and route mute. The Windows test ran simulated SDI stereo packets, conversion, sample counts for six picture rates, ring wrap, delay and repeated-frame checks. With a simulated 30 fps sink, a 625 ppm faster and a 625 ppm slower source each ran for 120 seconds of simulated media without starvation or forced trims.
- No vendor runtime, physical DeckLink card, SDI analyzer or networked NDI receiver was available. Interoperability, throughput, hardware pacing and driver recovery still require equipment testing.
- Chromium checked the Studio layout at 1024×768, 1280×720, 1366×768, 1440×960 and 1920×1080. With sample images loaded, toggling framing guides left the Preview and Program canvas pixels identical. Search, type filtering, empty results, shortcut handling, filter reset and selection of a filtered shot passed.
- Regression suites passed for workspace, smoke, multiview, readiness, operator controls, camera, switcher, graphics, performance, render load, composition, show runner, playlists, pipeline, broadcast, audio, audio production and reliability.
- This run used simulated sources and browser events. It did not verify a real WebView2 installation, GPU encoding, physical LED or stage screens, platform delivery or long-duration stability. Rehearse on the intended hardware and keep independent blackout available.

# RC39 validation record

Installer SHA-256

`990f31e43ccb74508d3830fcd3f131c8b42d804bee03807db2ca8ce62983f8b4`

Test certificate

`sha256 Fingerprint=D0:4E:E5:12:58:A5:8B:C2:D2:F9:93:4C:CA:AA:4F:2A:EC:30:6E:20:2F:1D:F5:FB:C0:68:D6:34:93:9D:08:05`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, hardware worker, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. Installer extraction matched the staged payload. Under Wine with simulated WebView2 registration, RC38 installed, upgraded to RC39 and matched both staged payloads. Removal passed.
- Portable tests covered Rec.709 YUV conversion, channel order and input stride. Under Wine the Windows worker reported missing drivers, and a simulated SDI callback test checked padded frames, pending-frame drops, blackout and the stale-frame timeout. Chromium exercised simulated discovery, simultaneous Program outputs, ingest, loss of signal, invalid buffers and release.
- No vendor runtime, physical DeckLink card, SDI analyzer or networked NDI receiver was available. Interoperability, throughput, hardware pacing and driver recovery still require equipment testing. Native hardware routes are video only.
- Chromium checked the Studio layout at 1024×768, 1280×720, 1366×768, 1440×960 and 1920×1080. With sample images loaded, toggling framing guides left the Preview and Program canvas pixels identical. Search, type filtering, empty results, shortcut handling, filter reset and selection of a filtered shot passed.
- Regression suites passed for workspace, smoke, multiview, readiness, operator controls, camera, switcher, graphics, performance, render load, composition, show runner, playlists, pipeline and broadcast.
- This run used simulated sources and browser events. It did not verify a real WebView2 installation, GPU encoding, physical LED or stage screens, platform delivery or long-duration stability. Rehearse on the intended hardware and keep independent blackout available.

# RC38 validation record

Installer SHA-256

`cff461bff3fad2578f3d4746c6c3715170fe3db0426beee607c7f0565f4ed15b`

Test certificate

`sha256 Fingerprint=3D:A1:E6:DE:1C:EF:F1:47:1D:5A:CD:1B:3F:43:AE:D7:74:F8:D2:E8:AF:71:46:D3:68:2C:CD:7E:61:C5:8A:B8`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. Installer extraction matched the staged payload. Under Wine with simulated WebView2 registration, RC37 installed, upgraded to RC38 and matched both staged payloads. Removal passed.
- Chromium checked the Studio layout at 1024×768, 1280×720, 1366×768, 1440×960 and 1920×1080. With sample images loaded, toggling framing guides left the Preview and Program canvas pixels identical. Search, type filtering, empty results, shortcut handling, filter reset and selection of a filtered shot passed.
- Regression suites passed for workspace, smoke, multiview, readiness, operator controls, camera, switcher, graphics, performance, render load, composition, show runner, playlists, pipeline and broadcast.
- This run used simulated sources and browser events. It did not verify a real WebView2 installation, GPU encoding, physical LED or stage screens, platform delivery or long-duration stability. Rehearse on the intended hardware and keep independent blackout available.

# RC37 validation record

Installer SHA-256

`80fce619e41f27e98cc9b645d7c5c5a0019f94eba37625c5497b61eb1505275b`

Test certificate

`sha256 Fingerprint=73:D0:3F:44:24:8C:C7:EF:D7:38:18:CE:18:F7:DB:4A:8D:E7:9F:C2:0B:0E:B5:7E:BC:3B:83:CC:5D:85:E8:AA`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. Installer extraction matched the staged payload. Under Wine with simulated WebView2 registration, RC36 installed, upgraded to RC37 and matched both staged payloads. Removal passed.
- Chromium ran the same 120 simulated 30 fps ticks against RC36 and RC37 with sample image caches invalidated each tick. For each disconnected wall and portrait preview, RC36 made 120 render calls in both modes. RC37 made 30 normally and 8 in Economy. With a simulated wall and active portrait job, both versions made 120 wall renders, 120 wall submissions and 120 portrait renders. These are function calls, not GPU measurements or receiver frame counts.
- Tests covered elapsed-time rate calculation, timing percentiles, peak and over-budget counts, one-minute loss totals, redaction, counter resets and job replacement. Performance history, emergency release, camera ISO, workspace, multiview, pipeline, production, projection, mapping, broadcast, readiness, switcher, operator, graphics, playlist and input recovery checks passed.
- The Performance panel screenshot illustrates synthetic timing samples and counters. It is not a hardware performance result.
- This run used simulated sources and browser events. It did not verify a real WebView2 installation, GPU encoding, physical LED or stage screens, platform delivery or long-duration stability. Rehearse on the intended hardware and keep independent blackout available.

# RC36 validation record

Installer SHA-256

`e5b4e2c0209f7951a0d2994bf1388bd41c0f4ca4345868e9cf03e3a744815162`

Test certificate

`sha256 Fingerprint=D5:9E:22:57:A2:06:5F:C4:C4:52:F5:03:DB:74:34:A1:D9:DA:B2:B7:57:7C:EE:78:8A:7A:DB:9E:57:6F:9F:AA`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. Installer extraction matched the staged payload. Under Wine with simulated WebView2 registration, RC35 installed, upgraded to RC36 and matched both staged payloads. Removal passed.
- Chromium tested an empty selection, saved cue selection, simulated file duration rounding, loop navigation, excluded cues, invalid start and stop order, and wall-clock cutoffs during a pause and manual hold. The last Program scene stayed selected.
- Clicker tests verified that preview navigation paused the timed slide while the original live text stayed on air. Resuming advanced the live slide and Clear disarmed the clicker. Show Runner, presentation and presentation design tests passed.
- Library, operator, replay, camera, switcher, multiview, workspace, composition, graphics, readiness, pipeline and broadcast checks passed. Library checks included a fresh profile import, reload and relinking.
- This run used simulated sources and browser events. It did not verify a real WebView2 installation, GPU encoding, physical LED or stage screens, platform delivery or long-duration stability. Rehearse on the intended hardware and keep independent blackout available.

# RC35 validation record

Installer SHA-256

`ff727d0697a8a00133277900ba17b5bb45b2d6b7cb144d0d5b63c86a285b5a70`

Test certificate

`sha256 Fingerprint=CB:B1:80:8E:07:8D:A1:AD:DB:B1:73:2B:6B:B0:6F:A9:A0:A8:03:5D:A1:96:22:CD:CA:63:8E:97:C4:3A:3F:15`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. Installer extraction matched the staged payload. Under Wine with simulated WebView2 registration, RC34 installed, upgraded to RC35 and matched both staged payloads. Removal passed.
- Chromium verified migration from eight existing shortcuts, duplicate rejection, saved assignments, group navigation across pages, numeric preview with direct cut enabled, offline take rejection and both Cut and Auto.
- Replay checks exercised missing-angle fallback and skipping, forward and backward steps, seeking to the captured timestamp, both frame boundaries, quarter-speed resume, keyboard focus protection and Return live. Highlight trimming and WebM export passed.
- Camera tests verified rotation, PTZ controls and clean and processed ISO decoding with simulated devices. Switcher, multiview, workspace, director, runner, composition, graphics, readiness, input recovery, pipeline and broadcast checks passed.
- This run used simulated sources and browser events. It did not verify a real WebView2 installation, GPU encoding, physical LED or stage screens, platform delivery or long-duration stability. Rehearse on the intended hardware and keep independent blackout available.

# RC34 validation record

Installer SHA-256

`169875018092e3b58a5fdd3fcd62e265751f1a388ed1bc56eb400da48804fcc3`

Test certificate

`sha256 Fingerprint=F9:2B:A9:23:7F:06:F0:6A:5A:0B:BF:6F:91:E0:0E:A6:08:E0:9B:B0:33:F5:64:71:36:7F:59:C0:D6:8B:31:CC`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. Installer extraction matched the staged payload. Under Wine with simulated WebView2 registration, RC33 installed, upgraded to RC34 and matched both staged payloads. Removal passed.
- Chromium exercised both split orientations on 320×180, 180×320 and 521×119 canvases with synthetic red and blue sources. Tests sampled the panes and divider and confirmed layout persistence after reload.
- The switcher pixel test sampled Diagonal and Blinds halfway through each transition. Manual switching and the cue runner completed both effects. Graphics tests verified four animated exits, replacement during an exit, timer expiry, feed isolation, mapped walls, ticker and logo snapshots.
- Workspace, runner, multiview, production, mapping, projection, readiness, input recovery, pipeline and broadcast tests passed.
- This run used simulated sources and browser events. It did not verify a real WebView2 installation, GPU encoding, physical LED or stage screens, platform delivery or long-duration stability. Rehearse on the intended hardware and keep independent blackout available.

# RC33 validation record

Installer SHA-256

`cb06e891a57139f5a5a1da602781e9b75152790e8e8760e2c730e78e206974d8`

Test certificate

`sha256 Fingerprint=79:6C:DC:09:56:73:27:CF:FA:E2:8C:AD:D4:F7:9F:CD:0B:45:18:1D:0A:BE:FF:2E:48:41:26:4A:0E:BC:98:BF`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. Installer extraction matched the staged payload. Under Wine with simulated WebView2 registration, RC32 installed, upgraded to RC33 and matched both staged payloads. Removal passed.
- Chromium injected a tone into the microphone channel. The monitor tap received the muted source while Live A, Live B, Record and Venue remained silent. Input trim changed the measured peak. Master mute silenced the monitor, and closing or switching panels restored the normal path.
- Simulated offline status deferred the scheduled retry. Tests covered Stop, expiry, manual retry and an online event resuming the scheduled attempt. Local FFmpeg tests exercised RTMP interruption, primary retry and a decoded backup.
- Audio Studio tests decoded four recording tracks. Broadcast audio, switcher, multiview, readiness, workspace, pipeline, production and broadcast tests passed.
- This run used simulated sources and browser events. It did not verify a real WebView2 installation, GPU encoding, physical LED or stage screens, platform delivery or long-duration stability. Rehearse on the intended hardware and keep independent blackout available.

# RC32 validation record

Installer SHA-256

`7718db7953a2a71fb5b52de58d86adcdbbd2a67cffb26fb69d48419929e2bdd6`

Test certificate

`sha256 Fingerprint=84:7A:48:AA:56:AD:AB:E6:3A:EE:48:98:37:38:34:31:70:8C:C6:77:56:F3:6B:18:2C:DF:76:7B:12:2C:4C:5A`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. Installer extraction matched the staged payload. Under Wine with simulated WebView2 registration, RC31 installed, upgraded to RC32 and matched both staged payloads. Removal passed.
- Chromium exercised full-page multiview at 1024×768, 1280×720, 1440×900 and 1920×1080. The test checked simultaneous route labels, four meter elements and sending and failure counts. It verified that the wall controls fit on screen.
- Simulated Windows replies updated disk warnings while Refresh retained focus. Tests covered a missing next-take Wall B layer, locked Wall A, duplicate stream routes, key redaction and clearing warnings. Multiview, smoke, pipeline, performance, workspace, production, reliability, broadcast, projection and mapping tests passed.
- This run used simulated sources and browser events. It did not verify a real WebView2 installation, GPU encoding, physical LED or stage screens, platform delivery or long-duration stability. Rehearse on the intended hardware and keep independent blackout available.

# RC31 validation record

Installer SHA-256

`a0cf167c33a1f1653bde677e6b4768051f075a0783ad4b93d05635ac45451133`

Test certificate

`sha256 Fingerprint=DA:3F:B2:A7:B8:26:3D:EE:21:6E:3F:44:CB:95:88:1F:38:A0:3E:CB:DF:55:D2:B6:DD:1D:B2:D9:E1:53:19:F3`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. The installer matched the staging directory. With WebView2 registration simulated under Wine, RC30 installed, upgraded to RC31 and matched the staged files. Removal passed.
- Chromium exercised three concurrent jobs with simulated display and WebView2 buffers. During the audience lock, all three jobs continued submitting images. The test checked stage isolation, blocked resume, a changed emergency code, expiry and independent restore. Performance, projection, mapping, workspace, broadcast, production and retry checks passed.
- The packaged Direct3D renderer ran on an isolated Wine virtual desktop. The pixel check verified that returning from manual black to Picture without an upload stayed black and a fresh picture restored the test color. Visible blackout was observed at 1,196 ms after the final heartbeat loop and 1,165 ms after a simulated render stall. These are virtual desktop measurements.
- [Windows rehearsal](https://github.com/pastemedia/Omega-Cast/actions/runs/50794379910) used synthetic sources, three independent .NET workers and the packaged FFmpeg 9.1 binary on one host. Program recording, landscape RTMP and portrait RTMP ran together for three minutes at 24 fps on a Windows runner. All three files decoded with zero skipped slots. The workers reported 614, 615 and 603 repeated pictures respectively. The recording contained 4,321 video packets, and each stream contained 4,322. The three start times matched to the reported millisecond. Timestamps increased within each track. Portrait tone onset was 141.2 ms with 120 ms of configured delay. The RTMP listeners logged I/O errors at disconnect and both received files passed full decode. An initial naming collision prevented the checkpoint panel from opening. The two panels now have distinct handlers, and both workflows passed on retest.
- The browser, renderer and standalone encoder tests ran separately. Rehearse actual WebView2 capture, camera motion, platform ingest, GPU load, physical blackout and recovery on the intended system. Keep independent hardware blackout available.

# RC30 validation record

Installer SHA-256

`526cb924bc96940c715b004e1bb8010b6948c5629144d0ee78872eb4719afb96`

Test certificate

`sha256 Fingerprint=1B:20:B6:A9:F7:3A:F0:7F:96:5A:33:36:FB:FD:36:60:2C:38:6D:66:F0:B7:1D:27:B2:CA:9B:CA:E7:DD:4E:35`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. The installer matched the staging directory. Under Wine with simulated WebView2 registration, RC29 installed, upgraded to RC30 and matched the staged files. Removal passed.
- Chromium tests covered the destination delay, duplicate backup route warning, key redaction in readiness, SRT settings, recording isolation, workspace, performance and production controls. A local RTMP interruption test checked the 120 ms setting across retries and backup activation. The backup decoded with 238 ordered audio packets.
- [Windows dual RTMP test](https://github.com/pastemedia/Omega-Cast/actions/runs/50792464234) used the packaged FFmpeg 9.1 binary on one runner with two independent software encoders, synthetic audio and a 30-picture loop. Two local RTMP receivers captured 1920×1080 and 720×1280 streams together for three minutes at 24 fps. Both decoded with zero skipped slots. Landscape repeated 609 pictures and portrait repeated 625. With 120 ms of intentional portrait audio delay, the received tone began at 141.2 ms, within the 100–170 ms test window allowing for AAC priming. Start times matched to the reported millisecond. Landscape contained 4,322 video and 8,439 audio packets ending at 180.063 and 180.010 seconds. Portrait contained 4,321 video and 8,445 audio packets ending at 180.021 and 180.138 seconds. Both listeners reported an I/O error on disconnect. Each stored track had increasing timestamps and the files passed full decode.
- Rehearse physical lip sync, cameras, venue displays, real WebView2 capture, hardware encoding and service ingest separately. A tone onset check measures intentional delay, not full end-to-end synchronization.

# RC29 validation record

Installer SHA-256

`ac307fe1634a18aa64a7382f7fee3bca296e300604e99062cd4e60b7f1d9425c`

Test certificate

`sha256 Fingerprint=EA:88:FB:EA:96:40:0D:86:21:C0:06:B1:D8:29:B1:0E:4F:BA:E4:54:9D:CE:2E:E4:44:C7:12:8A:B6:CA:CA:8B`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. The installer matched the staging directory. Under Wine with simulated WebView2 registration, RC28 installed, upgraded to RC29 and matched the staged files. Removal passed.
- Chromium tests exercised adaptive pressure and recovery, Economy and render-only selection, fresh counter baselines after restart, redaction, output isolation, the simulated WebView2 bridge, workspace and broadcast settings, and local RTMP interruption with backup decode.
- [Windows concurrent test](https://github.com/pastemedia/Omega-Cast/actions/runs/50790191760) used two independent workers, the packaged FFmpeg 9.1 binary and synthetic inputs on one host. The Windows runner recorded Program and streamed to local RTMP simultaneously for three minutes at 1080p24. Both files decoded with 4,322 H.264 packets and 8,439 AAC packets each. The recording had 476 repeats and the stream had 484. Both workers reported zero skipped slots. Both start timestamps matched to the reported millisecond. Timestamps increased within each track. Final video and audio timestamps were 180.042 and 179.989 seconds for the recording and 180.063 and 180.010 seconds for RTMP. The listener logged an I/O error at disconnect. The captured stream passed the full decode check. These tests exercised software encoding with a loop of 30 JPEG pictures and synthetic audio. The adaptive preview logic was tested separately in Chromium.
- These tests do not exercise simultaneous camera capture, physical displays, real GPU drivers, the complete WebView2 host or platform ingest. Verify the intended combination of outputs and audio sync at the venue.

# RC28 validation record

Installer SHA-256

`63b59c7f2c20b02892c10073e5f4a5d012de63a8310a512d136aadcf1925fac5`

Test certificate

`sha256 Fingerprint=57:50:39:5B:60:B5:6A:EF:F3:2F:9C:1A:6E:D2:2E:B7:58:49:30:3A:35:60:DD:06:8E:F0:52:3C:88:43:21:53`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test and Windows cross-build passed. The installer matched the staging directory. Under Wine with simulated WebView2 registration, RC27 installed, upgraded to RC28 and matched the staged files. The uninstall check passed.
- The Chromium bridge tests covered simulated hardware startup failure, recovery after sending, Live B routing, primary and backup retries, the absence of a verified software profile and manual pinning. Workspace, broadcast, pipeline and local interruption tests also passed.
- [Windows runner checks](https://github.com/pastemedia/Omega-Cast/actions/runs/50783690379) used the packaged FFmpeg 9.1 binary and the standalone .NET worker. The 1080p30 encode and decode check verified x264. NVENC, Quick Sync and AMF could not initialize on this runner. The three-minute local RTMP test at 1080p24 decoded with 4,322 video packets, 487 repeated pictures and zero skipped slots. The worker replaced 710 pending pictures. The capture contained 8,439 AAC packets. Timestamps increased within each track and ended at 180.063 seconds for video and 180.010 seconds for audio. The listener logged an I/O error at disconnect. The captured file passed full decode. The source was a loop of 30 JPEGs with synthetic audio, so counts include duplicates.
- A successful probe requires one second of synthetic 1080p H.264 video to encode and decode with the requested frame count. This checks basic compatibility. It cannot predict multi-output capacity.
- Rehearse with the intended GPU, cameras, WebView2 host, displays and streaming services. Verify audio sync and CPU headroom during software fallback. Keep the experimental native pipeline off for important events until validated on site.

# RC27 validation record

Installer SHA-256

`02e2e4ee63b9469accade4b97f97338cb59957d7ecfc289cb7c81de6ab76c449`

Test certificate

`sha256 Fingerprint=EA:C9:67:A9:B0:36:95:D6:55:6C:E7:53:48:B6:09:22:83:67:D8:81:F1:7F:29:E4:5C:A0:4F:E3:03:CE:4E:91`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test, Windows cross-build and installer payload comparison passed. With WebView2 registration simulated under Wine, RC26 installed, upgraded to RC27 and matched the staged files. Removal passed.
- Chromium passed simulated WebView2 pipeline, recording, workspace, broadcast and interruption checks. The default stream retried its primary and delivered a decodable backup with 441 ordered audio packets.
- Preliminary Linux checks used the new .NET writer, a named pipe relay and Linux FFmpeg. The 15-second 1080p24 RTMP capture decoded with 339 video and 705 audio packets ending at 15.021 and 15.018 seconds. A preliminary 60-second 1080p30 recording before the final FFmpeg argument changes decoded with 1,696 video and 2,814 audio packets ending at 59.967 and 59.989 seconds. The writer counted 341 repeats and 105 skipped slots. These counts do not demonstrate 30 distinct frames per second.
- An earlier build under Wine timed out in the paced local RTMP test. The initial Windows test stalled after 12 frames. The final code marks the video pipe as non-seekable, flushes audio and allows both streams to finish independently.

- [Windows runner tests](https://github.com/pastemedia/Omega-Cast/actions/runs/50782030138) passed using the standalone .NET worker and software H.264 with the packaged FFmpeg 9.1 binary. Both files decoded and had increasing timestamps on each track. The Windows test used the same writer, input options, audio flushing and output settings as the build, with additional timing diagnostics.
- Local RTMP at 1080p24 for 15 seconds delivered 362 video packets and 705 AAC packets. The final timestamps were 15.063 and 15.018 seconds. The writer reported 43 repeats, 53 replacements and zero skipped slots. The receiver logged an I/O error at disconnect and the sender could not update the non-seekable FLV header. Validation checked the received file after disconnect.
- Recording at 1080p30 for one minute delivered 1,802 video packets and 2,814 AAC packets. The final timestamps were 60.033 and 59.989 seconds. The writer reported 277 repeats, 66 replacements and zero skipped slots. The packet rate includes repeated pictures.

- The standalone tests use synthetic audio and a 30-image loop. Verify real WebView2 capture, lip sync, platform acceptance of variable frame rate, physical displays, GPU drivers and sustained operation on site before relying on the new path.

# RC26 validation record

Installer SHA-256

`3869a98d51c692f90da339a0ba9cf9f6e32b63e8db73782d1e8367f3b22d2449`

Test certificate

`sha256 Fingerprint=20:58:C9:23:B4:44:35:2D:8A:99:5D:69:74:0D:BE:90:89:38:40:A1:72:F0:EB:40:D2:F7:F2:78:B7:F8:E3:29`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test, Windows cross-build and staged installer payload comparison passed. Under Wine with simulated WebView2 registration, RC25 installed and upgraded to RC26. The installed files matched the staged payload and removal passed. Native Windows setup and WebView2 installation still require testing.
- Chromium used a simulated WebView2 bridge. Program and portrait outputs sent complete JPEG pictures through separate 4 MiB slots, ignored stale acknowledgements, retained the selected Live B track and released both buffers. The recording audio decoded. Existing recording, workspace, performance, broadcast, interruption and studio smoke checks passed.
- The standalone Windows .NET worker and Windows FFmpeg ran under Wine. An eight-second preliminary run with a static JPEG at 1080p30 produced 241 H.264 packets and 376 AAC packets. Longer moving-image 30 fps trials exceeded the three-second encoder lag limit. A full minute at 1080p24 using a 30-image test loop produced 1,441 video and 2,814 audio packets, with 255 repeated frames and 217 pending pictures replaced. These are output counts, not unique camera frames.
- The initial null-mux decode showed timestamp warnings. All 4,255 stored packet timestamps were strictly increasing within their track. Decoding with passthrough frame timing and the original demuxer time base completed without warnings.
- Native Live failed the 15-second local RTMP trial under Wine. Two 1080p24 partial captures decoded for 2.145 and 1.471 seconds. With paced audio, one run was 3.9 seconds late before the first frame and another was 3.659 seconds late at frame index 39. Both exceeded the three-second limit. The 720×1280 trial also failed. Use the default streaming path, which passed separate local RTMP and failover tests.
- The packaged display renderer passed pixel, heartbeat loss and stalled-thread checks on a virtual display. Verify actual display recovery, device drivers and emergency controls on site. Keep an independent hardware blackout available.
- The native worker and browser bridge were tested separately. Real WebView2 integration, long sessions, GPU encoding, platform ingest, JPEG image quality and lip sync still need a physical Windows rehearsal.

# RC25 validation record

Installer SHA-256

`9aefd156bbe2fbe74f6ca502ba218107032ac9aed1536d6c7856f12d322b8fae`

Test certificate

`sha256 Fingerprint=D2:D5:C7:98:75:3F:1D:BB:7A:D6:F2:EF:EE:62:5A:88:98:F8:92:DA:24:94:D3:E9:A6:9C:47:42:D8:7F:A6:F3`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test, Windows cross-build and staged installer payload comparison passed. Under Wine with simulated WebView2 registration, RC24 installed and upgraded to RC25. The installed files matched the staged payload and removal passed. Native Windows setup and WebView2 installation still require testing.
- Chromium captured Program with H.264/Opus and VP8/Opus through a simulated WebView2 bridge. Tests rejected mismatched buffer sizes and session identifiers, checked ownership until acknowledgement, decoded both recordings and verified the 250 ms static retry logic. A real Windows WebView2 transfer remains untested.
- In separate short cloud runs the H.264 video packets spanned 9.494 s and the last audio timestamp was 9.590 s. VP8 video packets spanned 5.510 s and the last audio timestamp was 10.993 s. These sparse recordings averaged 4.63 and 3.63 video packets/s respectively, with gaps exceeding a second. This is not a sustained frame-rate result. The WebView2 backend may use software compression.
- The audio-clock fixture used two seconds of video and four seconds of audio with a 300 ms dropout. FFmpeg produced a 30 fps MP4, with the audio and video durations within 50 ms. Packaged FFmpeg also segmented and exported both captures under Wine. An early export left excess video of up to 1.15 seconds. After disabling frame reordering and enabling zero-latency encoding, the video and audio durations measured 9.600 and 9.619 seconds for H.264 and 11.033 and 11.046 seconds for VP8. Repeating video frames and inserting silence cannot restore missing material or establish lip sync.
- Browser checks covered performance monitoring, workspace, mapping, broadcast, retry handling and studio smoke tests. The first local RTMP encode of the sparse VP8 recording failed while muxing. An identical repeat decoded with 509 ordered audio packets and a receiver I/O warning at disconnect. The interruption test decoded the backup stream. Rehearse network recovery before use.
- The packaged renderer passed a minute of picture submission followed by static, blackout, heartbeat recovery, stalled-thread recovery and resize checks. A separate run repeated the recovery checks. The prior RC24 missed recovery check still warrants physical Windows testing. Keep independent hardware blackout available.

# RC24 validation record

Installer SHA-256

`1e59ee819c56a4e6a8ed2d2e44f21283267e298c282e3fdb22082998f4efc1c2`

Test certificate

`sha256 Fingerprint=2B:19:C5:89:4F:62:5F:0B:89:80:37:76:43:09:BC:A8:98:84:71:CF:74:63:B2:55:C5:6F:33:62:C1:FE:EC:E2`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test, Windows cross-build and staged installer payload comparison passed. Under Wine with simulated WebView2 registration, RC23 installed and upgraded to RC24. The installed files matched the staged payload and removal passed. Native Windows setup and WebView2 installation still require testing.
- The pacing test simulated ten seconds on a 60 Hz display. It accepted 240, 250, 300, 500 and 600 callbacks at the corresponding targets. A simulated 200 ms gap at 30 fps skipped five deadlines without a catch-up burst. Reduced preview work ended after sustained on-time frames. These are scheduler checks, not measured display rates.
- Chromium tests covered reset interlocks, performance history, workspace, audio ducking and meters, mapping, switching, broadcast capture and studio smoke checks. The RTMP loopback decoded successfully. Packaged FFmpeg remuxed four RC23 audio fixtures that decoded as stereo Opus.
- In the same Linux cloud environment a short static 1080p Chromium recording yielded 7.33 video packets/s on RC23 and 3.66 on RC24, with maximum gaps of 1.173 and 0.785 seconds respectively. RC24 video covered 9.83 seconds versus 14.02 seconds for audio. Both recordings decoded. These short samples show substantial timing problems. No sustained throughput improvement or audio sync is established.
- A separate test renderer injected DXGI_ERROR_DEVICE_RESET during upload. The initial fixed 600 ms recovery check still saw black. The bounded test now waits for a fresh frame acknowledgement, then checks the pixel. It verified a black rebuilt output, no stale image after release and a fresh red picture. Actual hardware device loss remains untested.
- The first one-minute Wine test completed 1,163 uploads through startup and continuous submission, then remained black at the 500 ms check after heartbeat recovery. An unchanged repeat completed 1,220 uploads through the same phase and passed the recovery, stall and resize checks. Recovery timing remains inconsistent. A virtual display cannot certify physical blackout latency.
- Rehearse using Windows hardware and an independent blackout. Verify sustained output, device loss, audio alignment, platform ingest, GPU encoders and WebView2 installation before deployment.

# RC23 validation record

Installer SHA-256

`3aeb6508dee4af3b8bc782ad077c3550b1534e1b402cf89bd8a99c54e5785bee`

Test certificate

`sha256 Fingerprint=2D:AF:9A:28:9D:1E:81:88:6C:24:10:99:64:D0:C0:CD:54:F3:1E:17:33:AE:A3:E1:09:5D:C3:4F:F5:8B:A0:37`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test, Windows cross-build and staged installer payload comparison passed. Under Wine with simulated WebView2 registration, RC22 installed and upgraded to RC23. The installed files matched the staged payload and removal passed. Native Windows setup and WebView2 installation still require testing.
- A synthetic 1 kHz stereo tone in Chromium measured approximately −20 LUFS on Live A and −26 LUFS on Live B with a −6 dB trim, with limiter thresholds at 0 dB. Tests checked independent delay settings, 12 dB ducking and recovery, an unrouted microphone, sidechain isolation, master mute and locked stream assignments. The direct encoder used the Live B track.
- Chromium tests covered audio processing, four decoded recording tracks, the workspace, switcher, live overlays, broadcast bridge, retry handling and studio smoke checks. Packaged FFmpeg under Wine remuxed all four stereo Opus tracks. The resulting files decoded successfully. Local encrypted SRT and RTMP transport checks passed.
- Multiview and broadcast meters initially shared DOM IDs. The regression and full smoke tests passed after separating them. The original RTMP test enabled x264 frame reordering and failed muxing a sparse capture. The test now uses the software profile in EncoderProfiles.cs, including zero B frames. The loopback decoded with 508 ordered AAC packets. The listener reported an I/O error on disconnect. The short source captured only three video packets during concurrent packaging. This test establishes neither sustained frame rate nor A/V sync.
- The packaged renderer passed timing and pixel checks on an isolated Wine display. The renderer is unchanged from RC22. A prior run under simultaneous packaging and browser load missed the test bars and remained black during recovery. Keep independent hardware blackout available.
- Verify physical Windows devices, end-to-end audio delay, loudness against a calibrated meter, hardware encoding, actual platform ingest and overloaded renderer recovery before public use.

# RC22 validation record

Installer SHA-256

`49a985a429197c0e90a60e0d725f3366405eea1932f554bdbd55bb3766573194`

Test certificate

`sha256 Fingerprint=9B:67:C8:3E:E4:FD:1A:B7:58:C5:F7:77:12:BA:C4:0A:08:36:CA:90:86:AB:0E:9F:37:FB:51:B9:53:17:66:95`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol test, Windows cross-build and staged installer payload comparison passed. Under Wine with simulated WebView2 registration, RC21 installed and upgraded to RC22. The installed files matched the staged payload and removal passed. Native Windows setup and WebView2 installation still require testing.
- Earlier development trials left the virtual display black on startup or after release. The final guard starts hidden and shrinks and demotes its cover on release. The fixture waits for the first acknowledged picture before starting its timed checks.
- During simultaneous installer packaging and browser tests, the first one-minute renderer run missed the color bars, remained black at the static red check and stopped before timing the failure modes. Under this load, camera-test navigation timed out and the studio smoke test logged 4 fps on startup. The precise cause of the black output under contention remains unresolved.
- While synthetic RTMP was running, the packaged renderer measured heartbeat latch at 1,150 ms and visible black at 1,239 ms. With the main thread suspended and heartbeat active, the renderer latch was observed at 1,165 ms and black at 1,188 ms. Both checks stayed within the 1,500 and 1,800 ms limits. The fixture verified a queued frame was not acknowledged and a fresh picture restored output. The one-minute repeat passed, measuring 1,172 ms to the heartbeat latch and 1,224 ms to black. With the render thread stopped, the latch and black were observed at 1,159 ms and 1,182 ms. The camera test passed separately with its original timeout.
- The test suspends only the Direct3D thread in a dedicated test process and continues sending studio heartbeats. It checks the separate stalled renderer alarm, the visible output before and after recovery, and a texture width of 641 pixels. The timing windows start after the heartbeat loop returns or the render thread is suspended. Windows scheduling and synchronous pixel sampling contribute to the measurements.
- Chromium tests covered the separate renderer alarm, thumbnail rotation under an exhausted budget, WebGL green and blue keying at the same dimensions and after a resize, workspace persistence, switching, replay highlights, three simulated outputs, mapping, camera controls, clean and processed input recording, and studio smoke checks. No GPU throughput improvement is inferred from these functional tests.
- A three-minute Linux FFmpeg loopback at 640 × 360 and 30 fps decoded 5,400 H.264 video packets and 8,439 AAC packets with ordered timestamps. The last timestamps differed by 22 ms. The RTMP listener reported an input and output error on peer disconnect. This synthetic test did not use a public streaming platform.
- These checks do not establish a guaranteed emergency response. Physical output latency, hotkey registration, compositor and driver failures, Windows hardware encoding and real platform delivery remain unverified. Use an independent hardware blackout.

# RC21 validation record

Installer SHA-256

`260540dd1a282843e5ea4d5a933a8dd73c59cf98c03f1fac09f3165c40e3ce97`

Test certificate

`sha256 Fingerprint=99:E7:E9:2D:42:14:BE:59:15:8F:2C:E5:59:F0:7A:AC:A6:00:0E:F9:EE:A0:12:FC:68:AC:4E:86:D6:8B:44:D4`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- Chromium with demo scenes verified group persistence, group filtering, optional single-click cuts, two additional angle slots, same-time switching with colored pixel markers, Program fallback, pause, speed changes, trimmed playback, buffer ownership, highlight removal and blackout cancellation. A downloaded VP8 WebM decoded at 640 × 360 with Linux FFmpeg. This does not measure camera latency or guarantee simultaneous sensor exposures.
- One automated Director run missed the expected replay marker under load. The final version holds the out frame for one capture interval. The Director rerun and the dedicated replay tests passed. Rehearse with physical cameras and measure memory and render load while capturing and exporting.
- Camera controls, clean and processed input recordings, camera bank, switcher, workspace, multiview, show runner, mapped outputs, presentation and studio smoke regressions passed with Chromium and simulated devices. The virtual smoke run reported 9 fps at startup. This was not a real-time performance benchmark. Live ingest and sustained platform streaming were not exercised for this release.
- The C++ protocol test and Windows cross-build passed. The extracted installer matched the staged payload and offline WebView2 dependency. Wine with simulated WebView2 registration exercised RC20 installation, upgrade to RC21, file comparison and removal.
- Under concurrent installer packaging and camera test load, the virtual display missed several pattern changes, latched at 1,576 ms and showed black at 5,989 ms. This failed the 1,500 ms latch and 1,800 ms visible limits. Keep a hardware blackout available and avoid live deployment until the target system passes under expected load.
- The isolated repeat latched at 1,144 ms and showed black at 1,191 ms after the heartbeat loop ended. Static content presented ten times in one second. This does not remove the risk seen under concurrent load. A virtual display under Wine exercised the packaged Direct3D renderer with a one-minute continuity run, static pacing, Hold, bars, emergency blackout, stale-feed latch and fresh-frame recovery. Physical LEDs, mixed DPI, WebView2 downloads and real GPU throughput need a Windows bench.

# RC20 validation record

Installer SHA-256

`9788e9e359f339f21342a3e6b3dd003b7a98f620a551e2d04d35a7de783b8b81`

Test certificate

`sha256 Fingerprint=D2:BC:0B:CE:F8:8E:84:99:04:AD:4D:54:66:F5:94:C8:B1:F9:69:01:8F:4B:D9:C1:E9:48:03:E1:8E:7C:C8:FF`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- One preliminary virtual-display run observed black at 3,607 ms. Subsequent tests measured the latch separately and polled for black after the latch to reduce interference from synchronous desktop captures. One repeat could not open the busy virtual display. The packaged trials above used separate virtual displays. No upper bound on blackout latency is established.
- The Performance test covered retention of 300 samples, missing hardware counters, stalled encoder, queue size, backup status, redaction, and operator release of a simulated Wall A latch. A first assertion also counted live samples that arrived during UI navigation. It now checks the synthetic snapshot separately. The smoke test reported 2 fps during concurrent packaging and testing. This environment cannot substantiate real-time throughput.
- A 120-second synthetic Linux RTMP loopback checked ordered audio and video timestamps and decoded a 640 × 360 H.264 and AAC capture. Test long sessions and platform ingest on the target computer. No public stream was started.
- Chromium verified separate LED and Program pixels, three animated entrance frames, automatic cue advancement and hold, manual and blackout cancellation, design round-trip and invalid color rejection, two-cue stage lookahead, consecutive verse import, synthetic PowerPoint body notes and a two-page ReportLab PDF. Rehearse imported layouts and check notes before sharing show files.
- Chromium tested source draft isolation, saved corrections, timed rotation, skipped offline shots, manual and blackout cancellation, color sampling and matte pixels. Simulated device controls confirmed manual white balance, exposure and PTZ position six. A canvas capture with a green field and red foreground was recorded twice using MediaRecorder and a simulated WebView2 bridge. Linux FFmpeg decoded the clean recording with green intact and the processed recording with blue replacing green. Both retained the foreground. Physical cameras, driver settings, four-camera load and native recording remain unverified.
- Chromium verified draft dragging and isolation, named template recall, fade, slide and reveal frames, Program blackout, independent Program, portrait and wall routing, separate mapped walls, scrolling text, logo snapshot stability after changing a source, timed clearing and off-air reload. Native Windows fonts, mixed aspect ratios and LED processor latency still need a venue rehearsal.
- Chromium used a simulated WebView2 bridge, real Web Audio processing and MediaRecorder. Tests checked EQ response, linked gate closure, compressor reduction, the delay setting, send isolation, master mute gain and grouped startup. FFmpeg decoded four separate Opus recordings. Tone analysis checked 375, 750 and 1,500 Hz on the assigned stems and all three in the mix. Simulated file-open failure and low disk space stopped the group. The packaged Windows FFmpeg under Wine remuxed each file to MKV. All four decoded with 48 kHz stereo audio. FFmpeg warned of premature end on three initial WebM samples during heavy load. A second capture and remux passed on all four without those warnings. Native bridge recording, physical routing, perceived sync and sample alignment require a Windows bench.
- Chromium tested scene and source search, video thumbnails, separate scrubbing, a 960 × 540 VP8 original and 640 × 360 muted proxy, corruption rejection and relinking with scene and loop preservation. A downloaded package opened in a fresh profile and the video loaded again after removing the package and reloading. Large files and native WebView2 downloads still need Windows testing.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC19 install, RC20 upgrade, installed file comparison, uninstaller signature verification and removal.
- The packaged Direct3D renderer ran under Wine on a software-rendered virtual display. It passed a one-minute continuity check, presentation telemetry, picture, Hold, bars, blackout, emergency and stale-feed checks. Watchdog latch and visible blackout took 1,151 and 1,289 ms during the soak check. The repeat on a separate virtual display measured 1,246 and 1,453 ms. The clock starts after the heartbeat loop ends, about 50 ms after the last heartbeat. Static red repeated ten times during a second in the soak run. Restoring heartbeat alone and clearing the latch without a fresh frame both kept the screen black. Present timestamps cannot establish physical panel synchronization.
- Chromium verified projection layout recall and color calibration pixels, 1,200 remaps and 100,000 synthetic timing pairs.
- Chromium with a simulated WebView2 bridge and Linux FFmpeg passed local RTMP interruption, primary retry and backup decoding with 1,027 ordered audio packets. Linux FFmpeg decoded three independent MKV segments and a recovered recording. External streaming services and sustained storage pressure need Windows rehearsal.
- Chromium verified layout persistence across reloads, source drops, inset and title dragging, preview copy isolation, title fade alpha, redacted diagnostics, checkpoint restore and startup fallback with a corrupt primary save. This simulated damaged storage. The WebView2 crash handler was cross-compiled. A native crash, recovery prompt and reload were not exercised.
- Chromium checked camera preview and cut, three transitions including midpoint pixels, green and blue key alpha, headphone solo isolation and pan, simulated NDI Webcam device selection and audio routing, and pending-frame suppression with emergency blackout at a configured 3840 × 2160. The busy-frame check bypasses actual 4K drawing. Live network video, real monitor devices and GPU throughput require a Windows bench.
- Chromium verified stanza splitting, local verse search, playlist append and reorder, isolated live edits, Program blackout, slide and lower-third pixels, dedicated stage note separation, and simulated Page Down navigation. PowerPoint import passed both a generated ZIP with reordered and hidden slides and a separate two-slide python-pptx file. PowerPoint rendering fidelity and physical clickers are untested.
- Chromium exercised the replay buffer and rendered pixels, automatic live return, blackout clearing, score and countdown, CSV quoting, invalid update retention and manual clearing, invitation generation, voice adjustment, simulated camera presets and keyboard and synthetic MIDI actions. No guest call was placed. Physical PTZ, MIDI, Stream Deck and WebView2 permissions remain unverified.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 211 ordered audio packets. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC19 validation record

Installer SHA-256

`ffa4990d370f211fa76768f5ea7bdc169441726ec0f2856e626d2a3398b685d2`

Test certificate

`sha256 Fingerprint=F0:E4:C6:44:1C:01:14:1E:CC:70:26:6C:CF:A4:AB:04:EA:0E:22:D2:9D:36:11:5E:F5:F8:46:52:3A:3E:58:96`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- Chromium verified separate LED and Program pixels, three animated entrance frames, automatic cue advancement and hold, manual and blackout cancellation, design round-trip and invalid color rejection, two-cue stage lookahead, consecutive verse import, synthetic PowerPoint body notes and a two-page ReportLab PDF. Rehearse imported layouts and check notes before sharing show files.
- Chromium tested source draft isolation, saved corrections, timed rotation, skipped offline shots, manual and blackout cancellation, color sampling and matte pixels. Simulated device controls confirmed manual white balance, exposure and PTZ position six. A canvas capture with a green field and red foreground was recorded twice using MediaRecorder and a simulated WebView2 bridge. Linux FFmpeg decoded the clean recording with green intact and the processed recording with blue replacing green. Both retained the foreground. Physical cameras, driver settings, four-camera load and native recording remain unverified.
- Chromium verified draft dragging and isolation, named template recall, fade, slide and reveal frames, Program blackout, independent Program, portrait and wall routing, separate mapped walls, scrolling text, logo snapshot stability after changing a source, timed clearing and off-air reload. Native Windows fonts, mixed aspect ratios and LED processor latency still need a venue rehearsal.
- Chromium used a simulated WebView2 bridge, real Web Audio processing and MediaRecorder. Tests checked EQ response, linked gate closure, compressor reduction, the delay setting, send isolation, master mute gain and grouped startup. FFmpeg decoded four separate Opus recordings. Tone analysis checked 375, 750 and 1,500 Hz on the assigned stems and all three in the mix. Simulated file-open failure and low disk space stopped the group. The packaged Windows FFmpeg under Wine remuxed each file to MKV. All four decoded with 48 kHz stereo audio. Native bridge recording, physical routing, perceived sync and sample alignment require a Windows bench.
- Chromium tested scene and source search, video thumbnails, separate scrubbing, a 960 × 540 VP8 original and 640 × 360 muted proxy, corruption rejection and relinking with scene and loop preservation. A downloaded package opened in a fresh profile and the video loaded again after removing the package and reloading. Large files and native WebView2 downloads still need Windows testing.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC18 install, RC19 upgrade, installed file comparison, uninstaller signature verification and removal.
- The packaged Direct3D renderer ran under Wine on a software-rendered virtual display. It passed a one-minute continuity check, presentation telemetry, picture, Hold, bars, blackout, emergency and stale-feed checks. Stale-feed blackout took 3,340 ms in the soak run and 3,045 ms on repeat after the heartbeat loop stopped. The first result was only 60 ms inside the 3,400 ms test limit. Present timestamps cannot establish physical panel synchronization.
- Chromium verified projection layout recall and color calibration pixels, 1,200 remaps and 100,000 synthetic timing pairs.
- Chromium with a simulated WebView2 bridge and Linux FFmpeg passed local RTMP interruption, primary retry and backup decoding with 160 ordered audio packets. Linux FFmpeg decoded three independent MKV segments and a recovered recording. External streaming services and sustained storage pressure need Windows rehearsal.
- Chromium verified layout persistence across reloads, source drops, inset and title dragging, preview copy isolation, title fade alpha, redacted diagnostics, checkpoint restore and startup fallback with a corrupt primary save. This simulated damaged storage. A native WebView2 crash was not induced.
- Chromium checked camera preview and cut, three transitions including midpoint pixels, green and blue key alpha, headphone solo isolation and pan, simulated NDI Webcam device selection and audio routing, and pending-frame suppression with emergency blackout at a configured 3840 × 2160. The busy-frame check bypasses actual 4K drawing. Live network video, real monitor devices and GPU throughput require a Windows bench.
- Chromium verified stanza splitting, local verse search, playlist append and reorder, isolated live edits, Program blackout, slide and lower-third pixels, dedicated stage note separation, and simulated Page Down navigation. PowerPoint import passed both a generated ZIP with reordered and hidden slides and a separate two-slide python-pptx file. PowerPoint rendering fidelity and physical clickers are untested.
- Chromium exercised the replay buffer and rendered pixels, automatic live return, blackout clearing, score and countdown, CSV quoting, invalid update retention and manual clearing, invitation generation, voice adjustment, simulated camera presets and keyboard and synthetic MIDI actions. No guest call was placed. Physical PTZ, MIDI, Stream Deck and WebView2 permissions remain unverified.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 174 ordered audio packets. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC18 validation record

Installer SHA-256

`ccae73d5ad4b2486e0f7c0ec65dac2139c6c0dd717c0f24904ebc6b5cfbe9c72`

Test certificate

`sha256 Fingerprint=FE:3A:DD:E8:CF:00:CD:FA:B9:EA:18:A7:1C:CE:DD:C0:DE:D9:81:57:5B:4C:16:10:93:56:C2:7C:84:E2:5C:05`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The virtual desktop was heavily loaded during concurrent encoding, browser, renderer and packaging tests. A smoke sample showed 4 fps at startup and a repeat camera test timed out after 30 seconds waiting for a third recording chunk. The same camera test passed before the concurrent run and again in isolation with the original timeout. Rehearse on the actual system before use.
- The first loopback encode showed duplicate AAC timestamps at 0.298 seconds after a capture stall. After resampling, FFmpeg now derives timestamps from sample count with the initial timestamp preserved. Replaying the same WebM through Linux FFmpeg and local RTMP produced 241 strictly ordered packets. The packaged Windows FFmpeg also produced 241 strictly increasing audio timestamps on that file under Wine. This does not verify long-term lip sync.
- Chromium tested source draft isolation, saved corrections, timed rotation, skipped offline shots, manual and blackout cancellation, color sampling and matte pixels. Simulated device controls confirmed manual white balance, exposure and PTZ position six. A canvas capture with a green field and red foreground was recorded twice using MediaRecorder and a simulated WebView2 bridge. Linux FFmpeg decoded the clean recording with green intact and the processed recording with blue replacing green. Both retained the foreground. Physical cameras, driver settings, four-camera load and native recording remain unverified.
- Chromium verified draft dragging and isolation, named template recall, fade, slide and reveal frames, Program blackout, independent Program, portrait and wall routing, separate mapped walls, scrolling text, logo snapshot stability after changing a source, timed clearing and off-air reload. Native Windows fonts, mixed aspect ratios and LED processor latency still need a venue rehearsal.
- Chromium used a simulated WebView2 bridge, real Web Audio processing and MediaRecorder. Tests checked EQ response, linked gate closure, compressor reduction, the delay setting, send isolation, master mute gain and grouped startup. FFmpeg decoded four separate Opus recordings. Tone analysis checked 375, 750 and 1,500 Hz on the assigned stems and all three in the mix. Simulated file-open failure and low disk space stopped the group. The packaged Windows FFmpeg under Wine remuxed each file to MKV. All four decoded with 48 kHz stereo audio. Native bridge recording, physical routing, perceived sync and sample alignment require a Windows bench.
- Chromium tested scene and source search, video thumbnails, separate scrubbing, a 960 × 540 VP8 original and 640 × 360 muted proxy, corruption rejection and relinking with scene and loop preservation. A downloaded package opened in a fresh profile and the video loaded again after removing the package and reloading. Large files and native WebView2 downloads still need Windows testing.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC17 install, RC18 upgrade, installed file comparison, uninstaller signature verification and removal.
- The packaged Direct3D renderer ran under Wine on a software-rendered virtual display. It passed a one-minute continuity check, presentation telemetry, picture, Hold, bars, blackout, emergency and stale-feed checks. The stale-feed blackout was observed at 3,200 ms during the soak test and 2,994 ms in isolation after the heartbeat loop ended. Present timestamps cannot establish physical panel synchronization.
- Chromium verified projection layout recall and color calibration pixels, 1,200 remaps and 100,000 synthetic timing pairs.
- Chromium with a simulated WebView2 bridge and Linux FFmpeg passed local RTMP interruption, primary retry and backup decoding with 363 ordered audio packets. Linux FFmpeg decoded three independent MKV segments and a recovered recording. External streaming services and sustained storage pressure need Windows rehearsal.
- Chromium verified layout persistence across reloads, source drops, inset and title dragging, preview copy isolation, title fade alpha, redacted diagnostics, checkpoint restore and startup fallback with a corrupt primary save. This simulated damaged storage. A native WebView2 crash was not induced.
- Chromium checked camera preview and cut, three transitions including midpoint pixels, green and blue key alpha, headphone solo isolation and pan, simulated NDI Webcam device selection and audio routing, and pending-frame suppression with emergency blackout at a configured 3840 × 2160. The busy-frame check bypasses actual 4K drawing. Live network video, real monitor devices and GPU throughput require a Windows bench.
- Chromium verified stanza splitting, local verse search, playlist append and reorder, isolated live edits, Program blackout, slide and lower-third pixels, dedicated stage note separation, and simulated Page Down navigation. PowerPoint import passed both a generated ZIP with reordered and hidden slides and a separate two-slide python-pptx file. PowerPoint rendering fidelity and physical clickers are untested.
- Chromium exercised the replay buffer and rendered pixels, automatic live return, blackout clearing, score and countdown, CSV quoting, invalid update retention and manual clearing, invitation generation, voice adjustment, simulated camera presets and keyboard and synthetic MIDI actions. No guest call was placed. Physical PTZ, MIDI, Stream Deck and WebView2 permissions remain unverified.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 241 ordered audio packets on the stalled fixture. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC17 validation record

Installer SHA-256

`d0f7cc849ed6d1822b8e9a1f7887e6ed453b8439468789e72ba254ff130a7baf`

Test certificate

`sha256 Fingerprint=FA:F2:4B:87:A2:16:31:60:34:43:7D:F2:63:FC:73:E8:75:B6:C9:3E:37:78:DA:41:D3:21:F5:8A:12:A6:DB:5B`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- Chromium verified draft dragging and isolation, named template recall, fade, slide and reveal frames, Program blackout, independent Program, portrait and wall routing, separate mapped walls, scrolling text, logo snapshot stability after changing a source, timed clearing and off-air reload. Native Windows fonts, mixed aspect ratios and LED processor latency still need a venue rehearsal.
- Chromium used a simulated WebView2 bridge, real Web Audio processing and MediaRecorder. Tests checked EQ response, linked gate closure, compressor reduction, the delay setting, send isolation, master mute gain and grouped startup. FFmpeg decoded four separate Opus recordings. Tone analysis checked 375, 750 and 1,500 Hz on the assigned stems and all three in the mix. Simulated file-open failure and low disk space stopped the group. The packaged Windows FFmpeg under Wine remuxed each file to MKV. All four decoded with 48 kHz stereo audio. Native bridge recording, physical routing, perceived sync and sample alignment require a Windows bench.
- Chromium tested scene and source search, video thumbnails, separate scrubbing, a 960 × 540 VP8 original and 640 × 360 muted proxy, corruption rejection and relinking with scene and loop preservation. A downloaded package opened in a fresh profile and the video loaded again after removing the package and reloading. Large files and native WebView2 downloads still need Windows testing.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC16 install, RC17 upgrade, installed file comparison, uninstaller signature verification and removal.
- The first build missed the stale-feed blackout check at 3,400 ms during concurrent software rendering, encoding and packaging. A concurrent browser smoke run also reported 1 fps at startup. The revised renderer requests a one-frame DXGI queue and clears the render target directly on blackout. With the same 3,400 ms test deadline, the rebuilt executable showed black 3,161 ms after the heartbeat loop ended in a run overlapping graphics and projection tests, and 3,038 ms in isolation. Loads differ and these single measurements do not guarantee timing under overload. Keep an independent hardware blackout available.
- The packaged Direct3D renderer ran under Wine on a software-rendered virtual display. It passed a one-minute continuity check, presentation telemetry, picture, Hold, bars, blackout, emergency and stale-feed checks. Present timestamps cannot establish physical panel synchronization.
- Chromium verified projection layout recall and color calibration pixels, 1,200 remaps and 100,000 synthetic timing pairs.
- Chromium with a simulated WebView2 bridge and Linux FFmpeg passed local RTMP interruption, primary retry and backup decoding with 377 ordered audio packets. Linux FFmpeg decoded three independent MKV segments and a recovered recording. External streaming services and sustained storage pressure need Windows rehearsal.
- Chromium verified layout persistence across reloads, source drops, inset and title dragging, preview copy isolation, title fade alpha, redacted diagnostics, checkpoint restore and startup fallback with a corrupt primary save. This simulated damaged storage. A native WebView2 crash was not induced.
- Chromium checked camera preview and cut, three transitions including midpoint pixels, green and blue key alpha, headphone solo isolation and pan, simulated NDI Webcam device selection and audio routing, and pending-frame suppression with emergency blackout at a configured 3840 × 2160. The busy-frame check bypasses actual 4K drawing. Live network video, real monitor devices and GPU throughput require a Windows bench.
- Chromium verified stanza splitting, local verse search, playlist append and reorder, isolated live edits, Program blackout, slide and lower-third pixels, dedicated stage note separation, and simulated Page Down navigation. PowerPoint import passed both a generated ZIP with reordered and hidden slides and a separate two-slide python-pptx file. PowerPoint rendering fidelity and physical clickers are untested.
- Chromium exercised the replay buffer and rendered pixels, automatic live return, blackout clearing, score and countdown, CSV quoting, invalid update retention and manual clearing, invitation generation, voice adjustment, simulated camera presets and keyboard and synthetic MIDI actions. No guest call was placed. Physical PTZ, MIDI, Stream Deck and WebView2 permissions remain unverified.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 123 ordered audio packets. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC16 validation record

Installer SHA-256

`d05540a296eeff1439b0c0a7da87676d719cdf54b502093aff5ce2e0aaac1702`

Test certificate

`sha256 Fingerprint=2C:EE:5B:CF:40:FF:4A:5A:5F:58:B2:3F:40:09:7E:FC:BA:95:83:0B:FF:C3:7E:68:90:F9:3D:AF:36:F6:22:4E`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- Chromium used a simulated WebView2 bridge, real Web Audio processing and MediaRecorder. Tests checked EQ response, linked gate closure, compressor reduction, the delay setting, send isolation, master mute gain and grouped startup. FFmpeg decoded four separate Opus recordings. Tone analysis checked 375, 750 and 1,500 Hz on the assigned stems and all three in the mix. Simulated file-open failure and low disk space stopped the group. The packaged Windows FFmpeg under Wine remuxed each file to MKV. All four decoded with 48 kHz stereo audio. Native bridge recording, physical routing, perceived sync and sample alignment require a Windows bench.
- Chromium tested scene and source search, video thumbnails, separate scrubbing, a 960 × 540 VP8 original and 640 × 360 muted proxy, corruption rejection and relinking with scene and loop preservation. A downloaded package opened in a fresh profile and the video loaded again after removing the package and reloading. Large files and native WebView2 downloads still need Windows testing.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC15 install, RC16 upgrade, installed file comparison, uninstaller signature verification and removal.
- The packaged Direct3D renderer ran under Wine on a software-rendered virtual display. It passed a one-minute continuity check, presentation telemetry, picture, Hold, bars, blackout, emergency and stale-feed checks. Present timestamps cannot establish physical panel synchronization.
- Chromium verified projection layout recall and color calibration pixels, 1,200 remaps and 100,000 synthetic timing pairs.
- Chromium with a simulated WebView2 bridge and Linux FFmpeg passed local RTMP interruption, primary retry and backup decoding with 387 ordered audio packets. Linux FFmpeg decoded three independent MKV segments and a recovered recording. External streaming services and sustained storage pressure need Windows rehearsal.
- Chromium verified layout persistence across reloads, source drops, inset and title dragging, preview copy isolation, title fade alpha, redacted diagnostics, checkpoint restore and startup fallback with a corrupt primary save. This simulated damaged storage. A native WebView2 crash was not induced.
- Chromium checked camera preview and cut, three transitions including midpoint pixels, green and blue key alpha, headphone solo isolation and pan, simulated NDI Webcam device selection and audio routing, and pending-frame suppression with emergency blackout at a configured 3840 × 2160. The busy-frame check bypasses actual 4K drawing. Live network video, real monitor devices and GPU throughput require a Windows bench.
- Chromium verified stanza splitting, local verse search, playlist append and reorder, isolated live edits, Program blackout, slide and lower-third pixels, dedicated stage note separation, and simulated Page Down navigation. PowerPoint import passed both a generated ZIP with reordered and hidden slides and a separate two-slide python-pptx file. PowerPoint rendering fidelity and physical clickers are untested.
- Chromium exercised the replay buffer and rendered pixels, automatic live return, blackout clearing, score and countdown, CSV quoting, invalid update retention and manual clearing, invitation generation, voice adjustment, simulated camera presets and keyboard and synthetic MIDI actions. No guest call was placed. Physical PTZ, MIDI, Stream Deck and WebView2 permissions remain unverified.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 152 ordered audio packets. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC15 validation record

Installer SHA-256

`fe02d391d79f11c052f78cb244058320852fb0a33a475eee82518d3cae0b4e90`

Test certificate

`sha256 Fingerprint=AE:52:51:20:73:F3:47:A2:CC:4F:C7:69:AC:3E:89:EC:BB:BF:37:FF:57:E3:CD:3B:21:55:9E:54:67:76:97:07`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- Chromium tested scene and source search, video thumbnails, separate scrubbing, a 960 × 540 VP8 original and 640 × 360 muted proxy, corruption rejection and relinking with scene and loop preservation. A downloaded package opened in a fresh profile and the video loaded again after removing the package and reloading. Large files and native WebView2 downloads still need Windows testing.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC14 install, RC15 upgrade, installed file comparison, uninstaller signature verification and removal.
- The packaged Direct3D renderer ran under Wine on a software-rendered virtual display. It passed a one-minute continuity check, presentation telemetry, picture, Hold, bars, blackout, emergency and stale-feed checks. Present timestamps cannot establish physical panel synchronization.
- Chromium verified projection layout recall and color calibration pixels, 1,200 remaps and 100,000 synthetic timing pairs.
- Chromium with a simulated WebView2 bridge and Linux FFmpeg passed local RTMP interruption, primary retry and backup decoding with 322 ordered audio packets. Linux FFmpeg decoded three independent MKV segments and a recovered recording. External streaming services and sustained storage pressure need Windows rehearsal.
- Chromium verified layout persistence across reloads, source drops, inset and title dragging, preview copy isolation, title fade alpha, redacted diagnostics, checkpoint restore and startup fallback with a corrupt primary save. This simulated damaged storage. A native WebView2 crash was not induced.
- Chromium checked camera preview and cut, three transitions including midpoint pixels, green and blue key alpha, headphone solo isolation and pan, simulated NDI Webcam device selection and audio routing, and pending-frame suppression with emergency blackout at a configured 3840 × 2160. The busy-frame check bypasses actual 4K drawing. Live network video, real monitor devices and GPU throughput require a Windows bench.
- Chromium verified stanza splitting, local verse search, playlist append and reorder, isolated live edits, Program blackout, slide and lower-third pixels, dedicated stage note separation, and simulated Page Down navigation. PowerPoint import passed both a generated ZIP with reordered and hidden slides and a separate two-slide python-pptx file. PowerPoint rendering fidelity and physical clickers are untested.
- Chromium exercised the replay buffer and rendered pixels, automatic live return, blackout clearing, score and countdown, CSV quoting, invalid update retention and manual clearing, invitation generation, voice adjustment, simulated camera presets and keyboard and synthetic MIDI actions. No guest call was placed. Physical PTZ, MIDI, Stream Deck and WebView2 permissions remain unverified.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 204 ordered audio packets. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC14 validation record

Installer SHA-256

`700489212a2aa94edc69119866f948a767728d102fe05c41bff4e67b21ddf152`

Test certificate

`sha256 Fingerprint=A7:0F:B6:69:2E:36:01:D0:B4:A8:F8:67:C9:8E:24:52:B3:31:19:9D:00:B0:75:02:A3:1F:33:88:E4:86:EB:C5`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC13 install, RC14 upgrade, installed file comparison, uninstaller signature verification and removal.
- The packaged Direct3D renderer ran under Wine on a software-rendered virtual display. It passed a one-minute continuity check, presentation telemetry, picture, Hold, bars, blackout, emergency and stale-feed checks. Present timestamps cannot establish physical panel synchronization.
- Chromium verified projection layout recall and color calibration pixels, 1,200 remaps and 100,000 synthetic timing pairs.
- Chromium with a simulated WebView2 bridge and Linux FFmpeg passed local RTMP interruption, primary retry and backup decoding with 291 ordered audio packets. Linux FFmpeg decoded three independent MKV segments and a recovered recording. External streaming services and sustained storage pressure need Windows rehearsal.
- Chromium verified layout persistence across reloads, source drops, inset and title dragging, preview copy isolation, title fade alpha, redacted diagnostics, checkpoint restore and startup fallback with a corrupt primary save. This simulated damaged storage. A native WebView2 crash was not induced.
- Chromium checked camera preview and cut, three transitions including midpoint pixels, green and blue key alpha, headphone solo isolation and pan, simulated NDI Webcam device selection and audio routing, and pending-frame suppression with emergency blackout at a configured 3840 × 2160. The busy-frame check bypasses actual 4K drawing. Live network video, real monitor devices and GPU throughput require a Windows bench.
- Chromium verified stanza splitting, local verse search, playlist append and reorder, isolated live edits, Program blackout, slide and lower-third pixels, dedicated stage note separation, and simulated Page Down navigation. PowerPoint import passed both a generated ZIP with reordered and hidden slides and a separate two-slide python-pptx file. PowerPoint rendering fidelity and physical clickers are untested.
- Chromium exercised the replay buffer and rendered pixels, automatic live return, blackout clearing, score and countdown, CSV quoting, invalid update retention and manual clearing, invitation generation, voice adjustment, simulated camera presets and keyboard and synthetic MIDI actions. No guest call was placed. Physical PTZ, MIDI, Stream Deck and WebView2 permissions remain unverified.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 167 ordered audio packets. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC13 validation record

Installer SHA-256

`a2043d2f5e3e89979c80efc73ac800e45b502247a0cff61cc3e7130098f3ceae`

Test certificate

`sha256 Fingerprint=2D:A5:15:99:93:F8:28:CC:A6:DF:AF:3F:4F:4E:99:E8:5C:1D:97:6B:48:90:9C:3F:7D:CD:94:C6:E7:7E:A3:24`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC12 install, RC13 upgrade, installed file comparison, uninstaller signature verification and removal.
- A simulated WebView2 bridge connected Chromium capture to Linux FFmpeg at reduced resolution. Dropping the loopback RTMP listener triggered one primary retry followed by the configured backup. The backup FLV decoded and 234 audio packets had increasing timestamps with the production audio resampler. Retry exhaustion, manual cancellation and session-only backup configuration were checked.
- The packaged Windows FFmpeg under Wine copied 126 seconds of synthetic video and audio into three MKVs. A truncated WebM produced the expected premature-end warning and a playable 100.4-second recovered MKV. All four outputs decoded and the source checksum stayed unchanged. Native file selection, the running WebView2 host, sustained storage pressure and external streaming services need Windows rehearsal.
- Chromium verified layout persistence across reloads, source drops, inset and title dragging, preview copy isolation, title fade alpha, redacted diagnostics, checkpoint restore and startup fallback with a corrupt primary save. This simulated damaged storage. A native WebView2 crash was not induced.
- Chromium checked camera preview and cut, three transitions including midpoint pixels, green and blue key alpha, headphone solo isolation and pan, simulated NDI Webcam device selection and audio routing, and pending-frame suppression with emergency blackout at a configured 3840 × 2160. The busy-frame check bypasses actual 4K drawing. Live network video, real monitor devices and GPU throughput require a Windows bench.
- Chromium verified stanza splitting, local verse search, playlist append and reorder, isolated live edits, Program blackout, slide and lower-third pixels, dedicated stage note separation, and simulated Page Down navigation. PowerPoint import passed both a generated ZIP with reordered and hidden slides and a separate two-slide python-pptx file. PowerPoint rendering fidelity and physical clickers are untested.
- Chromium exercised the replay buffer and rendered pixels, automatic live return, blackout clearing, score and countdown, CSV quoting, invalid update retention and manual clearing, invitation generation, voice adjustment, simulated camera presets and keyboard and synthetic MIDI actions. No guest call was placed. Physical PTZ, MIDI, Stream Deck and WebView2 permissions remain unverified.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 120 ordered audio packets. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC12 validation record

Installer SHA-256

`08a66919e9778a363d746368cb91e89da27b6533b1d74cec5dd74233c83bd50d`

Test certificate

`sha256 Fingerprint=BA:6D:3F:59:B2:A0:E8:0B:26:D9:1B:FC:05:A2:B6:04:80:1F:DD:F7:45:E8:FD:BF:B4:F7:5E:D7:66:B5:50:9A`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC11 install, RC12 upgrade, installed file comparison, uninstaller signature verification and removal.
- Chromium verified layout persistence across reloads, source drops, inset and title dragging, preview copy isolation, title fade alpha, redacted diagnostics, checkpoint restore and startup fallback with a corrupt primary save. This simulated damaged storage. A native WebView2 crash was not induced.
- Chromium checked camera preview and cut, three transitions including midpoint pixels, green and blue key alpha, headphone solo isolation and pan, simulated NDI Webcam device selection and audio routing, and pending-frame suppression with emergency blackout at a configured 3840 × 2160. The busy-frame check bypasses actual 4K drawing. Live network video, real monitor devices and GPU throughput require a Windows bench.
- Chromium verified stanza splitting, local verse search, playlist append and reorder, isolated live edits, Program blackout, slide and lower-third pixels, dedicated stage note separation, and simulated Page Down navigation. PowerPoint import passed both a generated ZIP with reordered and hidden slides and a separate two-slide python-pptx file. PowerPoint rendering fidelity and physical clickers are untested.
- Chromium exercised the replay buffer and rendered pixels, automatic live return, blackout clearing, score and countdown, CSV quoting, invalid update retention and manual clearing, invitation generation, voice adjustment, simulated camera presets and keyboard and synthetic MIDI actions. No guest call was placed. Physical PTZ, MIDI, Stream Deck and WebView2 permissions remain unverified.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 110 ordered audio packets. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC11 validation record

Installer SHA-256

`50b8dba0735bfd36bd863eaf6814cfa0266abf989d3abc276dba6144e5232f64`

Test certificate

`sha256 Fingerprint=97:A6:48:F4:C6:51:CF:90:7E:87:8F:DE:CB:79:AC:EB:A7:A8:4D:B0:BF:17:A5:08:92:8E:98:1F:8E:BE:2A:DE`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC10 install, RC11 upgrade, installed file comparison, uninstaller signature verification and removal.
- Chromium checked camera preview and cut, three transitions including midpoint pixels, green and blue key alpha, headphone solo isolation and pan, simulated NDI Webcam device selection and audio routing, and pending-frame suppression with emergency blackout at a configured 3840 × 2160. The busy-frame check bypasses actual 4K drawing. Live network video, real monitor devices and GPU throughput require a Windows bench.
- Chromium verified stanza splitting, local verse search, playlist append and reorder, isolated live edits, Program blackout, slide and lower-third pixels, dedicated stage note separation, and simulated Page Down navigation. PowerPoint import passed both a generated ZIP with reordered and hidden slides and a separate two-slide python-pptx file. PowerPoint rendering fidelity and physical clickers are untested.
- Chromium exercised the replay buffer and rendered pixels, automatic live return, blackout clearing, score and countdown, CSV quoting, invalid update retention and manual clearing, invitation generation, voice adjustment, simulated camera presets and keyboard and synthetic MIDI actions. No guest call was placed. Physical PTZ, MIDI, Stream Deck and WebView2 permissions remain unverified.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 171 ordered audio packets. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC10 validation record

Installer SHA-256

`c8923448da3bef170dfb13dfd41cd7ea96a857b0e4f296a984bf7daf3db53f02`

Test certificate

`sha256 Fingerprint=03:B4:FF:08:E0:BA:35:D7:83:C4:BF:32:D4:CD:34:BF:24:78:2A:52:6B:A7:0B:CF:A1:DF:90:32:F9:1C:DC:BA`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC9 install, RC10 upgrade, installed file comparison, uninstaller signature verification and removal.
- Chromium verified stanza splitting, local verse search, playlist append and reorder, isolated live edits, Program blackout, slide and lower-third pixels, dedicated stage note separation, and simulated Page Down navigation. PowerPoint import passed both a generated ZIP with reordered and hidden slides and a separate two-slide python-pptx file. PowerPoint rendering fidelity and physical clickers are untested.
- Chromium exercised the replay buffer and rendered pixels, automatic live return, blackout clearing, score and countdown, CSV quoting, invalid update retention and manual clearing, invitation generation, voice adjustment, simulated camera presets and keyboard and synthetic MIDI actions. No guest call was placed. Physical PTZ, MIDI, Stream Deck and WebView2 permissions remain unverified.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 127 ordered audio packets. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC9 validation record

Installer SHA-256

`d84dd3682cd3f88953a57e56d2655b6e91cf2da15fd41c42c8e39d4c671a2bfd`

Test certificate

`sha256 Fingerprint=F9:68:5C:69:E1:AE:89:D0:EF:A7:CC:3B:E6:87:AC:58:64:25:D2:E7:E8:C2:89:32:0C:3A:EE:53:DD:1C:C7:B2`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC8 install, RC9 upgrade, installed file comparison, uninstaller signature verification and removal.
- Chromium exercised the replay buffer and rendered pixels, automatic live return, blackout clearing, score and countdown, CSV quoting, invalid update retention and manual clearing, invitation generation, voice adjustment, simulated camera presets and keyboard and synthetic MIDI actions. No guest call was placed. Physical PTZ, MIDI, Stream Deck and WebView2 permissions remain unverified.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 417 ordered audio packets. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC8 validation record

Installer SHA-256

`9a0e80065979fedd6905b27c174e056d4838fdecbdf54f38873d8b01c987565f`

Test certificate

`sha256 Fingerprint=57:6A:B7:6B:45:9A:56:57:DB:46:08:E4:CD:A7:2F:2A:FC:B0:22:B0:BA:F3:FC:49:2B:DD:3F:FE:62:3C:2F:D9`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The C++ protocol tests, Windows cross-build, installer extraction and dependency hashes passed. Wine with simulated WebView2 registration passed RC7 install, RC8 upgrade, installed file comparison, uninstaller signature verification and removal.
- Chromium and WebGL 2 tests checked real output pixels for source orientation, a blank cabinet, a partial slice, RGB gain, edge attenuation and black outside the pinned quadrilateral. They also checked preview visibility, corner dragging, serpentine order, rejection of invalid slices and isolation of draft changes.
- Simulated WebView2 buffers exercised two audience outputs and a stage display together, duplicate monitor refusal, Wall B startup blackout, independent emergency state and disconnect, and Wall B cue selection.
- Show Runner, Multiview, plugin, camera, ISO recording, overlay, studio, direct encoding and local transport regressions passed. RTMP verified 123 ordered audio packets. Encrypted SRT decoded to a 960 × 540 frame. The local transport tests logged I/O diagnostics when the peer disconnected.
- The renderer processes and hotkeys still need native Windows testing with physical LED processors, mixed DPI displays, projectors, real GPUs and stage equipment. No long-duration performance, frame synchronization or platform delivery claims are made.

# RC7 validation record

Installer SHA-256

`ad7e5170704486af122c898b4a4c3b7d6ab56e6e26c391a4897c8c6b94571b06`

Test certificate

`sha256 Fingerprint=87:BA:03:B1:34:DA:32:6C:95:D0:C2:FC:24:90:AA:29:B1:5A:7D:57:A7:4D:4B:AF:43:57:1C:33:C6:AE:92:FF`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The renderer protocol test, Windows cross-build, dependency pins, extracted payload comparison, RC6 install, RC7 upgrade, installed uninstaller verification and removal passed. Wine simulated an existing WebView2 registration.
- The new bridge test exposed a bug where a comma in a media MIME type truncated the Windows transfer. The corrected bridge produced valid Matroska and WebM headers. FFprobe identified direct H.264 and separate camera VP8 at 1920 × 1080, both with Opus. FFmpeg decoded the separate recording and the H.264 stream copied to FLV with AAC.
- Encrypted SRT over loopback delivered H.264 and AAC to a separate Linux FFmpeg receiver. The receive filter produced a 960 × 540 RGBA frame. The listener stopped early by design, resulting in sender I/O diagnostics at shutdown. The RTMP regression decoded video and reported 117 ordered audio packets with a receiver disconnect diagnostic.
- Chromium tests passed for camera preservation after independent recording, endpoint checks, input buffer handling, simulated encoder and CPU/GPU reports, display isolation, plugin isolation, overlays, Show Runner, Multiview and general studio use.
- The native Windows transport bridge, real performance counters, GPU selection, LED equipment, four concurrent ISO recordings and sustained service delivery require on-device testing. Direct H.264 was tested using Chromium on Linux. These results do not establish WebView2 driver behavior or guaranteed hardware acceleration.

# RC6 validation record

Installer SHA-256

`3158cc3ec90d9824a071134173cc72fa15ff365b16492e39197c436f1cf4f335`

Test certificate

`sha256 Fingerprint=A4:AF:AA:D6:31:3B:BC:1F:06:08:75:95:79:18:C7:44:CC:28:7B:2A:74:AB:EA:36:C7:A5:CE:B1:F1:D3:8F:04`

- This is a test-signed prerelease. SHA-256 Authenticode signatures were verified against the temporary self-signed certificate for the host, Direct3D renderer, installer and installed uninstaller. The certificate has no public trust chain or timestamp. Do not install it in a trust store. Trusted publisher signing is untested.
- The Windows cross-build, C++ protocol checks, dependency hashes and extracted payload comparison passed. The RC5 installation, RC6 upgrade and removal passed in Wine with existing WebView2 registration simulated.
- Chromium loaded the sample and a local WebAssembly module, routed graphics independently, updated the live value and terminated a malformed module and a non-returning preview without dropping the active graphic. Opening another show unloaded both workers.
- Simulated dual-output, encoder fallback, overlay, Show Runner and Multiview tests passed. A fixed-duration capture initially yielded an empty recording under load. The app now reports empty captures as failures. The revised smoke test checks an explicit empty capture and waits for data during normal recording. A test clip exposed duplicate audio timestamps. After enabling asynchronous audio resampling, the local RTMP receiver decoded 1080p H.264 and AAC with 174 strictly ordered audio packets. The receiver logged an I/O error on publisher disconnect.
- Native Windows, GPU sessions, physical walls and stage displays, long broadcasts, real platform delivery and publisher verification remain release gates. Chromium here used simulated devices and WebView2 messages. No throughput certification was performed.

# RC5 validation record

Installer SHA-256

`fe912e947967b9ffdd97a81c6b74d7a7dd986b8b10a8b607978ee7dda2c9e88f`

- Windows x64 cross-build, C++ protocol tests, offline dependency hashes and installer archive comparison passed. The extracted payload matched staging.
- Chromium passed tests/production.cjs with simulated WebView2 buffers and messages. It exercised separate outputs, duplicate monitor rejection, independent blackout, one automatic software fallback, custom layout import and a simulated camera overlay. The RC4 overlay, Show Runner, Multiview and studio regression tests passed.
- The encoder probe ran with Linux FFmpeg and selected x264. The bundled Windows FFmpeg listed NVENC, Quick Sync, AMF and x264 under Wine and encoded eight 1080p test frames with the software profile. No working hardware encoder was available in the build environment.
- The Linux FFmpeg loopback RTMP test produced 1920 × 1080 H.264 and AAC and decoded the received file. The receiver reported an I/O error at publisher disconnect. MKV remux retained VP8 and Opus.
- Wine with simulated WebView2 registration passed RC4 install, RC5 upgrade, installed file comparison and removal.
- This unsigned prerelease needs a real Windows setup, actual GPUs, three physical displays, independent hotkey checks, private streaming tests and extended load testing. Neither simulated buffers nor a listed codec establish hardware operation.

# RC4 validation record

Installer SHA-256

`6dfb33868698b6ed5bcd603b092cbb402ecf6b53a73ad2b43711810caf0391bd`

- The Windows cross-build, renderer protocol test, dependency hash checks and archive comparison passed. The extracted installer matched the staging payload and offline WebView2 installer.
- Chromium passed tests/live.cjs for overlay routing, clearing after a timeout, stage text and note isolation, blackout pixels and microphone settings. The tests check the canvas and Web Audio controls. They do not measure physical output or acoustic quality.
- The Show Runner, Multiview and smoke tests passed with simulated devices and desktop communication.
- A disposable Wine profile with WebView2 registration simulated passed RC3 installation, RC4 upgrade, file comparison and removal.
- The unsigned installer still needs testing on native Windows with actual WebView2 setup, physical LED and audio equipment, extended sessions and private streaming destinations.

# RC3 validation record

Installer SHA-256

`b9c6f902fd4548578c1228fc4b0776b0cb9c4be69c71b0af1a266d8c5fcd6081`

- The Windows cross-build and portable renderer protocol tests passed. Extracted setup payload files matched the staged application, browser assets and Microsoft offline WebView2 installer.
- The Show Runner test exercised a selected start cue, saved notes, a timed fade, independent LED assignment, manual hold, keyboard advancement, timer pause and resume, manual takeover, looping and a missing input. A generated audio file exercised program restart and fade-out. These are software state checks, not an acoustic measurement.
- Chromium multiview and studio regressions passed with simulated devices and a simulated desktop bridge. The run included media recovery, independent output, recording and three simultaneous output queues.
- In a disposable Wine environment simulating a previously installed WebView2 runtime, RC2 installation, RC3 upgrade, installed file comparison and removal passed.
- This unsigned build has not been qualified on native Windows, physical LED equipment, live streaming services or in an extended production session.

# RC2 validation record

Installer SHA-256

`6ecf48e89241dd4e13ae2554f29df81d51fc664cd2915a7916469a8836a3e1c3`

- Clean protocol tests and Windows cross-build completed. Extracted NSIS files matched staged payload, studio resources and the offline WebView2 package.
- Chromium tests passed with simulated camera, microphone and desktop bridge. They cover preview-only edits, missing layers, blocked independent cue destinations, emergency blackout, shortcut conflicts and persistence, paging, Simple mode, timed cue cancellation, audio routing, recordings, PDF slides, cache restoration and simultaneous output queues. Layout checks found no horizontal body overflow at 1024, 1280, 1440 and 1920 pixels.
- In a disposable Wine prefix with a simulated pre-existing WebView2 registry entry, installed RC1, upgraded to RC2, compared the installed files against staging and removed the application.
- No physical Windows desktop, LED hardware, real streaming account or sustained production test was used. The installer is unsigned. The RC1 checks below describe earlier component tests and are retained for reference.

# RC1 validation record

Installer SHA-256  

`ac8a295e971336621aa5efacaa8c1cd5a8eef5f4eaaa8d1e2c6340029e3b706f`

| Check | Observed result |
|---|---|
| Cross-build | .NET 10 win-x64 and statically linked MinGW renderer built. Windows imports inspected. |
| Package | Verified FFmpeg archive against the publisher checksum. WebView2 package was retrieved from Microsoft's x64 offline link. Embedded digest matched its Authenticode digest. Linux did not establish a trusted Microsoft issuer chain. |
| Extraction | 7-Zip extraction matched every staged file, including the separate Microsoft runtime installer. |
| Setup lifecycle | In a disposable 64-bit Wine prefix reporting Windows build 22000, with a simulated existing WebView2 registry entry, silent install and reinstall both matched staging. Silent uninstall removed the application. |
| Studio | Headless Chromium using local routes, simulated camera, microphone and Windows bridge passed scene switching, titles, audio bus isolation, master mute, recording, timed playback, PDF import, cache recovery, independent output, emergency state and simultaneous output queue checks. |
| Native renderer | Shipped executable tested in Wine with a virtual 1280 × 720 display and software graphics. A separate producer mapped a 640 × 360 frame. The sampled pixels were red for live and Hold, white on the first colour bar and black for manual, emergency and stale-input blackouts. |
| FFmpeg | Shipped Windows binary in Wine reported RTMPS support. A short WebM recording was encoded with x264 and AAC through RTMP to a local FFmpeg listener. The receiver reported an I/O error when the publisher disconnected. FFprobe recognized 1920 × 1080 H.264 and AAC, and a full decode with error termination enabled succeeded. |

## Limitations

The checks exercised components separately. No physical Windows computer, actual WebView2 installation, production camera or LED processor, GPU encoder, Windows audio device, private social account, signing certificate or multi-hour reliability run was available. The operator UI still owns scene composition and stream capture. There is no redundant broadcast failover. Use BUILD.md for the required Windows acceptance checks before approving an event.
