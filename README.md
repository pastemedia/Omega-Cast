# Omega Cast 1.0.1 · Windows 11 x64

Omega Cast is a Windows studio for LED walls, camera switching, recording and simultaneous landscape and portrait live streams.

**Test-signed Windows build. Windows cannot verify the publisher.**

**[Download the 1.0.1 Windows installer](https://github.com/pastemedia/Omega-Cast/releases/download/v1.0.1/Omega-Cast-Setup-1.0.1-x64.exe)** · [Release notes and checksum](https://github.com/pastemedia/Omega-Cast/releases/tag/v1.0.1) · [First rehearsal](#first-rehearsal) · [Comparison](packaging/COMPARISON.md) · [Validation](packaging/VALIDATION.md) · [Build guide](packaging/BUILD.md)

![Omega Cast Studio](docs/studio.png)

Rehearse before using this release on air. Keep an independent hardware blackout option available. A physical Windows production bench and private platform tests are required before public use.

## Changes in 1.0.1

- Replaced blocking browser `confirm()`/`prompt()` dialogs with a non-blocking themed confirmation modal so video preview and live rendering stay running.
- Fixed malformed section headers restoring inline Detach buttons, fixed solid-black initial Preview image caching, and added keyboard/modal safety guards (removing bare `Escape` LED blackout).
- Improved Light-theme WCAG AA contrast across status/warning/offline badges and editors, added sticky modal footers, moved toast notifications clear of the Audio Mixer master fader, and refined responsive layouts for Operator (2-column mixer below 1200 px), Multiview partial pages, and narrow headers/footers.
- Fixed specialty studio workflows across Presentation (live slide sync, paused `AUTO` countdown, empty preview slate), Graphics Studio (ticker auto-scroll, numeric X/Y + readouts, Editorial swatch descender clearance), Audio Studio (logarithmic EQ frequency sliders), Outputs/RTMP/SRT (`Start all configured`, secret Show/Hide toggles, SRT `Reconnect`), Mapping (numeric corner-pin inputs, `Blank / restore selected`), Replay, Schedule, Camera/Switcher, and Hardware.
- Hardened the Windows host and detached panels: separate startup recording-folder validation/fallback, `RenderProcessUnresponsive` recovery, active replay/SRT close prompts, synchronous bounded child-process teardown, output-screen move confirmation, fullscreen window-state preservation, guaranteed `probe` replies, 0-byte cleanup, pre-remux free-space checks, sanitized FFmpeg stderr tails, PDH retry loop, and structured credential errors.
- Hardened setup with a 3 GB free-space check, recursive directory cleanup for upgrades/uninstall, `Publisher`/`EstimatedSize` uninstall keys, and clearer locked-process messaging. Reconciled technical documentation.

## Changes in 1.0.0

Visible thumbnails refresh first. On the native encoder path, frames transfer directly in shared memory instead of taking an intermediate JPEG copy (the legacy fallback path remains unchanged). Switching projects discards late imports, and MP4 exports only take their final name after conversion succeeds. Setup recovers an interrupted installation swap.

[Read the code audit](packaging/AUDIT-v1.md)

## Install

1. Open Omega-Cast-Setup-1.0.1-x64.exe on a Windows 11 x64 computer with at least 3 GB free space. Close the old studio first. Setup is per user and creates Start Menu and Desktop shortcuts. It contains the .NET 10 runtime, Microsoft WebView2 x64 offline installer, FFmpeg 9.1, OmegaRenderer and the entire studio. Existing suitable WebView2 installations are reused. Windows provides Direct3D 11 and the graphics drivers. No separate package download is required.
2. Launch Omega Cast from Start or the Desktop shortcut and open Preflight. For the first rehearsal use the sample project, no network, and an extended display without an audience. 1.0.1 uses a self-signed Authenticode test certificate. Windows cannot confirm the publisher. Do not install the test certificate in any trust store. Observe your Windows security policies.
3. Uninstall via Settings → Apps (which removes the app and both Start Menu and Desktop shortcuts). The previous portable preview, if present, is a separate copy. Uninstall keeps project state in `%LOCALAPPDATA%\OmegaCast`, settings such as the custom recording folder in `HKCU\Software\OmegaCast`, your recordings, Windows credentials and the shared Microsoft WebView2 runtime. Forget saved keys in Go Live or Windows Credential Manager before decommissioning a machine.

## 1.0.0 graphics and presentation

1. Open **Overlays → Graphics Studio**, choose Program, Portrait, Wall A or Wall B and select Lower third. Try Classic, Editorial, Signal or Marquee. Drag to position the design. Replay motion previews the entrance and exit. Cascade reveals the background, name and subtitle in sequence.
2. For a guest list, import a UTF-8 CSV with the columns `title,subtitle` or a JSON array such as `[{"name":"Nora Patel","role":"Festival Director"}]`. Use up to 2,000 rows and 512 KB. JSON accepts up to 24 text or numeric fields per row. Use short identifier names starting with a letter or underscore.
3. Choose **Use row** or type bindings like `{{name}}` and `{{role}}`. Choose `{{scene}}` for the Program scene name and `{{clock}}` for local time. A new import replaces the session table across drafts. Saved templates contain the bindings. Reimport the table when reopening a show.
4. Review the draft, then Take. Each live output keeps its own row and scene name until another Take. The clock keeps running. Missing fields block Take. Clear removes a layer immediately, while Animate out plays its exit.
5. In **Present**, search by title, text, notes or cue number. Preview arrows move between matches off air and stop timed playback. Find live clears the search and locates the current slide. Previous and Next still take cues in the full playlist.

[Sample CSV](docs/guests53.csv) · [Sample JSON](docs/guests53.json)

![Graphics Studio](docs/graphics53.png)

![Filtered presentation playlist](docs/playlist53.png)

## Studio controls

Open **Panels** in the footer to detach the audio mixer or scene cues. The mixer changes live levels and mute states. Scene buttons change Preview only, including in direct-cut mode. Use the main switcher to take a cue to Program. Close studio dialogs to resume panel control. Use a spare operator display and keep the audience screens clear.

Open **Audio Studio → Mix snapshots** to save two send and pan settings for all five buses. Recall requires confirmation and moves the 15 sends over 250 ms. Undo returns to the previous mix. Master volume, mutes, routing, processing and sync remain independent. Saved slots travel with the show. Loading a project never automatically recalls a slot.

Thumbnail images are resized to 384 × 216 WebP and included in saved and exported shows. Remove sensitive images before sharing a show. A large collection of posters can fill local show storage.

Choose **Operator** for large switch controls, cue navigation and a four-channel mixer. **Advanced** restores the editing tools. Both modes respect the project's existing direct-cut setting. Operator mode simplifies the layout and does not restrict access. The mode and multiview page size stay on this computer.

- In Advanced, preview a source and click the picture icon above Preview. Choose a JPEG or PNG up to 8 MB for a shelf thumbnail saved inside the show. A diamond marks a custom picture. Choose **Use live thumbnail** to clear it. Multiview continues to show scene video.
- In Multiview, choose four or eight scenes per page. Click or use a matching number to preview. **Find PGM** returns to the page containing Program without changing Preview.
- In **Go Live**, configure the official servers and keys first. **Apply presets** prepares idle configured social outputs in one click. YouTube and Facebook use landscape at 6000 and 4500 kbps respectively. Instagram uses portrait at 3500 kbps. Check the platform's current requirements and adjust in Configure as needed. Audio mixes, delays, keys, backup routes and custom RTMP/SRT settings stay intact. Review the upload allowance and confirm destinations separately before transmission.

![Operator desk](docs/operator51.png)

![Scene multiview](docs/multi51.png)

![Detached audio mixer](docs/mixer52.png) ![Detached scene cues](docs/cues52.png)

## 1.0.0 rehearsal checks

Apply **Auto** in Settings with replay and outputs stopped. If the current frame rate has no session result, Omega Cast times two seconds of synthetic 1080p H.264 per encoder and verifies the decoded frame count. The reported throughput includes startup and drain. Auto favors hardware meeting the target, then real-time software. Use **Test encoders** to refresh the results after a driver or device change. This check cannot predict several concurrent encodes.

On an Auto stream failure, Omega Cast can try another verified GPU meeting the target before falling back to software. Encoder choices are tracked separately for each destination. The configured primary retry and backup schedule remains in effect. Confirm video and audio at the receiver after any switch.

Unmodified 1080p cameras can now feed native replay slots directly. WebView2 still transfers RGBA through system memory. Each unchanged alternate still can reuse a validated independent GPU keyframe. The counter in Performance shows reused packets. Moving pictures and graphics with effects continue to be captured.

Before starting a broadcast or replay capture, open **Performance → Test GPU sharing**. The Windows renderer tries six alternating colors on a shared 1080p texture using two Direct3D devices on the default adapter. A pass confirms that specific transfer only. Replay still uses shared system memory and an FFmpeg pipe for hardware encoding.

Choose Program and up to two replay angles. Select a native encoder, arm Full HD replay and reopen **Performance**. Compare the frame rate, queued frames, last native frame latency and input path for each view. Amber rates are below 90% of the current target. Check the receiver separately. Export the diagnostic report to retain per-view measurements and the latest sharing test result.

Connect Wall A to an extended monitor and follow Program with mapping off. Switch between images, videos or cameras with Fade, Wipe or Barn doors. On a hardware Direct3D device, the renderer can retain both textures and refresh only layers that change. Check the **Wall A D3D mix submissions** counter in Performance. It counts submissions, not confirmed presents. Keying, live graphics, open LED previews, multiview, software rendering and pairs exceeding the shared buffer use the canvas path. Single-image fades require an untitled incoming source.

Rehearse the intended streams and replay angles together. Performance highlights latched blackouts, interrupted senders, low available system RAM, slow replay and recent frame loss. Stable reports require 30 consecutive samples. Check audio, image quality and sync at the receiver independently.

## Direct replay inputs

The replay monitor counts direct inputs. At 1920 × 1080, Program can feed the encoder before on-air graphics. An unmodified live camera at the same size can go directly to WebCodecs. Changing the framing or adding effects restores canvas rendering. Native replay still copies pixels into shared memory. During a fade to black, every angle uses the same opaque black frame.

Auto codec checks WebCodecs support and prefers a profile the browser reports as smooth and power efficient. These are estimates. Check measured cadence after arming the actual number of cameras. The adaptive target starts at 30 fps and can drop to 15 fps under load.

## Multicamera Full HD replay

Open **Live tools → Replay → Choose angles** and select up to two scenes. In **Full HD library**, click **Program only** to switch to **All angles**, choose a segment length, then **Arm Full HD**. Each angle has its own 1080p WebM with the same Live A mix. Cue the desired view before taking it live. Stop capture before changing the selected scenes.

On Windows, select an encoder before arming replay.

- **Auto codec** requests hardware VP8 or VP9 through WebView2 and otherwise uses browser VP8. A preference cannot confirm GPU use.
- **Native C++** uses the included CPU VP8 encoder.
- **Intel QSV** requests VP9 through Intel Quick Sync.
- **NVIDIA NVENC** and **AMD AMF** request AV1. Use an AV1 encoding-capable GPU and driver with WebView2 AV1 playback support. H.264 support alone is insufficient.

These three native GPU modes are experimental. Each view must produce two independently decodable startup packets in the expected format. If a check fails, the entire group retries on the CPU. The monitor reports the active path and any fallback. Hardware modes use independent pictures, which can fill storage quickly.

If a GPU fails during capture, Studio discards the incomplete segment and tries one fresh CPU recording with the selected views. Expect a gap. A pending save, a stop request or a failed CPU retry ends capture instead. Inspect the saved clips and recording indicator. A clip’s library entry identifies its encoder.

The live monitor shows the slowest angle’s delivered frame rate, target, longest video queue and capture attempts skipped while an encoder was busy. Native modes also show the slowest last frame turnaround, including transfer time. **Direct copy** means Studio copies a snapshot directly into the shared frame buffer. **CPU copy** uses a compatibility path. Neither indicator confirms hardware encoding.

After two consecutive sampling intervals under pressure, Studio reduces the replay target from 30 to 15 fps. Four healthy intervals restore 30 fps. This only changes replay sampling. For an overloaded system, switch to Program only. A missing selected scene stops capture.

During preview or playback, click a view name above the trim controls to cut to another camera from the same segment. The originally cued clip owns the audio, trim points and clock. Alternate views are muted. If a selected view stalls or drifts by more than 65 ms, Studio shows the original picture. Wait for a camera to synchronize before switching. Each extra view costs decode resources.

The encoders stay open between segments and each file begins with a keyframe. Saves wait for a rendered frame with a timeout. Dropped frames and timing gaps are possible. Studio blocks playback if the final video and audio packet times differ by more than 250 ms or a track is missing.

Use **In frame** and **Out frame** on a cued RC43 or newer clip to select the first and last included frames. Preview and Take follow those timestamps. Playout accuracy depends on browser seeking and render speed. Reset trim restores the full range. Export always saves the complete original. Older clips remain playable without frame controls.

## Full HD replay with audio

Open **Live tools → Replay → Full HD library**. Select 5, 10 or 20 second segments and **Arm Full HD**. The HD REC indicator opens the library while recording. Capture uses the clean Program mix at 1920 × 1080, up to 30 fps, before replay and live graphics. It records the Live A mix, including routed microphones. Check permissions before recording.

- **Save & cue** ends the current segment, protects it from rotation and opens a silent preview. **Save segment** protects the segment without changing the cue. Capture continues. Segment boundaries can have gaps. A save covers the current segment only.
- The library retains six rolling segments plus protected clips, up to 100 total clips or 2 GiB. **Keep** protects a rolling clip. Rename protected clips and export originals as VP8, VP9 or AV1 with stereo Opus WebM files. Clips stay in the local WebView2 profile across restarts and are shared across projects. Export important clips before clearing app data or changing workstations. They are separate from project backups.
- Choose **Cue** to preview a clip. Select ½×, ¾× or 1×. The audio button shows the current choice. **Recorded audio** replaces Live A, Live B and Record with the captured Live A soundtrack during playback. **Live audio** keeps commentary live. Venue, Monitor and isolated stems remain live. Check the destination mix before taking a replay.
- **Take replay** starts at the selected in point on Program and following outputs. Return live, a take, blackout, playback failure or clip end restores live routing. The HD recorder continues capturing the underlying mix. **Stop capture** closes the current segment. Wait for saving to finish before closing Studio.

A slow capture warning means Studio observed a render interval above 150 ms or capture backpressure. Check actual exported footage and receiver sync. An encoder may also drop frames. Use the shorter multicamera buffer for synchronized alternate pictures, frame stepping and trimmed reels.

[Live monitor](docs/monitor45.png) · [Full HD library screenshot](docs/replay44.png)

## Sports replay and scoring

Open **Live tools → Replay**. Pick six seconds at up to 15 fps or three seconds at up to 30 fps, then arm the buffer. Changing capture mode clears the rolling buffer. The actual rate depends on Studio cadence and machine load.

- **Replay the last play.** Choose an angle, clip length and speed. Play on Program stops automatic switching. Use the on-air speed buttons from ⅛× to 1×, pause or step frames. Clean live capture continues behind the replay, including while paused. Return live keeps the recent action available. Program blackout clears playback and rolling frames.
- **Build a reel.** Save short highlights, trim each one and select its angle. Use the arrows to reorder clips. Play reel on Program runs the trimmed clips at the chosen speed. Skip clip advances immediately. The last clip returns to live. Audio and graphics stay live throughout. Save files before closing the show.
- **Score a game.** In Score, select Home or Away to show a yellow possession marker. Neither hides it. Undo score reverses the last points change, up to 50 changes. The 24 and 14 second shot clocks follow the game clock, turn red at five seconds and stop at zero. Reset clock hides the shot clock. No horn is transmitted. Once the scoreboard is on air, edits are live.

[Highlight reel](docs/reel41.png) · [Score controls](docs/score41.png)

## Native NDI and DeckLink SDI audio and video

Open **Add source** or **Outputs → Native NDI & SDI** and click **Scan devices**. Hardware routes start only on request. The footer opens active routes. Stop all routes before changing projects.

- Install the [NDI Runtime](https://ndi.video/tools/) x64 on the workstation and restart Studio. Select a discovered sender and connect it to Preview. Inputs are scaled to 1920×1080. Confirm Send Program to publish **Omega Cast Program** to NDI receivers on a trusted network.
- For Blackmagic DeckLink, install [Desktop Video](https://www.blackmagicdesign.com/support/), configure the profile and SDI connectors in Desktop Video Setup and select the correct subdevice. Match the physical signal to 1080p25, 29.97, 30, 50, 59.94 or 60. The worker requests 8-bit YUV 4:2:2 and checks driver support. Use separate ports when full duplex is unavailable.
- Each transport has one input and one Program output. The receiver or card sets the actual throughput. Check for skipped or repeated frames, especially when Studio and output rates differ. Missing input goes black. Each output has an independent Blackout control and goes black after one second without new Program frames while its worker is running. LED wall blackout does not mute these routes. Verify signal at the destination and keep hardware blackout available.
- **Embedded audio.** Native inputs follow the main Program source through Screen audio. Each output sends the final Live A mix, including any enabled microphones. Check the mix before sending. NDI accepts 48 kHz float channels 1 and 2 and duplicates mono. DeckLink uses 48 kHz 16-bit stereo. If a device reports audio unavailable, check its format and driver. Video can continue without audio.
- **Sync ms.** Use a clap or a flash and tone at the destination. If sound arrives early, add the measured difference as a positive audio delay (0–300 ms). If sound arrives late, use a negative output value down to −100 ms to delay the picture in whole frames. Adjust one route at a time during rehearsal. Changes can briefly interrupt playback. Settings reset when the route closes.
- **Signal checks.** Blackout silences the corresponding outgoing audio. The Mute button changes only that route. Watch for gaps from starvation and trims from discarded audio. Check the actual receiver for audio, lip sync and delivery. A stalled route stops so the operator can check the device and reconnect.
- No genlock, interlace, key/fill or UHD. The installer includes the worker. Optional NDI runtime and card drivers are supplied separately by their vendors. These paths need Windows and equipment testing before live use.

## Find a shot and check framing

In Studio, type part of a source name and narrow the list to live inputs, clips, stills or audio. The numbers stay attached to the same sources while you filter. Click a matching tile to cue it in Preview. Clear the filters with the × button or press Escape inside the search field.

Use the framing button above Preview to check the 5% and 10% margins. These guides are local to Preview and stay out of Program, recordings and wall feeds. Green marks Preview and red marks Program. Press Enter for Cut or Space for Auto with keyboard focus outside the form controls.

[Light appearance with framing guides](docs/light38.png)

## Frame timing and output diagnostics

[Performance panel with simulated workload and encoder counters](docs/performance37.png)

Open Broadcast monitor → Performance. The header divides completed studio
frames by the actual sampling interval. Compare P95 with the frame budget
(33.3 ms at 30 fps). P95 is the time within which 95% of measured frames
finished their main-thread work. The bars show average time per frame spent
on Program, output preparation and operator previews. GPU completion and
platform delivery are outside these measurements.

- Render misses count unused studio frame slots. They can occur even when
  render work is short, for example when the display refresh rate is too low.
- Drops come from FFmpeg. Skips, repeats and replaced pictures come from the
  native video pipeline. Repeated pictures can be intentional. Do not add
  these counters together as a viewer loss estimate.
- The output table shows changes since the previous sample. A new attempt
  needs a baseline. The last-minute summary includes observed changes across
  attempts. Export report retains up to five minutes of samples using output
  slot numbers. Confirm delivery on the receiver.
- In Multiview, disconnected Wall A and portrait previews now render on tile
  refreshes. Active outputs retain their normal scheduling. Economy also
  limits the operator camera draft without throttling processed ISO recording.

## Timed playlists and presentation controls

[Timed playback](docs/playlist36.png) · [Presentation controls](docs/present36.png)

In Show Runner → Timed playback, select the scenes to include. Match media
lengths uses the main file duration rounded up to whole seconds. It leaves
holds and live sources alone. Set Restart on program take separately when
you need a file to restart. The timed total excludes transitions and holds.
Save selection stores the selection and cue durations without starting a show.

Choose a starting cue and optionally set local start and stop times. Loop
returns to the first selected cue. Holds still require Next cue. The optional
stop time ends scene automation even while paused or holding. A transition
already underway can finish. The current picture stays on air, and recording
and streaming continue. Keep the PC awake and the studio open. Clock settings
apply to this run only.

For presentations, enable Clicker previews only and Arm clicker. Page Up and
Page Down change Preview and pause any timed slide advancement. Use Take to
Program to put the selected slide on air. Resume timer continues the original
live slide countdown. The on-screen Previous and Next buttons still take live.
Clear removes the slide and disarms the clicker.

## Replay and camera controls

[Camera Studio](docs/bank35.png) · [Replay controls](docs/replay35.png) · [Example key assignments](docs/keys35.png)

In Live tools → Replay, arm the buffer and let it fill before choosing Play on
Program. During playback the position slider and frame buttons **pause the
picture on air**. Audio and graphics stay live. Next angle skips views missing
at the selected frame. Resume continues from the captured timestamp at your
chosen speed. Return live ends playback. The six-second buffer holds up to
15 frames per second and two additional views alongside Program.

In Camera Studio, keys 1–6 preview the numbered tiles on the current page.
Previous ready and Next ready cycle through the selected group, skipping
Program, the current preview and unavailable shots. These actions only cue
Preview, even with single-click cut enabled. Cut switches immediately and
Auto uses the selected transition. Check the preview before taking a shot.

In Keyboard shortcuts, assign unused letters to the camera and replay actions.
Existing assignments carry forward. New actions default to Off. Camera actions
work in the main workspace and Camera Studio. Replay actions work in the main
workspace and Replay panel. Move focus away from form fields before using
shortcuts. Ctrl+Shift+B remains reserved for audience blackout.

## Split scenes and motion

[Split scene preview](docs/split34.png) · [Graphics Studio controls](docs/graphics34.png)

Open the Preview scene inspector and choose a second source. Use Side by side
for an interview or Stacked for a vertical feed. Adjust Main share between
20% and 80% and optionally enable the accent divider. Scene titles span the
whole output. Picture in picture retains its draggable inset.

Choose Diagonal or Blinds in the transition menu or a scheduled cue. The
selected duration controls the transition. Cut still switches immediately.

In Graphics Studio, choose the output first. Set Entrance and Exit independently,
then use Replay motion to preview the draft. Take copies the design to that
output. Animate out uses the live design's exit and Clear layer removes it
immediately. Exit after sets the number of seconds before the exit starts.
Zero keeps the layer on air until you remove or replace it. Animated exits
take 420 ms. Existing templates default to a cut on exit.

## Input check and stream recovery

Open Audio Studio → Input check to see sampled pre-fader peaks for Microphone,
Media and Screen audio. Trim adjusts the input by up to 12 dB in either direction
for this session and affects all downstream mixes. Clear peaks after each adjustment.

Connect headphones first. Enable monitoring in Headphones, return to Input check
and choose Listen. The selected input replaces the headphone mix at −18 dB,
including when the channel is muted. Master mute still applies. End listen,
close the panel or switch panels to restore normal monitoring.

If Windows reports offline when a stream retry is due, that destination waits
up to two minutes for connectivity. It resumes the scheduled attempt when the
network returns. In Go Live, select Retry now to try a reachable local server
during the wait, or Stop to cancel. After expiry start the destination manually.
An online network signal cannot confirm delivery. Check the receiving platform.

## Multiview and preflight

Press M for Multiview. A tile can show Program (PGM), Preview (PVW), Wall A (A),
Wall B (B) and portrait (9:16) together. A, B and 9:16 indicate explicit routes.
A display following Program inherits PGM. Confirm physical output in Walls.
With seven or eight tiles, the header keeps four meters visible. Select the
sending count to inspect the broadcast monitor.

Open Preflight before taking a cue. Review warnings at the top, including
missing layers on the next take, wall locks and duplicate stream routes.
Refresh requests new screen and recording drive data. Below 512 MiB free,
clear space before recording. Check actual upload speed and platform playback
separately. A connected network alone cannot confirm delivery.

## Audience blackout and recovery

Open **Walls** in the footer or **Audience recovery** in Broadcast monitor. Use **Black out audience walls** to lock both connected or connecting audience outputs. **Ctrl+Shift+B** does the same while Studio has focus. The command leaves stage, Program, audio, recording and streams running. Use the independent stage blackout if needed.

- Check the physical displays. The panel reports software state. A lock remains on that wall slot through a reconnect during this session. Resume and pattern controls cannot bypass it.
- Choose **Prepare Live** for one blacked-out wall. On native displays wait for a renderer refresh and a free frame buffer. Check the assigned source, then choose **Restore selected wall** within eight seconds. Cancel or let the request expire to stay black. Repeat for the other wall only when ready.
- A changed emergency code or display connection cancels preparation. Wait for device rebuilding to finish. The renderer requires a fresh picture after black before showing video again.
- The Studio shortcut requires a responsive app. Keep an independent hardware blackout available and test the individual global shortcuts for Wall A, Wall B and stage on the venue equipment.

## Destination timing and readiness

Open **Live destinations → Configure**. If speech reaches a receiver before the picture, add the measured difference under **Audio delay**. Use a whole number from 0 to 1,000 ms. For example, a clap heard 120 ms early needs 120 ms of delay. Rehearse at the receiver. If audio already arrives late, adding delay will make it later.

- Set each destination separately, including the custom SRT caller. Delay is applied after mix selection and adds to any channel delay. It does not affect Program recording, the room or the other streams.
- The delay stays with retries and backup switches. It is session-only. Loading a saved Windows credential resets that slot's delay to zero. Stop the destination before editing it.
- **Readiness and recording** shows layout, audio bus, delay and whether an SRT passphrase is set. Matching RTMP server and key combinations across primary and backup routes prompt a warning before launch. Check the server dashboards too. Different URLs can still point to the same service.

## Preview workload and output diagnostics

Open **Performance** to change the preview workload during a rehearsal or show. This session setting leaves Program, audience, stage, recording and stream targets unchanged.

- **Adaptive** starts each session. With a stream or Program recording running, three consecutive pressure samples reduce operator previews to at most 10 fps and tiles to 2 fps. Pressure includes new drops or native skips, a queue over 8 MB, positive encoder speed below 0.9×, CPU at least 90% or GPU at least 95%. Ten clear samples release the extra limit. Samples normally arrive once a second.
- **Economy** holds the reduced preview limits. **Render timing only** keeps the existing response to missed render deadlines. That safeguard is active in all modes.
- Check **Broadcast monitor** for the current preview state. In an exported diagnostics report, each sample's outputs use slot 0 for Program recording and 1–4 for live destinations. Counters are per attempt. New skips and drops use changes since the previous sample and start at zero after reconnection. Static pictures can repeat without triggering a reduction. Check the receiver for actual motion and sound sync.

## Native FFmpeg pipeline · experimental

Open **Studio settings** and enable native processing separately for **Program recording** and **Live destinations**. Choose a stream encoder, then apply settings before starting outputs. These options reset on restart. Leave them off to use the previous recording and streaming paths.

- Start with a single 1080p output at 24 fps, using Software or a GPU profile that passed Test encoders. Auto uses the existing probe results. WebView2 Direct H.264 mode is incompatible with this pipeline. Disable direct Program capture and MKV segmentation before switching Program to native.
- Program records continuous H.264 and AAC in one MKV at a target video bitrate of 10 Mbps. Live outputs retain their configured bitrates, aspect ratios, audio buses and retry policies. The native mode does not change camera ISO or audio stem capture.
- A browser worker creates 92% quality JPEG pictures. Outputs showing the same canvas share each snapshot. Native workers use private local pipes and bundled FFmpeg to encode H.264. JPEG compression can soften text and fine detail. Audio still uses browser Opus capture.
- Capture begins after FFmpeg connects. RC31 assigns each picture a timestamp. If a write stalls, the next picture uses the current time. This produces variable frame rate video under load. Verify that the receiver accepts variable frame rate before using native mode.
- **Broadcast monitor** shows three counters. Repeats reuse the last picture, including static slides. Replacements count waiting pictures superseded by newer ones. Skips count elapsed frame slots omitted from the output. Watch a moving shot at the receiver and check sound sync.
- A five-second write timeout or five seconds without a picture can interrupt output. Live destinations can retry. Keep native Live off for important broadcasts until tested on your Windows system.

Use only for rehearsal. Verify audio with a sync slate, test sustained motion and network interruption locally, and check the actual destination before deployment.

## Recording and sync

- **Settings → Record Program directly to H.264 / Opus MKV** appears when WebView2 reports support. Apply before recording. This session-only option bypasses VP8 for Program and leaves the stream encoder, ISO recordings and audio stems unchanged. WebView2 selects the encoder. Hardware acceleration depends on the device. Check playback on your intended system.
- Continuous direct recording keeps a Matroska capture and attempts a second, indexed MKV after stop. Allow space for both files. The default remains VP8 WebM with an MKV copy. Segmented recordings use the selected codec and write numbered MKVs only.
- On Windows, Program transfers compressed chunks through a reusable 4 MiB shared buffer. Each write must finish before reuse. Large chunks and unavailable shared buffers use the existing message transport.
- **Settings → Export audio-clock MP4** creates a separate `.sync.mp4` for the latest completed continuous Program recording in this session. It uses the audio timeline, resamples to 48 kHz and produces 30 fps video. It can repeat a picture across gaps or trim video after the audio ends. It cannot reconstruct missing sound or motion, or correct a microphone offset already present in the source. Keep the originals. Use a sync slate to verify the result.
- Walls retry a static picture that has no presentation acknowledgement after 250 ms. Stage and Wall B publish their display mode before handing off pixels. Heartbeat loss and device failures still require manual release.

## Frame pacing and display recovery

- **Broadcast monitor → Performance** shows missed frame slots since launch. These count missed studio render deadlines, separately from encoder drops and display presents. A long pause skips expired deadlines. The studio never queues a burst to catch up.
- During repeated misses the studio draws Preview at up to 10 fps and refreshes thumbnail groups at up to 2 fps. Program, active encoders, wall feeds, stage output and processed camera recordings retain their configured scheduling. A full second of on-time frames restores normal previews. Monitor actual delivered rates on the receiving end.
- **Rebuilding display device** means Direct3D reported a lost, reset or hung device or an internal driver error. The renderer releases the failed device and retries on the same display with increasing intervals up to five seconds. Windows may provide software rendering (WARP). Keep a hardware blackout available.
- Wait for **GPU restored** or **WARP restored**. Check the display and the studio feed. Select **Live** for the affected wall or unblank Stage to release the blackout. A fresh picture must arrive before the image returns. Verify frame rate again after a software fallback. A driver call that never returns, a disconnected monitor or a terminated process may require manual intervention.

## Broadcast mixes

1. Open **Audio Studio → Routing**. Enable the sources for Live A and Live B separately. For example, send the host and music to Live A and only the host to Live B. Check the sends, pan and limiter for each bus in Audio Studio.
2. Choose **Broadcast mixes** in Audio Studio or Live destinations. Assign a mix to each destination before starting. Every destination defaults to Live A. Check the mix names in the confirmation prompt. Stop a stream before changing its assignment. Retries and backup connections retain the selected mix.
3. Adjust each bus by −24 to +6 dB before its limiter. Add up to 2 seconds of delay if sound leads picture. Set delays off air with a sync slate. The Record mix includes bus trim and delay. Isolated recordings omit both.
4. Enable **Lower music under speech**. Check Duck on each bus where speech should reduce media. The detector follows the routed microphone after its send and pan. Threshold is the trigger level in dBFS. Reduction sets attenuation in dB. Attack and release control how quickly gain changes. Hold bridges gaps between words. Screen audio stays at its set level.
5. Read each row from left to right for momentary loudness (400 ms), short-term loudness (3 s), sample peak (100 ms) and held peak since startup or reset. Levels are measured after limiting, before headphone or venue playback and encoding. The master meter follows Live A. These are stereo loudness estimates and sample peaks. Check integrated loudness and true peaks separately.

Settings reset on restart. If audio worklets are unavailable, the mixer passes audio without speech ducking or loudness metering. Verify the selected stream and local recordings before a show.

![Broadcast mixes](docs/audio-production.png)

## Output safety and rendering

- Each native output has a separate Windows thread for its emergency shortcut and watchdog. It can place a black window over the output while Direct3D is blocked. Missing studio heartbeat and missing successful screen presentations each have a 1.2-second threshold. This is a software trigger, not a physical blackout deadline.
- Check **Broadcast monitor → Performance** for **Heartbeat lost**, **Renderer stalled** or **Emergency blackout**. Verify that the studio and output are responding before choosing Live on a wall or Show stage on the confidence display. A restored heartbeat alone does not reveal the old picture.
- Direct3D uploads use reusable dynamic textures. The WebGL camera color and keying pass updates same-size textures in place. Program draws before Preview. When time is short, thumbnail updates continue from the next tile on a later pass. Performance reports count these shortened passes.
- Use an independent hardware blackout. A blocked Windows compositor, GPU driver, operating system or application can prevent a software blackout. Rehearse under full production load with no audience present.

## Multicamera replay

1. Open **Live tools → Cameras**. Select a shot, then **Group preview** to assign a name. Use the same name on several shots and filter by Group. Groups save with the project. Leave a name blank to ungroup. **Single-click cut** takes a ready tile directly to Program. It resets when you reopen the bank or change groups.
2. Open **Replay → Choose angles** and select up to two scenes. Apply clears the rolling buffer. Arm before the action. Program (640 × 360) and optional angles (320 × 180 each) share one capture tick at the selected rate. The views share software timing. Check camera latency separately. An unavailable angle falls back to Program.
3. Choose one, two or three seconds in 30 fps mode, or two, four or six seconds in 15 fps mode. Select a tile and **Play on Program**. Change angles or speed during playback, pause on air, resume or return live. Replay stops rotation and Show Runner. A take returns live. Program blackout clears playback and the rolling buffer. Audio and overlays remain live.
4. **Save highlight** moves the selected duration into session storage and starts a fresh buffer. Name the clip, scrub and mark In and Out. Replay the trimmed selection or **Export WebM** at real time. The adjacent speed export uses the selected replay rate. Export uses the selected angle at 640 × 360 without audio or the replay badge. Check the downloaded file before removing the clip.
5. Saved clips share a limit of 90 captured ticks in addition to the 90-tick rolling buffer. A playing replay can retain up to 90 more ticks. Disarm leaves saved clips available. Loading another show, reloading or exiting discards them. Test memory usage and output frame rates with your actual inputs.

![Multicamera replay](docs/replay-studio.png)

## Performance and recovery

- **Safety change** · If the studio heartbeat stops for 1.2 seconds, the native renderer requests black and latches that output. A returning heartbeat alone leaves it black. Verify the feed, then select Live on each wall or Show stage. A new picture must arrive before video returns. Brief CPU or driver stalls can now interrupt an output. Use an independent hardware blackout.
- **Static displays** · The renderer repeats unchanged frames at roughly ten presents per second or less. New pictures, calibration updates and mode changes bypass that idle interval. Stage composition skips frames while its buffer is busy unless preview is open.
- **Performance** · Open Broadcast monitor → Performance or Diagnostics → Performance. The chart keeps up to 300 one-second samples in memory. A gap means a sample is missing. CPU and busiest GPU engine readings require available Windows counters and are sampled during production or monitoring. Export report includes numerical history, backend, shortcut availability and latch state. Dropped frames are the current encoder totals and may reset after reconnect.
- **Crash recovery** · If WebView2 reports a studio renderer exit, the host requests blackout and stops production. Cover the displays before acknowledging the prompt. Closing the output windows can expose the desktop. The host tries to reload the saved project off air. A browser process exit requires restarting Omega Cast. Inspect interrupted recordings, reconnect devices and verify every output manually.

## Presentation Studio

Open **Present** in the footer. Add lyrics with a blank line between stanzas, choose a reading or import a deck. Select a cue and open **Design**.

- Preview the LED audience and broadcast side by side. Choose full screen, reading or lower third for each, then set alignment, font, size, text color, panel color and opacity. Size is a maximum. Long lines shrink to fit. The broadcast design also reflows for portrait. Only outputs following Program receive the cue.
- Choose Cut, Fade, Wipe or Rise. Animated entrances take 450 ms. Save for one cue or all cues of that kind, including timing. Saving leaves the current on-air image unchanged until the next take.
- **Play timed** takes the selected cue immediately. Set 1–3600 seconds per timed cue. Playback holds on a zero-second cue or the last cue. Stop leaves the cue on air. Manual navigation, editing, Program blackout or changing the playlist stops automation. Clear removes the cue. Check the stage display for the countdown and two upcoming cues.
- **Scripture** can add 1–50 consecutive verses starting at the selected search result, in source file order.
- **PDF text** makes editable cues from selectable text. A page without text cancels the import. Use media import for scanned pages and original artwork. Check reading order and pagination before going live.
- **PowerPoint** takes up to 240 characters from the speaker notes body for private stage use. Both imports split long text across cues. Review notes before sharing a playlist or project.

![Presentation Studio](docs/presentation.png)

## Camera Studio

Open **Live tools → Cameras** for six shots per page. Select a tile to cue Preview. Cut or Auto sends it to Program. Offline shots cannot be taken.

- **Adjust preview** edits the selected scene's main source. Set exposure compensation, contrast, saturation and warmth. **Apply to source** changes every use of that input, including any on-air scenes and processed recordings. Reset draft and apply to remove the source correction. Corrections travel with the show. Use WebGL and verify the actual outputs.
- **Chroma key** supports green, blue and sampled colors. Choose Original and click the background, then inspect the key matte. White keeps the foreground. Set threshold, feather and spill removal. Choose an image from the library for a virtual background. This requires color separation from the subject. The camera key takes priority over a scene key. Scene transforms, titles and other layers are separate.
- Select **PTZ camera** in Add source to request camera movement. PTZ supports six positions per connected track. Device exposure and white balance appear when the driver exposes compatible controls. Set the relevant mode to manual before entering time or temperature. **Apply to device** changes the actual feed, including clean recordings. Check the returned settings. Device settings and PTZ positions are session controls.
- **Rotation** takes selected shots in scene order at intervals of 2 to 3,600 seconds, using cuts or fades. It skips unavailable shots and stops when no other shot is available. The first take happens after one interval. Stop from the camera bank or footer. A manual take, camera bank selection, Program blackout or starting Show Runner cancels rotation. Only start it when ready to change Program.
- **Record inputs** opens Broadcast monitor. Choose Clean for the input feed or Processed for source correction, key and background at the initial input size and show frame rate. Both use Record mix audio. No scene titles or broadcast graphics are captured. Up to four distinct connected inputs may record at once. Verify capacity, sync and playback before going live.

![Camera Studio](docs/camera.png)

## Graphics Studio

Open **Overlays → Graphics Studio**. Choose Program, Portrait, Wall A or Wall B, then choose Lower third, Ticker or Logo. Each output has three independent live layers and separate drafts. Program includes recording and landscape streams. Wall graphics are applied before LED mapping in Live mode. The stage display has no Graphics Studio layers.

- Drag in the draft view to position a graphic. The view shows the assigned scene with other Studio layers. It omits transitions, mapping, plugins and final output processing. Set font, weight, scale, gradient, accent, opacity and width. Ticker speed is measured as a percentage of screen width per second.
- Choose Cut, Fade, Slide or Reveal. **Replay motion** runs only in the draft. **Take to** replaces the selected layer on the named feed. A positive duration clears it automatically. Zero keeps it live until cleared. Hold preserves the captured wall picture. Use the wall's Blackout control for an emergency.
- For a watermark, import an image through Media library first. Choose Logo and select the image. Transparent PNGs work best. Taking a logo snapshots the current image at up to 2,048 pixels on its longest side. Relink the image and take it again to update it.
- Save up to 32 named templates per show. Load a template into the selected output's draft to reuse it. Templates reference library images. Export a portable show to include cached originals. Live states and unsaved drafts reset on show load.
- **Clear layer** removes the selected graphic. **Clear all Studio graphics** clears all four feeds. **Clear all** in Overlays clears both the original overlays and Studio graphics. Clear third-party plugins separately.

[Sample CSV](docs/guests53.csv) · [Sample JSON](docs/guests53.json)

![Graphics Studio](docs/graphics.png)

## Audio Studio

Open the waveform button in **Audio Mixer** or choose **Audio processing → Audio Studio**. Changes apply immediately and reset on restart. Rehearse at low volume with headphones.

- Each strip controls one group of sources. Set the fader, mute, and three parametric EQ bands with frequency, gain and Q. Higher Q narrows the band. Set Gate to −90 dB for bypass and compression ratio to 1:1 for no compression. The gate uses a stereo-linked detector with an 80 ms hold. If its module cannot load, the signal passes through and the gate shows Unavailable.
- Use Delay to hold audio back by 0–2,000 ms when picture arrives late. Microphone processing is additional to Voice settings. Reset strip restores EQ, gate, compressor and delay. It leaves fader, mute and routing alone.
- Choose Live A, Live B, Record, Venue or Monitor to change that bus's sends, stereo pan and sample limiter. Routing enables individual sends and selects the venue device. Headphones enables monitoring and solo. Master mute affects all buses.
- **Record 4 tracks** writes separate stereo Opus WebM files for microphone, media, screen audio and the Record mix. Look for Cast-stem-mic, Cast-stem-media, Cast-stem-screen and Cast-stem-mix in the recording folder. The app also attempts MKV copies. Stop 4 tracks and wait for saving to finish before exiting. Program and camera recordings have separate controls.
- Isolated tracks follow processing, faders, ducking, Record routing, send level, pan and master gain before the bus limiter. Unrouted inputs record silence. The stereo mix includes the Record limiter. The four encoders start together after all files open. Check alignment in your editor because individual encoder timing may differ. Keep headroom on isolated tracks. Test physical sync and playback before an event.

![Audio Studio](docs/audio.png)

## Media library and portable shows

Search by source name, scene name or media type. Use Missing to find unavailable or unreadable imports and Unused to find sources outside scene foregrounds, backgrounds and insets. Relink replaces the source everywhere, so do this off air. A show opens while up to three cached files are retrieved at a time. Allow time for decoding.

Choose **Inspect** on an imported video to scrub a separate muted copy. **Create proxy** records a local VP8 review copy in real time at up to 640 × 360 and 15 fps. Use a clip up to ten minutes long and keep the inspector open. Closing it cancels creation. Review proxies omit audio and may drop frames. The mixer and Program always use the original. Playback controls affect the actual source.

Use **Project → Export portable show** to save an .ocpack containing the project and cached original source files, including rendered PDF slides and unused files. Check the contents before sharing. Open it with **Open show or package** or drop it into the studio. Each media chunk is checked for accidental corruption before import. Only open trusted projects. Leave space for another copy in local storage. The manifest limit is 16 MiB. Large shows depend on WebView2 storage and download limits. Reconnect devices and configure local plugins, credentials and session overlays separately. The smaller .ocast format still uses local references.

![Media library](docs/library.png)

## Projection layouts and output timing

Open **Outputs → LED mapper**. Select Wall A or B and use Preview source → Calibration chart to view color bars, gray steps and a continuous ramp. The chart stays in the editor. It never replaces audience content. Adjust lift, contrast, saturation and warmth alongside RGB gain, gamma and edge blending. Contrast and saturation are percentages with 100 neutral. Positive warmth adds red and reduces blue. The final native display calibration is separate.

- **Layouts** · Six named slots travel with each project. Save draft stores geometry, cabinet order, color settings and mapping enablement. Load into preview recalls a slot on either wall while preserving the selected scene and physical routing. Check Enable mapping and use Apply to send the changes. Export the project to keep an independent copy.
- **Timing** · Open Outputs → Output timing for native present rates, upload rates and recent intervals on both walls and the stage. The A/B comparison matches the same studio frame ID and compares successful Direct3D Present return times in milliseconds, retaining up to 90 samples per output over a three-second comparison window. Repeated pictures can have high present rates and few uploads. Static content or disconnected screens may yield no matching frames.
- **Verification** · These figures measure software timing. Measure physical display delay and synchronization separately. Rehearse color, mapping, emergency hotkeys and watchdog behavior on the actual Windows GPU, display processors and cabling.

![Wall calibration and layouts](docs/projection.png)

## Broadcast reliability

Open **Go Live → Readiness and recording** or **Preflight → Broadcast readiness**. Refresh for current recording-drive space. The upload estimate adds 160 kbps audio per configured destination and 25% reserve. Measure actual upload capacity separately. Neither a network link nor encoder progress confirms platform publication.

- **Reconnect** · Streams started through Go Live retry after 3, 6 and 12 seconds. Stop cancels queued attempts. The budget resets after 60 seconds of encoder progress. The watchdog treats 30 seconds without advancing encoder frames as a stalled stream. Monitor the retry countdown, queue and encoder speed in Broadcast monitor.
- **Backup** · In Configure, expand Automatic backup and supply a second RTMP(S) server and key. Review both hosts before starting. The first retry uses the primary. The next two use the backup if configured. A successful backup stays selected until a manual stop and new start. Failover interrupts delivery. Backup credentials last only for this session and are cleared when loading a saved primary or switching to SRT. SRT reconnects to its original listener.
- **Program recording** · Select the default continuous WebM or 1, 5, 15, 30 or 60 minute MKV segments before pressing Record. Selection resets on restart. FFmpeg copies packets without another video encode. Each take has its own subfolder. Splits occur on keyframes and the final segment can be shorter. Segmented takes have no full WebM or last-recording MP4 conversion. ISO files are unchanged.
- **Recover recording** · Stop recording, select an interrupted local WebM or MKV and leave the studio open. FFmpeg attempts to copy readable packets into a separate MKV in the recording folder. Verify playback and duration. Missing frames, missing headers and severe damage can prevent recovery. Keep the original.
- **Performance** · Studio skips offscreen source and scene thumbnails. Program, preview, external displays and camera switcher updates remain independent of scrolling.

![Broadcast readiness](docs/readiness.png)

## Workspace and scene composition

- Open **Workspace** beside Settings. Choose Studio, Monitor focus or Compact, the first lower panel and a thumbnail size. Save layout on this computer. Monitor focus hides the lower panels. Switch back to Studio to use them.
- Drag a visual source thumbnail onto Preview. Choose Main picture, Background or Inset. Drag an inset to move it and use Edit preview to adjust its size. Changes to a scene shared with Program or a pinned output create a preview copy.
- Open **Graphics → Title designer** to choose a typeface, background style, accent, size, width and alignment. Drag the title in the design preview. Apply design updates Preview. Use Cut or Auto when ready to put it on air.
- Open **Workspace → Recovery** or Project to save a manual checkpoint and restore the previous local save. A startup warning can indicate an interrupted session. If the current save is missing or invalid, Omega Cast tries the previous save and then the manual checkpoint. These copies share local storage, and a large project can exhaust it. Export .ocast files separately before a show. Recovery does not repair recordings, recover missing media or restart outputs.
- **Workspace → Diagnostics** exports a JSON snapshot of frame rate, renderer status, Wall A skipped frames, missing scene numbers, active jobs, error count and local save status. It omits show and source names, file paths, destination URLs and stream keys.

![Title designer](docs/designer.png)

## Camera switching and monitoring

- **Live tools → Cameras** opens six pictures per page with live sources first. Red marks Program and green marks Preview. Select an angle to preview it, then Cut or Auto. This two-step workflow also applies in Simple mode. A manual take stops the show runner. Offline inputs block a take.
- **NDI Webcam** is an optional Windows capture bridge. Install [NDI Tools](https://ndi.video/tools/) separately and choose the sender in NDI Webcam. In Add source → NDI Webcam, choose a labelled NDI video endpoint. Audio defaults to Silent. Select its matching NDI audio endpoint if available. It follows Program through Screen. Allow camera and mic labels briefly opens both default devices. Reconnect after loading a project. Network discovery and decoding run in NDI Tools.
- **Scene editor** lets you choose a photo or video background, enable Chroma key and choose green or blue. Tune threshold, softness and spill suppression in Preview. WebGL is required. The background contributes picture only.
- **Transitions** include Iris, Barn doors and Slide left. Choose the effect and duration in the studio before opening Cameras or save the effect per Show Runner cue.
- **Headphones** opens a post-fader monitor mix with level, pan and solo per stem. Check routing and master mute if a stem is silent. Monitor adjustments take effect immediately, persist until reset or restart and leave Live, Record and Venue unchanged.
- **LED performance** skips redundant compositing when the first native wall still holds a pending frame and no local wall preview needs it. Consecutive draws can share keyed pixels within a frame. Verify actual frame rates and emergency blackout on the intended Windows GPU and LED processor.

![Camera switcher](docs/switcher.png)

## Present · Service playlists

Open **Present** in the footer. Select a cue to preview it. **Take to Program** displays it over the current Program scene, recording and outputs following Program. Independent pinned scenes keep their picture. Previous and Next go directly on air. Clear removes the presentation and disarms the clicker.

- **Lyrics and readings** · Choose Add text and paste the words. A blank line starts a new cue. Single line breaks stay together. Lyrics use the lower part of the picture. Scripture shows the reference above the text. Slide fills the screen.
- **Scripture** · Load a UTF-8 TSV file containing a reference, a tab and the verse on each line. Search by reference or text and click a result to add it. Use material you have permission to display. The library is session-only. Selected verses are saved.
- **PowerPoint** · Import a .pptx up to 64 MB. This extracts text from non-hidden slides in deck order, skipping slides without text. Inspect every cue. Use the PDF media workflow to preserve artwork and positioning. Embedded media, animations and transitions are omitted.
- **Playlist** · Move, edit or remove cues. Changes leave the live text alone until the next Take. The playlist saves with your project. Export it to JSON to reuse in other shows. Load playlist appends cues. Keep each cue within 600 characters and ten lines, up to 500 cues per project.
- **Stage** · The dedicated stage output follows the current and next two cues, cue elapsed time, local time, stage message and private note. Notes are included in project and playlist exports. Check the assigned monitor before writing sensitive information.
- **Clicker** · Arm only while presenting. With studio focus, Page Down and Page Up advance or return one cue. Other dialogs and text entry suspend navigation. Rehearse your device before connecting audience displays.
- **Lower thirds** · Live overlays and CSV titles now fade and slide in over 340 ms. Clear conflicting graphics before taking lyrics.

![Service playlist](docs/present.png)

## Live tools

Open **Live tools** in the footer. Rehearse with the actual devices and watch CPU, GPU and audio levels. Replay, scores, connected CSV files, invitations, PTZ positions and MIDI assignments are session controls.

- **Replay** captures up to six seconds of Program before graphics, at 640 × 360. The faster 30 fps mode covers up to three seconds. Arm before the event. The rolling buffer continues during playback. Audio and graphics continue live. Blackout clears the buffer. Pinned outputs retain their own picture.
- **Score** previews the graphic before Take. Set two teams, points, period and countdown. Once live, edits appear on Program and outputs following Program. Clear before editing off air.
- **Titles** accepts UTF-8 CSV up to 512 KB with an optional title,subtitle header. Quote commas inside values. Take replaces the lower third on all routes. Where supported, Connect local CSV and Watch live row read the selected row by position every second. Keep row order stable. Clearing or replacing that layer stops updates. Reconnect after a read error.
- **Guest** creates a private VDO.Ninja link locally. Send it yourself. Opening the receiver uses an external service and may leave the link in browser history. Capture the receiver window or tab and verify audio separately. Close both sessions to end access. This workflow requires Internet access and does not include a dedicated return audio mix.
- **PTZ** uses camera movement permissions. Add a source with PTZ camera, then use available axes and six presets per supported track. WebView2 and camera driver support varies.
- **Controls** maps Ctrl+Shift+1 through 8 to cut, fade, replay, return live, home +1, away +1, clock and clear scoreboard. Program these as Stream Deck hotkeys with studio focus. A selected Web MIDI input accepts notes 36–43 on all channels, including in the background. Select Off to disconnect.
- **Voice** adjusts microphone bass, treble and compressor attack and release. Set the compression ratio in Audio settings.

![Live scoreboard](docs/director.png)

## LED mapper and dual audience walls

![LED mapper](docs/mapper.png)

Open **Outputs → LED mapper · Walls A and B**. The original LED output is Wall A. Wall B uses a second Direct3D process and a separate monitor. With both audience walls and the independent stage active, use four extended Windows displays including the operator screen. Each output must have a different monitor. Connect A in Output designer, B in the mapper and stage under Independent stage display. Wall B starts black. Check cabling and use Grid before selecting Live.

1. Select the wall, a scene or Follow Program, then choose the source slice. To split one picture, select Left half for A and Right half for B. Both walls share the source canvas dimensions from Outputs. Match the final geometry at the processor.
2. Set up to 24 columns and 16 rows. Numbers identify the source tile at each output position. Straight uses row order. Serpentine reverses alternate rows. Select two tiles to swap their sources. Shift-click blanks or restores a tile. Changing grid dimensions resets tile order. These are equal rectangles in the video signal. No configuration is written to receiver cards.
3. Drag any corner to align the image. The four points must form a convex quadrilateral. Choose rotation in quarter turns. The white grid and blue handles are preview guides only.
4. For overlapping projectors, include the shared region in both source slices, then fade their adjacent edges. For example, try A at left 0 and width 55, B at left 45 and width 55, with an 18.2% right fade on A and left fade on B. Keep blends at zero for adjacent LED cabinets with no overlap. Tune red, green and blue gains and gamma per wall. Existing Direct3D brightness and gamma for A are applied afterwards.
5. **Apply to Wall** commits the selected scene and mapping to the project. Closing the editor, switching walls or resetting the draft discards unapplied edits. Connection, Live, Hold, Grid and Blackout controls act immediately. Hardware assignments are session-only. The preview shows the draft picture even when the wall is black. Check the physical destination before going live.

Show Runner can route each wall independently per cue. The existing LED overlay destination feeds both walls in Live mode. Stage, portrait, recording and streams do not receive the wall geometry. Mapping requires WebGL 2. Test and standby patterns bypass it. A mapped feed that cannot render blacks out. Multiview and existing LED keyboard shortcuts refer to A. When registered, Ctrl+Shift+F11 blanks A, Ctrl+Shift+F9 blanks B and Ctrl+Shift+F10 blanks stage. Use Live to release the affected wall. No frame lock between independent displays is guaranteed.

## Broadcast monitor and individual recording

Click the status button at the bottom of the studio, or open Settings → Broadcast monitor. On Windows, the monitor samples total CPU and the busiest GPU engine while open. A dash means the counter is unavailable or warming up. FFmpeg progress shows output frame rate, bitrate, speed and dropped frames when reported. These figures describe local work. Check the receiver to verify delivery. The queue measures capture data waiting for the desktop host.

Connect a camera or screen, then select **Clean** or **Processed** beside the input under **Broadcast monitor → Individual recordings**. **Clean** uses a clone of the input video without Camera Studio corrections or Program graphics. **Processed** includes Camera Studio corrections and background removal at the initial input size. Up to four ISO recordings can run alongside Program. Each gets the same Record audio mix. Stop each recording separately and wait for saving to finish. Files in the recording folder include the ISO slot and timestamp. Each WebM gets an MKV remux. MP4 export still refers to the latest Program recording. Rehearse disk throughput and available space before a show.

## Direct H.264 streaming

Choose Settings → Stream encoder → Direct H.264 and Apply settings. On supported WebView2 installations the browser produces H.264 with Opus and FFmpeg copies the video while converting audio to AAC. This skips the VP8 intermediate and second video encode. WebView2 controls the encoder implementation, rate control and actual keyframe spacing. Direct mode does not guarantee hardware acceleration. If unsupported, choose Auto or a tested FFmpeg profile. Program recording uses H.264 MKV on the native pipeline (or VP8 WebM on the browser capture path), while individual ISO recordings remain VP8.

## SRT contribution and distribution

Use Go Live → Custom RTMP → Configure SRT caller for MPEG-TS output. This replaces the custom destination for the session. The receiver must listen first. Use Add source → SRT video to connect to one listening sender. Input is video-only, letterboxed at 960 × 540 and 25 fps. Connect audio separately. Disconnect from Broadcast monitor before changing projects. An input timeout closes the feed after 12 seconds without decoded video. Reconnect through Add source or the Reconnect action on the SRT source.

Both directions accept a hostname or IPv4 address, port and latency in milliseconds. Use a matching passphrase on both ends for encryption. Empty means unencrypted. SRT settings are session-only and FFmpeg command lines can expose passphrases to local processes. Use a trusted workstation and endpoints.

## Third-party graphics plugins

Open Settings → Graphics plugins or Sources → Overlays → Graphics plugins. Choose Try sample for an animated poll, or load a trusted .wasm file built for Omega graphics ABI 1. Adjust the caption, value, accent and destinations in preview. Use {value} in the caption to display the slider value. Take plugin puts the preview on the chosen outputs. With no second preview loaded, Update live applies changed controls to the active graphic. Loading another module leaves the active one running until the next take. Clear live removes it. Stop all plugins also unloads the preview.

One live plugin can run alongside the three regular overlay slots. Graphics are drawn beneath those slots and follow program fade to black on linked feeds. Plugins never appear on the independent stage display. Each plugin runs in its own worker and receives only elapsed time and the slider value. Modules unload on project change and are excluded from project files. Only use trusted files. Native OBS, VST and DLL plugins are incompatible.

[Plugin SDK and example](sdk/README.md)

![Plugin preview](docs/plugin.png)

## Independent audience and stage displays

Use three extended Windows displays for simultaneous operation. Keep the studio on the operator monitor. In Outputs select the audience monitor under Extended display, choose Blackout for alignment, then Connect LED. Reopen Outputs and choose a different Stage monitor under Independent stage display. Check the preview and the physical destination before Connect stage. The stage starts with visible cue names and clocks. It uses a separate Direct3D process and a 1280 × 720 canvas updated up to ten times per second. A 16∶9 monitor is recommended.

Choose Live for the audience wall. Send message under Independent stage display addresses presenters only. Blank stage and Show stage work separately from the audience controls. When registered, Ctrl+Shift+F10 latches a stage blackout, and Ctrl+Shift+F11 latches an audience blackout. Clear each from its own controls. A Windows display configuration change closes all active display outputs (Wall A, Wall B, and stage). Verify the physical displays again before reconnecting. Independent stage requires the Windows desktop app.

![Omega Cast independent](docs/independent.png)

## Stream encoder test

In Settings choose the target frame rate, run **Test encoders** and wait for the results before starting a stream. FFmpeg encodes two seconds of moving 1080p H.264 video at 6 Mbps for each profile, then decodes and counts every frame. The test uses temporary local files. An unverified profile may be unavailable, too slow for the test timeout or unable to produce decodable video. Choose **Auto · tested hardware first** and Apply settings. Auto prefers the first passing profile meeting the target frame rate in the order NVIDIA NVENC, Intel Quick Sync, AMD AMF and software x264. Test results last for this session and frame rate only. Untested Auto uses software. On an Auto hardware startup failure or interrupted stream, Omega Cast can try another verified GPU meeting the target before falling back to x264. The switch lasts for that destination’s remaining retries, keeps its audio bus and backup schedule, and appears in Broadcast monitor. Manual encoder choices stay pinned. Check the active profile in Go Live.

These FFmpeg profiles accelerate the final stream encoding stage. On the browser capture path they use VP8 and Opus; on the native pipeline frames transfer directly in shared memory. Direct H.264 mode uses a separate path. The local WebM/MKV recording, MKV remux and MP4 export are unchanged. The test does not measure sustained throughput or simultaneous GPU session limits. Rehearse with all intended destinations.

## Picture overlays and custom layouts

In Sources → Overlays choose a picture from a camera, image, screen or video source. Text is optional. Picture routing adds no audio. Playback is shared with any scene using the same clip. Pick a layout or import a JSON layout file. Each coordinate and size is a percentage of the destination canvas. The picture fits within the rectangle and keeps its aspect ratio. Save up to 24 custom layouts per project. This example places a translucent inset near the top left.

```json
{"name":"Inset","x":4,"y":6,"width":32,"height":35,"opacity":85}
```

JSON layouts are limited to 4096 bytes. Executable graphics plugins use a separate WebAssembly interface.

## Live overlays, stage display and voice

Open **Sources → Overlays**. Choose a lower third, corner badge or announcement. The thumbnail shows the selected graphic on the current scene. Select any combination of Program (including recording), Portrait and LED. Save preset stores the design without putting it on air. Take overlay replaces the active graphic in that slot and saves the preset. All three slots can stay visible through scene changes. Set seconds to zero for manual clearing. Clear one slot or all three from Overlays. Loading a project always starts with the slots off.

For a single external display, **Outputs → Stage** replaces the LED picture with current and next cue names, show countdown or status, local time and an optional message. Confirm the wall faces the presenters before selecting Stage. Everyone looking at that wall can see the cue names and message. Operator notes remain private. Use Clear message before leaving Stage. Select Live to return to the LED scene, or Blackout to blank the display. Stage uses the same single display as the wall. The stream and recording retain their own picture.

**Audio processing** adds a mic low-cut filter (0–300 Hz) and compressor before the microphone fader. Start with 80 Hz, a threshold of −20 dB and a 3:1 ratio, then listen on headphones and adjust. Set frequency to zero and ratio to one to disable their effects. These controls reset when the studio restarts.

![Omega Cast overlays](docs/overlays.png)

## Show Runner

Use Show Runner to see Program, Up Next and the cue clock. Open the sliders beside a cue to add a private operator note, select Cut, Fade, Wipe or Dip to black, and set the transition length and time on air. A cue can change the LED and portrait routes when its transition completes. Cue notes stay in the project file and do not appear in the video.

Choose Timed playback to start at a selected cue immediately or later. The cue duration starts after its transition finishes. Enable **Wait for Next cue** for speeches or other segments with unpredictable lengths. Pause timer freezes the countdown while media continues playing. Stop show cancels automation and leaves the current program on screen. The left and right arrow keys inside Show Runner step through cues. A manual Cut or Auto from Studio takes over and ends automation.

Under Media → Playback, enable Restart on program take to rewind a clip when switching to it from another primary source. This applies to shared media, so a separately routed wall or portrait scene using that clip also sees the rewind. Primary media audio follows the transition with a linear crossfade, or fades through silence for Dip to black. Microphone audio stays independent.

![Omega Cast runner](docs/runner.png)

## Multiview and safer switching

Open Multiview or press M to see Preview, Program, LED and portrait together. Click a tile or use 1–8 to preview a complete scene on the current page. Enter cuts and Space transitions. Selecting a tile in Multiview never takes it directly to Program, including in Simple mode. Up to six tiles leave room for live destination status and audio controls. Seven or eight use the full grid.

Settings → Keyboard shortcuts lets you reassign or turn off shortcuts. Defaults include N and P for the next and previous cues, H to hold the wall, L to resume, A to mute the master mix, B to fade the program to black and F for preflight. These letter shortcuts operate with the studio focused and dialogs closed. Next and previous cues use the target transition and continue timed playback from the selected cue. At the end of a non-looping show the final scene remains visible. A blocked timed cue stops playback and preserves the last program selection.

Applying graphics or inspector changes to a scene assigned to Program, LED or portrait creates a separate preview copy. Take it deliberately, or select the copy in Outputs for independent feeds. Playback controls and relinking still affect shared media. Preflight identifies unavailable sources. The studio blocks a take if the target source, background or picture-in-picture is unavailable. Monitor views show local compositions before downstream calibration and network delivery.

## First rehearsal

- The Pulse Festival sample uses still photos. Click a source to preview, then Cut or Auto to take it. Number keys 1–9 select sources, Enter cuts and Space transitions. The red Program label identifies the program bus even when offline.
- Choose the project name to export the demo or create a new show. Drag in media or PDFs. Each PDF page becomes a slide. Use window capture for a PowerPoint slide show. In Add Source choose a camera, microphone or screen. Share only a presentation window to avoid capturing studio controls.
- The sliders above Preview edit a scene.  Set a background before using green screen. Graphics offers 20 named presets sharing several layouts. In Show Runner use the settings beside each cue for separate LED and portrait selections. Use Timed playback for a loop or scheduled show.
- Audio monitoring starts off. Connect a microphone separately from cameras. Monitor with headphones. Check the master meter before recording. Screen audio depends on the capture picker and device. Streams default to Live A. The LED display carries picture only. In Audio Mixer → Audio routing and ducking, select a dedicated venue audio device and route individual microphone, media and screen stems to Live A, Live B, Record, Venue and Monitor. Enable music ducking to reduce media by 12 dB under speech at the default reduction. Check each mix after restarting. Routing resets on restart.
- Use Ctrl+S to export a .ocast project. It stores scene settings and local media identifiers. Keep your originals. Local cache can be evicted. On a different PC use Media → Relink, then reconnect cameras and microphones. Media imports stay in the local profile after switching shows.

## LED

Use Windows Display Settings → Extend. Match the physical output timing to the LED processor. Move the studio to the operator monitor before starting. Choose Outputs, the extended display, canvas size and scene. Start with Bars or Blackout, connect, check alignment, then select Live. Hold freezes the last uploaded image. Grid checks alignment. Adjust brightness and gamma under LED calibration. Preflight shows the rendering backend and frame counters. When registered successfully, Ctrl+Shift+F11 latches an emergency blackout independent of the operator controls. Select Live explicitly to release it. A missing heartbeat for 1.2 seconds latches blackout. Select Live after verifying the studio is responding. Use the Blackout button, Ctrl+Shift+B, or Ctrl+Shift+F11 to black out audience walls (bare Escape only closes dialogs). Fade to Black affects the program and linked outputs. Independent scenes can remain visible.

The rendered canvas fills the selected monitor. Map custom resolutions at the processor if monitor and wall aspect ratios differ. Keep the app visible and disable Windows sleep and notifications for rehearsals. A display topology change closes the output. The operating system can expose its desktop during a disconnect or app crash.

## Record and stream

- By default, Record writes WebM (or H.264 MKV on the native pipeline) to Videos/Omega Cast. Stop using Record and wait for finalization before closing. The bundled FFmpeg also creates MKV. Settings lets you choose a local drive before recording. The studio requests a stop below 512 MiB free. Reserve additional space for remuxing and export. Settings can transcode the last completed recording of the session to MP4. Allow space for multiple copies.
- Go Live → Configure accepts server URL and stream key separately. Use RTMPS where supported. Select landscape or portrait and check the crop in Outputs. Start only a private, authorized test destination first. Each stream uses a separate encoder and upload. A sending indicator means FFmpeg reported progress. Verify actual publication in the platform dashboard. Instagram Live Producer access and platform-side start/stop controls depend on account eligibility.
- Keys are excluded from projects. Use Save in Windows to store the server and key together in Windows Credential Manager. Select Load saved to reuse them. The FFmpeg command line contains the destination including its key and may be visible to local process inspection tools. Use a trusted PC. See Broadcast reliability for retry timing and optional backup configuration. Use Stop all streams before closing and verify termination on each platform.
- If switching or recording stutters, reduce target frame rate and outputs. Frame rate is a target. Hardware codec availability depends on drivers and the FFmpeg build. The footer measures render cycles, not delivered frames.

## Engineering and release checks

Omega Cast uses a self-contained .NET 10 Windows host with WebView2, Web Audio, WebGL, IndexedDB and MediaRecorder. The separate C++17 Direct3D 11 renderer owns the LED window and receives RGBA frames in shared memory. It implements display scaling, GPU calibration, patterns, Hold, a heartbeat watchdog and emergency blackout. WARP fallback uses CPU rendering. The studio still owns source decoding, scene composition, audio and MediaRecorder capture. A studio crash interrupts production. The LED renderer can black out a stalled feed but cannot keep producing a live show alone.

Build and test instructions are in the source archive under packaging/BUILD.md. Setup contains FFmpeg as a separate executable. See licenses/FFmpeg-build.txt for its configuration and upstream source revision. The publisher provides the Windows build at https://www.gyan.dev/ffmpeg/builds/ and FFmpeg upstream source is at https://github.com/FFmpeg/FFmpeg/commit/74e4393595 . Verify corresponding source and third-party redistribution requirements before public distribution.

Pending release gates include trusted publisher signing, clean Windows installation, upgrades and removal, offline startup, Windows capture and audio permissions, actual GPU encoder support, LED hot-plug, A/V sync within 50 ms, private platform delivery, loss of network, low disk, recovery, and an eight-hour four-camera session with under 0.1% locally dropped frames. Platform account integrations, hardware failover, advanced timeline editing and comprehensive health telemetry remain outside this build.

## Notices

Original Omega Cast icon in studio/assets. Interface icons use Lucide 0.468.0. PDF rendering uses PDF.js 4.10.38. Their licenses are in studio. Microsoft runtime notices are in licenses. The separate FFmpeg executable is bundled under GPLv3 with notices in licenses. The demonstration photos are from Unsplash under https://unsplash.com/license and should be replaced with cleared event assets before broadcasting.
- https://images.unsplash.com/photo-1459749411175-04bf5292ceea
- https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3
- https://images.unsplash.com/photo-1471295253337-3ceaaedca402
- https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee
- https://images.unsplash.com/photo-1501386761578-eac5c94b800a
- https://images.unsplash.com/photo-1506157786151-b8491531f063
- https://images.unsplash.com/photo-1521337581100-8ca9a73a5f79
