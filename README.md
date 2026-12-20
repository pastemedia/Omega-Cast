# Omega Cast 0.2.0 RC1 · Windows 11 x64

Omega Cast is a Windows studio for LED walls, multi-camera switching, recording and simultaneous landscape and portrait live streams.

**[Download the Windows x64 installer](https://github.com/pastemedia/Omega-Cast/releases/download/v0.2.0-rc.1/Omega-Cast-Setup-x64.exe)** · [Release notes and checksum](https://github.com/pastemedia/Omega-Cast/releases/tag/v0.2.0-rc.1) · [Validation report](packaging/VALIDATION.md) · [Build from source](packaging/BUILD.md)

![Omega Cast studio with the Pulse Festival rehearsal project](docs/studio.png)

This release candidate is for controlled rehearsals. Keep an independent hardware blackout option available. A physical Windows production bench and private platform tests are required before public use.

## Install

1. Open Omega-Cast-Setup-x64.exe on a Windows 11 x64 computer with at least 3 GB free space. Close the old studio first. Setup is per user. It contains the .NET 10 runtime, Microsoft WebView2 x64 offline installer, FFmpeg 9.1, OmegaRenderer and the entire studio. Existing suitable WebView2 installations are reused. Windows provides Direct3D 11 and the graphics drivers. No separate package download is required.
2. Launch Omega Cast from Start and open Preflight. For the first rehearsal use the sample project, no network, and an extended display without an audience. The setup and app are unsigned. Observe your Windows security policies.
3. Uninstall via Settings → Apps. The previous portable preview, if present, is a separate copy. Uninstall keeps project state in %LOCALAPPDATA%\OmegaCast, your recordings, Windows credentials and the shared Microsoft WebView2 runtime. Forget saved keys in Go Live or Windows Credential Manager before decommissioning a machine.

## First rehearsal

- The Pulse Festival sample uses still photos. Click a source to preview, then Cut or Auto to take it. Number keys 1–9 select sources, Enter cuts and Space transitions. The red Program label identifies the program bus even when offline.
- Choose the project name to export the demo or create a new show. Drag in media or PDFs. Each PDF page becomes a slide. Use window capture for a PowerPoint slide show. In Add Source choose a camera, microphone or screen. Share only a presentation window to avoid capturing studio controls.
- The sliders above Preview edit a scene. Duplicate a live scene before editing to keep the current output unchanged. Set a background before using green screen. Graphics offers 20 named presets sharing several layouts. In Show Runner use the settings beside each cue for separate LED and portrait selections. Use Timed playback for a loop or scheduled show.
- Audio monitoring starts off. Connect a microphone separately from cameras. Monitor with headphones. Check the master meter before recording. Screen audio depends on the capture picker and device. Streams share a live mix. The LED display carries picture only. In Audio Mixer → Audio routing and ducking, select a dedicated venue audio device and route individual microphone, media and screen stems to Live, Record, Venue and Monitor. Enable music ducking to reduce media by 12 dB under speech. Check each mix after restarting. Routing resets on restart.
- Use Ctrl+S to export a .ocast project. It stores scene settings and local media identifiers. Keep your originals. Local cache can be evicted. On a different PC use Media → Relink, then reconnect cameras and microphones. Media imports stay in the local profile after switching shows.

## LED

Use Windows Display Settings → Extend. Match the physical output timing to the LED processor. Move the studio to the operator monitor before starting. Choose Outputs, the extended display, canvas size and scene. Start with Bars or Blackout, connect, check alignment, then select Live. Hold freezes the last uploaded image. Grid checks alignment. Adjust brightness and gamma under LED calibration. Preflight shows the rendering backend and frame counters. When registered successfully, Ctrl+Shift+F11 latches an emergency blackout independent of the operator controls. Select Live explicitly to release it. The renderer also blanks the wall after three seconds without a heartbeat. It can resume when the studio responds. Escape with the studio focused and dialogs closed requests LED blackout. Fade to Black affects the program and linked outputs. Independent scenes can remain visible.

The rendered canvas fills the selected monitor. Map custom resolutions at the processor if monitor and wall aspect ratios differ. Keep the app visible and disable Windows sleep and notifications for rehearsals. A display topology change closes the output. The operating system can expose its desktop during a disconnect or app crash.

## Record and stream

- Record writes WebM to Videos/Omega Cast. Stop using Record and wait for finalization before closing. The bundled FFmpeg also creates MKV. Settings lets you choose a local drive before recording. The studio requests a stop below 512 MB free. Reserve additional space for remuxing and export. Settings can transcode the last completed recording of the session to MP4. Allow space for multiple copies.
- Go Live → Configure accepts server URL and stream key separately. Use RTMPS where supported. Select landscape or portrait and check the crop in Outputs. Start only a private, authorized test destination first. Each stream uses a separate encoder and upload. A sending indicator means FFmpeg reported progress. Verify actual publication in the platform dashboard. Instagram Live Producer access and platform-side start/stop controls depend on account eligibility.
- Keys are excluded from projects. Use Save in Windows to store the server and key together in Windows Credential Manager. Select Load saved to reuse them. The FFmpeg command line contains the destination including its key and may be visible to local process inspection tools. Use a trusted PC. A failed active connection gets one automatic restart attempt. Use Stop all streams before closing and verify termination on each platform.
- If switching or recording stutters, reduce target frame rate and outputs. Frame rate is a target. Hardware codec availability depends on drivers and the FFmpeg build. The footer measures render cycles, not delivered frames.

## Engineering and release checks

Omega Cast uses a self-contained .NET 10 Windows host with WebView2, Web Audio, WebGL, IndexedDB and MediaRecorder. The separate C++17 Direct3D 11 renderer owns the LED window and receives RGBA frames in shared memory. It implements display scaling, GPU calibration, patterns, Hold, a heartbeat watchdog and emergency blackout. WARP fallback uses CPU rendering. The studio still owns source decoding, scene composition, audio and MediaRecorder capture. A studio crash interrupts production. The LED renderer can black out a stalled feed but cannot keep producing a live show alone.

Build and test instructions are in the source archive under packaging/BUILD.md. Setup contains FFmpeg as a separate executable. See licenses/FFmpeg-build.txt for its configuration and upstream source revision. The publisher provides the Windows build at https://www.gyan.dev/ffmpeg/builds/ and FFmpeg upstream source is at https://github.com/FFmpeg/FFmpeg/commit/74e4393595 . Verify corresponding source and third-party redistribution requirements before public distribution.

Pending release gates include code signing, clean Windows installation, upgrades and removal, offline startup, Windows capture and audio permissions, actual GPU encoder support, LED hot-plug, A/V sync within 50 ms, private platform delivery, loss of network, low disk, recovery, and an eight-hour four-camera session with under 0.1% locally dropped frames. Platform account integrations, hardware failover, advanced timeline editing and comprehensive health telemetry remain outside this build.

## Notices

Original Omega Cast icon in studio/assets. Interface icons use Lucide 0.468.0. PDF rendering uses PDF.js 4.10.38. Their licenses are in studio. Microsoft runtime notices are in licenses. The separate FFmpeg executable is bundled under GPLv3 with notices in licenses. The demonstration photos are from Unsplash under https://unsplash.com/license and should be replaced with cleared event assets before broadcasting.
- https://images.unsplash.com/photo-1459749411175-04bf5292ceea
- https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3
- https://images.unsplash.com/photo-1471295253337-3ceaaedca402
- https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee
- https://images.unsplash.com/photo-1501386761578-eac5c94b800a
- https://images.unsplash.com/photo-1506157786151-b8491531f063
- https://images.unsplash.com/photo-1521337581100-8ca9a73a5f79
