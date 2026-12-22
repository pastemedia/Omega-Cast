# Omega Cast 1.0.0 · Operator workflow comparison

This review compares documented features with RC1 source behaviour. It does not benchmark encoding speed or rank competitors by reliability.

| Reference | RC1 limitation | RC2 change |
|---|---|---|
| [OBS Studio](https://obsproject.com/) describes Studio Mode and Multiview for eight scenes. | Small source cards did not represent complete scene layouts. Editing a scene shared with Program could put the change on air. | The new paged Multiview draws eight composed scenes per page. Selecting a tile only cues Preview. Edits to scenes assigned to Program, LED or portrait create preview copies. |
| [vMix keyboard and controller shortcuts](https://www.vmix.com/help28/Shortcuts.html) support configurable live controls. | Switching keys were fixed. Operators had to open output settings for common LED controls. | Assign or disable eight letter shortcuts locally. Hold, blackout and resume are available alongside the scene grid. |
| [ProPresenter](https://www.renewedvision.com/propresenter) supports separate feeds for stages, rooms and online audiences. | LED and portrait layouts could be routed independently but were visible together only inside output settings. | Preview, Program, LED and portrait monitors share the same view. Manual and timed cues check the availability of their assigned sources before switching. |

## RC3 show control

| Reference | RC2 limitation | RC3 change |
|---|---|---|
| [vMix PlayList](https://www.vmix.com/help28/PlayList.html) documents starting from a selected item, manual advancement and per-item transitions. | Timed playback always began at the first scene and made hard cuts. | Select the starting cue, pause and resume its countdown, wait manually for a speaker, and assign each transition and duration. |
| [OBS media sources](https://obsproject.com/kb/media-sources) document restarting playback when a source becomes active. | Preview playback could leave a clip halfway through when taken. | An opt-in restart setting resets a newly selected primary media source on take. |
| [ProPresenter](https://www.renewedvision.com/propresenter) describes organizing presentation content into playlists and operating multiple screens. | The list did not show an operator the current cue, next cue and time remaining together. | A thumbnail rundown shows all three with operator-only notes and per-cue screen assignments. |

These are comparisons against published documentation. No head-to-head hardware test was performed.

## RC4 live production

| Reference | RC3 limitation | RC4 change | Remaining gap |
|---|---|---|---|
| [OBS Compressor Filter](https://obsproject.com/kb/compressor-filter) | A loud speaker could drive the entire mixed output into the limiter. | Set compression threshold and ratio on the mic before mixing, with an optional low-cut filter. | Attack and release are fixed. No sidechain selector or plugin hosting. |
| [vMix Overlay](https://www.vmix.com/help28/Overlay.html) | Titles were part of individual scenes. | Three independent text slots survive cuts, with timed removal and separate Program, portrait and wall switches. | Slots have fixed designs and cannot take arbitrary video inputs. |
| [ProPresenter](https://www.renewedvision.com/propresenter) | The cue clock was only in the operator interface. | Stage displays the current and next scene names, time, countdown and operator-sent message. | Stage takes the LED output. A simultaneous audience wall and dedicated confidence monitor would need another output. |

## RC5 hardware encoding and simultaneous outputs

| Reference | RC4 limitation | RC5 change | Still to verify or implement |
|---|---|---|---|
| [OBS hardware encoding](https://obsproject.com/kb/hardware-encoding) | Manual hardware choices could fail only after the operator started streaming. | Local H.264 encode tests for NVIDIA NVENC, Intel Quick Sync, AMD AMF and x264. Auto uses the first passing profile and retries a failed hardware startup once with software. | Physical GPU and driver testing, session limits and sustained throughput. Browser capture still encodes VP8 first. |
| [vMix Fullscreen](https://www.vmix.com/help28/FullScreen.html) documents dual fullscreen outputs in supported editions. | Stage mode replaced the audience wall. | Two independently addressed Direct3D processes with separate frame buffers, blackout keys and watchdogs. Picture overlays can also take live cameras and clips. | The second display uses a dedicated stage layout. It is not a general-purpose second video mixer. |
| [ProPresenter](https://www.renewedvision.com/propresenter) supports multiple stage displays and other feeds. | Sending stage information required repurposing the only external display. | Keep an audience scene on one display while showing cue names, clocks and presenter-only messages on another. | One presenter display. No multi-room stage distribution. |

Custom JSON picture layouts define position, dimensions and opacity. RC6 adds a separate graphics plugin interface. Monitor views show local compositions before downstream calibration and transmission. Verify actual reception independently.

## RC6 extensibility

| Reference | RC6 implementation | Scope |
|---|---|---|
| [OBS Plugins Guide](https://obsproject.com/kb/plugins-guide) | Third-party WebAssembly graphics modules can be loaded, previewed, taken and stopped individually. | The Omega interface is specific to graphics. OBS native binaries are incompatible. |
| [vMix Overlay](https://www.vmix.com/help28/Overlay.html) | A fourth graphic can run under the three existing overlay slots. Preview a replacement independently while the first module stays live. | One plugin slot with manual take and clear. The other three slots support timeouts. |
| [ProPresenter](https://www.renewedvision.com/propresenter) | A lower third or poll can address Program, portrait and audience LED independently while the presenter monitor keeps its own content. | Caption, number and accent controls. No external data feed or multiple stage distribution. |

The [graphics SDK](../sdk/README.md) includes a buildable sample and resource limits. The comparison covers documented workflows only.

## RC7 broadcast workflows

| Reference | RC7 implementation | Remaining limitation |
|---|---|---|
| [OBS hardware encoding](https://obsproject.com/kb/hardware-encoding) | Direct H.264 can skip intermediate VP8 and stream-copy browser video to RTMP or SRT. Existing FFmpeg hardware profiles remain available. | WebView2 decides whether to use hardware in Direct mode. No zero-copy native GPU compositor or guaranteed device selection. |
| [vMix MultiCorder](https://www.vmix.com/help28/MultiCorder.html) | Record up to four connected video tracks independently from Program. | Each file includes the Record mix. There is no per-camera audio isolation or synchronized replay server. |
| [ProPresenter](https://www.renewedvision.com/propresenter) | A received SRT picture becomes a source in the existing cue and independently routed audience workflow. | One 960 × 540 video-only contribution at 25 fps. The confidence display still uses its own dedicated layout. |
| [Wirecast](https://www.telestream.net/wirecast/overview.htm) | The broadcast monitor groups individual recording controls with stream progress, CPU and GPU counters. | No integrated remote guest room or native PTZ control. |

SRT uses caller mode for one input and the custom output. RC39 adds native NDI video discovery, reception and Program transmission, plus Blackmagic DeckLink SDI capture and playback. See the hardware limits below.

## RC8 LED mapping

| Reference | RC8 workflow | Limits |
|---|---|---|
| [Resolume Advanced Output](https://resolume.com/support/en/advanced-output) | Crop a rectangular slice for each wall, reorder equal cabinet tiles, rotate the image, pin four corners and blend adjacent edges. | One slice and one convex quadrilateral per wall. No arbitrary mesh editing, receiver card programming or projector auto-calibration. |
| [vMix Fullscreen](https://www.vmix.com/help28/FullScreen.html) | Wall A and Wall B can follow Program or show different scenes. Each has its own renderer and emergency latch. | Both use the same source canvas resolution. Independent Windows scanout is not genlocked. |
| [ProPresenter](https://www.renewedvision.com/propresenter) | Two audience walls can run alongside the separate stage monitor. Show Runner can change each audience route per cue. | One presenter feed. A four-display setup including the operator is required for all outputs together. |

The mapper transforms audience video with WebGL 2 before transfer to the native Direct3D renderers. The existing Wall A output calibration remains downstream. The preview shows the draft even if the display is black or disconnected.

## RC9 live production

| Reference workflow | Omega Cast RC9 | Remaining limitation |
|---|---|---|
| [OBS Studio](https://obsproject.com/) replay buffer and audio filters | Play a recent Program segment directly on air. Adjust microphone shelves, compressor timing and existing high-pass controls. | Six seconds of reduced-resolution video in memory. No replay clip export or replay audio. |
| [vMix](https://www.vmix.com/software/) instant replay, remote contributors, PTZ and [controller shortcuts](https://www.vmix.com/help28/Shortcuts.html) | Slow motion, VDO.Ninja invitations with manual browser capture, camera track presets, MIDI notes and Stream Deck hotkeys. | Single Program angle. No guest mix-minus, network PTZ protocols, native Stream Deck feedback or configurable MIDI learning. |
| [ProPresenter](https://www.renewedvision.com/propresenter) presentation graphics and clocks | Live scoreboard with countdown and CSV-driven lower thirds alongside the independent stage and audience outputs. | One game clock and one linked lower third. No spreadsheet service or sports hardware feed. |

These are workflow comparisons. Performance, device compatibility and broadcast reliability require separate bench testing.

## RC10 presentation workflows

| Reference workflow | Omega Cast implementation | Limits to rehearse |
|---|---|---|
| [ProPresenter](https://www.renewedvision.com/propresenter) lyrics, scripture and stage screens | Search local readings, split stanzas into cues, preview and take, follow current and next text with a clock and private note on the dedicated stage output. | Supply your own licensed text. One dedicated stage layout. No cloud song catalog. |
| [vMix](https://www.vmix.com/software/) presentation inputs and titles | Read PowerPoint text in slide order, reuse a playlist and animate live lower thirds. | Original PowerPoint layout, builds, video and audio are omitted. Export to PDF for static slide artwork. |
| [OBS Studio](https://obsproject.com/) scene switching and hotkeys | Layer cues on Program without changing scenes. Advance with an armed Page Up or Page Down clicker. | Studio focus required. No phone control server. |

A cue follows Program across outputs. The dedicated confidence display is the only presentation output that draws speaker notes. Exported project and playlist files include those notes.

## RC11 camera production

| Reference | RC11 operator workflow | Remaining gap |
|---|---|---|
| [OBS Studio](https://obsproject.com/) Studio Mode and chroma key filters | Preview first in the camera switcher, adjust green or blue removal and use a separate background. | The key operates on color dominance. No arbitrary color picker or filter stack. |
| [vMix](https://www.vmix.com/software/) multi-input switching, NDI and headphones | Six camera-first tiles per page, three additional transition effects and monitor-only level, pan and solo. [NDI Webcam](https://ndi.video/tools/) endpoints can be selected explicitly. | NDI Tools supplies network reception. No native NDI sender or receiver. Monitoring is post-fader across three stems. |
| [ProPresenter](https://www.renewedvision.com/propresenter) multi-screen events | Pinned audience and confidence feeds remain independent of a Program camera take. Pending Wall A frames can skip a redundant composite. | Test synchronization, GPU load and latency at venue resolution. No frame-lock guarantee. |

## RC12 studio workflows

| Reference | RC12 implementation | Scope |
|---|---|---|
| [OBS Studio](https://obsproject.com/) layouts and scene editing | Three workspace views, thumbnail sizes, panel order and source drops into Preview. | Fixed panel slots and a single movable scene inset. No arbitrary docking. |
| [vMix](https://www.vmix.com/software/) titles and production monitoring | Drag titles into place, style the background and typography and export a diagnostic snapshot. | One designed title per scene alongside live overlays. Diagnostics are a point-in-time report. |
| [ProPresenter](https://www.renewedvision.com/propresenter) operator workflows | Edit shared content in a preview copy, preserve a manual checkpoint and fall back to a previous local project. | The backups are device-local and share the browser storage quota. Export shows for independent archival. |

## RC13 broadcast reliability

| Reference | Omega Cast workflow | Operational limit |
|---|---|---|
| [OBS Studio](https://obsproject.com/) reconnection and recording controls | Three timed retries, an encoder progress watchdog and keyframe-aligned Program segments. Remux readable portions of local files to new MKVs. | Reconnection can lose content. Recovery depends on intact headers and packets. |
| [vMix](https://www.vmix.com/software/) streaming and monitoring | Assign an optional RTMP(S) backup per destination. Inspect the current endpoint role, queued media, progress age and encoder speed. | Sequential failover, with a gap during switching. No redundant uplink or platform confirmation. |
| [ProPresenter](https://www.renewedvision.com/propresenter) multi-output shows | Check Program and portrait sources, configured upload demand and free recording space before going live. | Measured network capacity and physical display checks remain operator tasks. |

These comparisons describe workflow coverage. They do not measure relative uptime, throughput or latency.

## RC14 output engineering

| Reference workflow | Omega Cast RC14 | What to verify at the venue |
|---|---|---|
| [ProPresenter](https://www.renewedvision.com/propresenter) multi-screen layouts | Save six projection layouts per show. Recall cabinet order, geometry, edge fades and color independently on two mapped walls. | Apply each wall separately. Check screen identities, cable order and the independent stage feed. |
| [vMix](https://www.vmix.com/software/) color and production monitoring | Per-wall lift, contrast, saturation and warmth supplement RGB gain and gamma. Compare A/B Direct3D Present completion times on matching studio frames. | The chart is preview-only. Use a meter and actual test content to match panels. The software timing comparison cannot measure light output. |
| [OBS Studio](https://obsproject.com/) projector and performance workflows | Compare native present rates with uploaded picture rates. Reuse constant settings and texture storage on repeated draws. | No hardware synchronization or 4K throughput claim. Measure the complete production workload under sustained load. |

## RC15 media management

| Reference workflow | Omega Cast workflow | Remaining check |
|---|---|---|
| [OBS Studio](https://obsproject.com/kb/media-sources) media sources and missing file recovery | Filter missing or unreadable sources and relink a source across scenes. | Relink files individually. Verify every replacement before enabling outputs. |
| [vMix](https://www.vmix.com/help28/) input previews and video controls | Scrub a separate video decoder or generate a low-resolution muted review copy. | Proxies are local, limited to ten minutes and used for review only. Verify original playback under show load. |
| [ProPresenter](https://support.renewedvision.com/) bundled presentations and media organization | Search by scene or source and package cached originals with the project for another workstation. | Reconnect devices, install local plugins and test storage capacity on the destination. Packages are specific to Omega Cast. |

## RC16 audio production

| Reference | Omega Cast workflow | Limits to check |
|---|---|---|
| [OBS Studio audio filters](https://obsproject.com/kb/audio-filters) and [multiple audio track recording](https://obsproject.com/kb/multiple-audio-track-recording-guide) | Three group strips with parametric EQ, noise gate, compression and delay. Record microphone, media, screen audio and the stereo mix together. | Fixed group assignments. Each stereo pair is a separate Opus file. Check encoder alignment before editing. |
| [vMix audio mixer](https://www.vmix.com/help28/AudioMixer.html) | Independent sends, pan and sample limits for Live, Record, Venue and Monitor. Monitor solo leaves the other sends alone. | Session controls and four fixed buses. Check headroom on stems taken before the Record limiter. |
| [ProPresenter](https://support.renewedvision.com/) venue and broadcast workflows | Separate venue playback device, headphone monitoring and adjustable group delays. | Rehearse device permissions, physical routing and observed lip sync. There is no automatic device latency calibration. |

## RC17 live graphics

| Reference workflow | Omega Cast workflow | Limits to check |
|---|---|---|
| [OBS Studio sources](https://obsproject.com/kb/sources-guide) and filters | Compose a title, moving text and a library watermark on top of the selected feed. The original scene stays unchanged. | Studio has three fixed layers per output. Verify stacking with existing scene titles, scores and plugins. |
| [vMix titles](https://www.vmix.com/help28/) | Drag a lower third, choose its entrance, set an optional clear time and recall named designs without editing a live title. | Templates are specific to Omega Cast. There is no GT project import or freeform keyframe timeline. |
| [ProPresenter](https://support.renewedvision.com/) audience and stage workflows | Choose Program, Portrait, Wall A or Wall B independently. Wall graphics enter the LED mapper before calibration. Stage notes stay separate. | Test real LED aspect ratios, fonts and hardware latency. Draft view shows the assigned scene before final output processing. |

## RC18 camera production

| Reference workflow | Omega Cast workflow | Venue checks |
|---|---|---|
| [OBS Studio filters](https://obsproject.com/kb/filters) | Preview software exposure compensation, contrast, saturation and warmth. Sample a key color, check the matte and choose a still image as background. | Check lighting and edges. Keying requires a distinguishable background and WebGL. Device settings are separate from software corrections. |
| [vMix](https://www.vmix.com/help28/) camera controls and individual recordings | Six PTZ positions per supported track, device controls when exposed, and up to four connected inputs recorded clean or processed with the Record mix. | Check driver support, actual movement, latency, sync, storage and GPU load. These presets use browser camera APIs. |
| [ProPresenter](https://support.renewedvision.com/) live inputs and automated cues | Rotate selected shots using cuts or fades. Skip offline shots. A manual take cancels rotation. | Rehearse switching, blackout and independently assigned screens. Rotation follows scene order and does not change scene-specific routing. |

## RC19 presentation workflows

| Reference workflow | Omega Cast RC19 | Remaining limits |
| --- | --- | --- |
| [OBS Studio](https://obsproject.com/kb/sources-guide) text and scene composition | Use a timed text overlay with independent full-screen LED and lower-third broadcast styling. | Three placements and three fonts. No freeform multi-object slide canvas. |
| [vMix](https://www.vmix.com/help/) presentation inputs | Import editable PowerPoint and PDF text, split long pages and trigger animated entrances. | No native Office playback or embedded animations. Use rendered PDF media or window capture for fidelity. |
| [ProPresenter](https://support.renewedvision.com/) audience, broadcast and stage views | Apply separate themes to a cue or its entire type. Preview two upcoming cues on stage, add consecutive verses and run timed sequences with manual holds. | A fixed stage layout, user-supplied verse library and one shared audience theme for Program-following walls. |

## RC20 reliability workflows

| Reference workflow | Omega Cast RC20 | Rehearsal limits |
| --- | --- | --- |
| [OBS Studio](https://obsproject.com/kb/) statistics and troubleshooting | The Performance chart combines render rate and machine load with encoder speed, retries, backup use and queue peaks. | Five minutes of local samples. No remote platform confirmation. |
| [vMix](https://www.vmix.com/help/) output monitoring | Each native output reports its backend, shortcut registration and heartbeat blackout independently. Static frames repeat at a reduced rate. | No frame lock or hardware failover guarantee. |
| [ProPresenter](https://support.renewedvision.com/) audience and stage operation | A missing heartbeat latches blackout. The operator explicitly releases each output after verifying the feed. | A renderer crash interrupts production. Reconnect and verify all devices after recovery. |

## RC21 multicamera workflows

| Reference workflow | Omega Cast RC21 | Rehearsal limits |
| --- | --- | --- |
| [OBS Studio](https://obsproject.com/kb/) replay buffer | Keep the last two, four or six seconds, cut a highlight by frame and export a silent VP8 WebM. | Session memory only. Export runs in real time. Record Program or individual inputs for archive quality and sound. |
| [vMix](https://www.vmix.com/help/) instant replay | Sample Program and two scenes together, switch views while paused or playing and change playback speed. Group camera tiles and opt in to single-click cuts. | No camera timecode alignment or continuous recording during replay. Up to 15 capture ticks per second. Missing angles show Program. |
| [ProPresenter](https://support.renewedvision.com/) output routing | Replay feeds Program and following outputs. Presentation layers and the dedicated stage view continue independently. | Check current graphics and stage cues before taking a replay. Pinned scenes keep their own picture. |

## RC22 rendering and safety workflows

| Reference workflow | Omega Cast RC22 | What remains to verify |
| --- | --- | --- |
| [OBS Studio](https://obsproject.com/kb/) GPU composition and performance monitoring | Reuse camera textures at fixed dimensions, schedule Program before Preview and spread optional thumbnail work across updates. Performance reports shortened thumbnail passes. | WebView2 may use software rendering. Verify throughput and actual GPU use on the production machine. |
| [vMix](https://www.vmix.com/help/) output monitoring | Check the studio heartbeat separately from successful Direct3D presentation. A dedicated thread can display a black window even when the rendering thread stalls. | The watchdog shares the Windows session, desktop and hardware. It cannot guarantee blackout during a system failure. |
| [ProPresenter](https://support.renewedvision.com/) independent audience and stage operation | Each output has its own emergency shortcut, watchdog and release. An on-air picture must be refreshed after a latch. | Test each extended display at venue resolution and refresh rate, including hotkey conflicts and physical signal loss. |

## RC23 audio production

| Reference workflow | Omega Cast rehearsal | Remaining limits |
|---|---|---|
| [OBS compressor sidechain](https://obsproject.com/kb/compressor-filter) | Enable speech ducking, speak into a routed microphone and compare the media level with Duck off on the other bus. | Fixed mic-to-media control with adjustable reduction. Arbitrary sidechain sources and compressor ratios remain outside this control. |
| [vMix audio buses](https://www.vmix.com/help28/AudioBuses.html) | Assign different Live A and Live B sends to two encoders. Check the chosen tracks through a retry. | Two stream mixes share three source groups. Individual camera and external hardware bus assignments remain limited. |
| [ProPresenter](https://www.renewedvision.com/propresenter) venue and online feeds | Delay the Venue bus to align with an LED wall while leaving the broadcast undelayed. | One venue audio device. Stage and audience display routing does not create additional sound devices. |

The studio meters report short windows and sample peaks. Full-program loudness compliance and physical speaker alignment require separate measurements.

## RC24 frame pacing and recovery

| Workflow reference | Omega Cast check | Limit |
|---|---|---|
| [OBS performance troubleshooting](https://obsproject.com/kb/encoding-performance-troubleshooting) | Compare missed studio deadlines, encoder drops and display presents separately. | A missed slot can include WebView scheduling delays. It does not isolate GPU cost. |
| [vMix](https://www.vmix.com/) production monitoring | Confirm Program continues rendering while preview work is reduced, then check the return to normal preview speed. | Input decoding and the number of simultaneous encoders still affect capacity. |
| [ProPresenter](https://www.renewedvision.com/propresenter) separate output workflows | Rehearse recovery independently for each venue display. Keep the affected feed black until an operator requests a fresh picture. | Rebuilding a reported device failure cannot remap a disconnected display or unblock a frozen Windows compositor. |

## RC25 recording and recovery

| Workflow reference | Omega Cast rehearsal | Limits |
|---|---|---|
| [OBS recording](https://obsproject.com/kb/standard-recording-output-guide) | Choose a Program codec independently of streaming. Verify the capture and indexed MKV. | WebView2 chooses the H.264 backend. Direct recording still uses browser capture. |
| [vMix](https://www.vmix.com/) recording workflows | Compare the audio-clock MP4 against the original with a slate near each end. | This export targets the audio duration and cannot restore dropped frames. |
| [ProPresenter](https://www.renewedvision.com/propresenter) display workflows | Release each display from black onto a static cue. Confirm the picture arrives without changing slides. | Physical routing, driver and display latency require on-site verification. |

## RC26 native encoding

| Workflow reference | Omega Cast check | Limit |
|---|---|---|
| [OBS performance troubleshooting](https://obsproject.com/kb/encoding-performance-troubleshooting) | Compare input pacing, FFmpeg speed, repeated frames and replacements during a moving shot. | Repeated output is not evidence of unique motion frames. |
| [vMix](https://www.vmix.com/) production workflows | Start a recording and a portrait stream. Confirm the correct bus and inspect encoder load. | Each destination runs its own encoder. No automatic capacity guarantee. |
| [ProPresenter](https://www.renewedvision.com/propresenter) output routing | Keep a static room slide while streaming an independent picture. | LED display and broadcast paths still share studio rendering resources. |

## RC27 · Timing under load

| Reference workflow | RC27 rehearsal |
|---|---|
| [OBS encoding performance](https://obsproject.com/kb/encoding-performance-troubleshooting) | Watch skipped slots when a moving source is active. Verify the receiving file's timestamps and count unique pictures separately from repeated ones. |
| [vMix streaming](https://www.vmix.com/) | Start a single destination and confirm the return feed before adding recording. A slow native output can skip elapsed slots instead of sending a burst of old pictures. Test the destination's variable frame rate support. |
| [ProPresenter displays](https://www.renewedvision.com/propresenter) | Hold a static room slide and change the broadcast picture. Repeats on a static canvas are expected. Check that starting the encoder leaves the room output unchanged. |

These are workflow checks. They do not establish comparative performance or compatibility with any particular receiving service.

## RC28 · Encoder verification and reconnection

| Reference workflow | Omega Cast rehearsal |
|---|---|
| [OBS encoding performance](https://obsproject.com/kb/encoding-performance-troubleshooting) | Test each encoder with motion at the intended frame rate. A successful decode confirms a working H.264 path. Check sustained speed, repeats and skipped slots separately. |
| [vMix production](https://www.vmix.com/) | Interrupt a rehearsal destination after it starts sending on Auto hardware. Verify software fallback, retry count and backup endpoint while listening to the selected audio bus. |
| [ProPresenter output routing](https://www.renewedvision.com/propresenter) | During stream recovery, check that the audience slide and stage view remain on their assigned screens. Observe host load when encoding switches to the CPU. |

The recovery decision is local to one destination. It cannot distinguish a driver fault from a network outage. Selecting a specific encoder keeps that choice across retries.

## RC29 · Concurrent outputs

| Workflow reference | Rehearsal |
|---|---|
| [OBS performance guidance](https://obsproject.com/kb/encoding-performance-troubleshooting) | Compare preview state with new drops and native skipped slots. Check whether reducing operator previews restores headroom before changing output quality. |
| [vMix production](https://www.vmix.com/) | Encode a Program recording and a stream together. Decode both files, compare end timestamps and check the receiving feed for repeated motion. |
| [ProPresenter displays](https://www.renewedvision.com/propresenter) | Switch between Economy and Adaptive during a rehearsal. Confirm that audience and stage keep their assignments and timing while operator previews change. |

The Windows benchmark uses separate synthetic sources on a single machine. It does not measure WebView2 capture, display refresh or hardware encoder session limits.

## RC30 · Multi-destination timing

| Workflow reference | Rehearsal |
|---|---|
| [OBS audio configuration](https://obsproject.com/) | Use a clap at the receiver to check for early audio. Adjust the destination delay separately from the input channel delay. |
| [vMix production](https://www.vmix.com/) | Check primary and alternate server and key combinations, then monitor two independent RTMP receivers. Confirm both layouts and audio mixes, including after reconnection. |
| [ProPresenter displays](https://www.renewedvision.com/propresenter) | Verify the local presentation screens and stage timing independently. The stream delay applies only in each destination encoder. |

RC30 supports positive audio delay. It does not automatically measure lip sync or advance late audio. The Windows test measures the start of a synthetic tone in a received stream.

## RC31 · Rehearsal and audience recovery

| Workflow reference | Operator exercise |
|---|---|
| [OBS Studio](https://obsproject.com/) | Watch Program and recording while blanking both audience displays. Confirm the transmitted picture and sound at the receiver. |
| [vMix production](https://www.vmix.com/) | Run the recording and both landscape and portrait streams at once. Compare timestamps, motion and encoder load at each output. |
| [ProPresenter output routing](https://www.renewedvision.com/propresenter) | Keep stage information live during audience blackout. Restore Wall A and Wall B separately with an operator watching each physical screen. |

The slot lock is an operator control within the Studio session. It does not replace the renderer watchdog, the individual global shortcuts or an independent hardware blackout.

## RC32 operator checks

| Reference workflow | Omega Cast rehearsal | Still to verify |
| --- | --- | --- |
| [OBS Studio](https://obsproject.com/) multiview | Fill all eight tiles. Confirm preview and program tallies alongside the four level meters. | Meter accuracy with real devices |
| [vMix](https://www.vmix.com/) streaming | Check the sending and failed counts. Inspect duplicate routes and the upload estimate in Preflight. | Sustained upload and platform ingest |
| [ProPresenter](https://www.renewedvision.com/propresenter) audience and stage screens | Check independent wall assignments, stage blackout and the next cue's routed layers. | Physical display identity, latency and recovery |

These comparisons describe workflow goals. No side-by-side performance benchmark was conducted.

## RC33 rehearsal comparisons

| Reference workflow | Omega Cast check |
| --- | --- |
| OBS Studio audio monitoring | Mute a source, listen to it privately, then verify both stream buses and recording stay silent. |
| vMix audio mixer | Adjust input trim, clear the peak hold and compare pre-fader and post-fader levels. |
| ProPresenter venue output | Confirm that listening to a muted microphone leaves the venue mix unchanged during playback. |

These checks cover three grouped inputs. They do not establish per-device routing parity or physical headphone isolation on the venue's equipment.

## RC34 switching and composition

| Reference workflow | Rehearsal in Omega Cast |
| --- | --- |
| OBS Studio scene transitions | Run Diagonal and Blinds manually, then trigger the same effects from timed cues. |
| vMix layered inputs | Build a two-person scene with a 60/40 split, then stack the same sources for portrait. |
| ProPresenter graphics | Take a lower third on one output, animate it out and replace it before the exit completes. |

The layout controls use two picture sources plus the existing background and graphics. Test the source framing on every assigned output. These workflow comparisons do not measure other products' performance.

## RC35 camera and replay checks

| Reference workflow | Omega Cast rehearsal |
| --- | --- |
| OBS Studio hotkeys | Assign operator letters, reload and verify existing mappings and duplicate rejection. |
| vMix instant replay | Pause on air, step through synchronized angles, then resume at quarter speed. |
| ProPresenter operator controls | Cue a numbered shot during rehearsal and confirm that Program stays unchanged until a take. |

This comparison describes operator tasks. Omega Cast keeps a short in-memory picture buffer, with live audio and graphics. It does not provide full-resolution multichannel replay recording.

## RC36 playlist rehearsal

| Reference workflow | Omega Cast check |
| --- | --- |
| OBS Studio scene control | Stop automated scene changes and confirm that the current scene remains on Program. |
| vMix playlist automation | Select a subset of scenes, match file durations, loop and test a scheduled stop during a hold. |
| ProPresenter stage operation | Advance Preview with the clicker, confirm the live slide is unchanged and resume the timer. |

The wall clock controls a single run. File lengths are a starting point for cue timing. Rehearse transitions and media restart behavior before using the playlist on air.

## RC37 diagnostic workflows

| Reference workflow | Omega Cast rehearsal |
| --- | --- |
| OBS Studio statistics | Compare missed studio slots with drops reported by each encoder. Confirm actual delivery at the receiver. |
| vMix performance monitoring | Compare the main-thread frame budget with P95 work time. Check queue size and native skips while recording and streaming. |
| ProPresenter screen monitoring | Verify that connected walls and stage remain responsive while reducing operator previews. |

These checks describe workflows. They are not cross-product speed measurements.

## RC38 studio controls

For a switching workflow like OBS Studio Mode or vMix Preview and Output, green and red labels now distinguish the two buses on both monitors and source tiles. Use the local 5% and 10% guides to check a lower third before taking it live. For a ProPresenter-style cue list, search the source shelf by name or type while preserving scene order and source numbers. The filter applies to Studio sources only. It does not search slide text or change Multiview assignments.

## RC39 hardware limits

For workflows that use OBS with NDI plugins, vMix or ProPresenter, Omega Cast can now receive one NDI video feed and one DeckLink SDI input alongside concurrent NDI and SDI Program outputs. The optional NDI Webcam bridge remains available. Native routes carry video only. They lack embedded audio, external key/fill, timecode synchronization, scheduled playout and reference lock. Real device and network qualification is pending.

## RC40 embedded audio

RC40 adds stereo hardware audio and per-route sync adjustments to the RC39 video paths. Hardware inputs follow Program via Screen audio. Hardware outputs share the Live A bus. Each output can delay audio or delay video by whole frames. The correction loop compensates for small clock differences using buffer occupancy. It does not provide timecode synchronization, genlock or independent multichannel matrices.

## RC41 sports workflows

The rolling capture supports an OBS-style save of recent action. The live desk adds vMix-style angle changes, immediate speed changes and an ordered reel of trimmed plays. The score graphic combines game and shot countdowns with possession and score correction. Replays are short in-memory pictures, with Program at 640 × 360 and two optional angles at 320 × 180. Audio remains live. Export is silent VP8. There is no full-resolution multichannel replay recording, frame interpolation or external scoreboard feed.

## RC42 replay workflow review

The benchmarks are the [OBS Studio replay buffer](https://obsproject.com/kb/) for preserving recent action, [vMix Instant Replay](https://www.vmix.com/help28/InstantReplay.html) for cueing and replaying a play, and [ProPresenter](https://support.renewedvision.com/) for keeping preview separate from live output. This is an engineering assessment of the workflow, without side-by-side performance testing.

| Operator task | RC41 | RC42 |
| --- | --- | --- |
| Capture an incident | 640 × 360 Program plus two lower-resolution angles | Adds 1920 × 1080 Program segments with Live A sound |
| Protect and review | 90 session-only highlight frames | Save & cue, silent preview and a local library with protected clips |
| Take a replay | Live audio continues | Choice of recorded sound or live commentary on HD replay |
| Recover from interruption | Manual return to live | Adds stall detection, save-before-close handling and transactional clip rotation |

The HD library uses discrete segments. A play crossing a boundary can span two files. It does not offer continuous multi-angle HD capture, timecode lock, seamless stitching or frame-accurate HD trimming. The earlier three-angle desk remains available for short trimmed replays.

## RC43 multicamera replay

| Reference workflow | RC42 | RC43 |
|---|---|---|
| OBS replay buffer | Restart capture codecs at each cut | Keep the encoders running and request a new keyframe at each boundary |
| vMix Instant Replay | One HD angle, no HD trim | Up to three separately cued HD views on one audio clock, with saved frame selections |
| ProPresenter preview and live separation | Preview the entire file silently | Check the selected range silently before taking it live |

Engineering review of operator features only. No direct performance comparison was made. An operator still has to cue one view before playout. The HD library cannot switch cameras mid-replay, stitch plays across files or export a trimmed edit. Hardware encoding depends on VP8 support in the installed WebView2 runtime and driver.

## RC44 encoder and replay review

| Reference workflow | RC43 | RC44 |
|---|---|---|
| OBS hardware encoder selection | Browser VP8 preference | Checks hardware VP8 and VP9, retains browser VP8 fallback and offers an explicit native C++ CPU path |
| vMix Instant Replay switching | Select a camera before playback | Change the visible view during playback while retaining the cued view's clock, trim and audio |
| ProPresenter output isolation | Silent preview | Silent alternate views, with automatic fallback to the original picture when the selected view is unavailable or out of sync |

Engineering assessment of operator workflows. No head-to-head frame rate measurement was made. The synthetic native encoder test excludes browser rendering, live camera input, shared memory transfer, audio, storage and playout. It cannot establish sustained 1080p30 performance in Studio.

## RC45 replay performance review

| Reference workflow | RC44 | RC45 |
|---|---|---|
| OBS encoder selection and stats | Browser preference or native CPU, fps after saving | Adds Intel Quick Sync VP9 startup checks and live fps, target, queue and busy skips |
| vMix replay under load | One slow interval could cap a segment | Checks encoder capacity before drawing, adapts the target under sustained load and restores it after recovery |
| ProPresenter independent outputs | Replay uses the original audio clock | Sampling changes stay local to replay and do not change the configured live outputs |

These are workflow comparisons. Physical Windows capture, sustained 30 fps and competing products were not benchmarked side by side.

## RC46 replay and renderer review

| Reference workflow | RC45 | RC46 |
|---|---|---|
| OBS encoder selection and statistics | Intel VP9 and software choices | Adds NVENC and AMF AV1 requests, last frame turnaround and saved clip encoder names |
| vMix camera replay | Device loss stopped capture | Attempts one CPU restart after losing a GPU and discards the partial segment. Reuses eligible static alternate views |
| ProPresenter display isolation | Pitched Direct3D uploads | Streams aligned hardware texture rows, retaining the ordinary copy for software, narrow or unaligned mappings |

The assessment covers operator features. The recovery can leave a recording gap. Hardware throughput, uninterrupted failover and product-to-product performance remain unverified.

## RC47 workflow review

| Reference workflow | RC46 limitation | RC47 change | Remaining verification |
|---|---|---|---|
| OBS Studio rendering and encoder statistics | Operators had to correlate separate counters | Performance prioritizes blackout, interrupted jobs, memory pressure, replay cadence and encoder loss | Rehearse with real Windows counters and platform feedback |
| vMix multicamera replay | Repainted unchanged camera pictures and created nested WebM Blobs | Reuses eligible camera frames and builds one Blob per exported segment | Three-angle software capture remains slow on the test host |
| ProPresenter audience output | Wall A received a flattened transition every frame | D3D11 retains two eligible stills and mixes them before calibration | Verify physical scanout and failover on the intended display |

Subjective score for the specific rendering, replay and rehearsal workflow rose from 8.4 to 8.5 out of 10. Pixel readback, lower allocation counts and actionable checks improve confidence. The narrow GPU path and low multicamera frame rate limit the gain. These are feature comparisons, without side-by-side performance measurements of competing software.

## RC48 workflow review

| Reference | RC47 limitation | RC48 change | Remaining gap |
|---|---|---|---|
| OBS Studio | Auto codec used fixed preference order | WebCodecs support plus browser smoothness and power efficiency estimates | Benchmarks on real adapters and drivers |
| vMix | Full HD replay staged every input in a separate canvas | Borrowed Program and eligible camera tracks, shared black frame and visible direct-input count | Sustained three-angle 1080p30 remains unverified |
| ProPresenter | Native Wall A transitions only accepted stills | Unmapped camera and video transitions update each texture independently | Physical display validation, mapping and keyed layers |

The targeted comparison covers operator workflows. No competitor was timed on this host. The three-angle sample results overlap RC47, so the tests support reduced copying but do not establish a frame-rate gain.

Subjective workflow score rose from 8.5 to 8.6 out of 10. The independent layer updates, reduced staging and two-hour local continuity result support a small increase. Physical GPU performance and sustained multicamera cadence remain the main limitations.

## RC49 workflow review

| Reference | RC48 limitation | RC49 change | Remaining check |
|---|---|---|---|
| vMix multicamera replay | Separate bridge calls per view | One ordered submission after all inputs are ready, concurrent native workers | Frame cadence on physical cameras |
| OBS Studio diagnostics | A changing slowest view could hide a stalled camera | Per-view rates, queue depth and last native frame latency in Performance and exported samples | Sustained rates under full show load |
| ProPresenter output rehearsal | No default-adapter sharing check | Two-device Direct3D texture test with synchronization and pixel verification | Repeat on Windows hardware and verify scanout |

Subjective workflow score increased from 8.6 to 8.7 out of 10 for the per-view diagnostics and synchronized native submission. The sample three-angle frame rate remains low. The GPU sharing check is separate from the system-memory replay transport. No competitor speed comparison was performed.

## RC50 production-readiness audit

| Reference workflow | RC49 weakness | RC50 result | Open production check |
|---|---|---|---|
| OBS Studio encoder configuration | First passing device won regardless of speed | Auto ranks verified H.264 profiles by measured 1080p throughput and hardware preference | Compare sustained rates under real show load |
| vMix camera replay | Native camera slots always used an intermediate canvas | Eligible cameras transfer directly to the slot. Static alternate angles reuse independent GPU keyframes | Verify 1080p30 across physical cameras and hardware encoders |
| vMix stream redundancy | Auto moved immediately to CPU | Another verified GPU can be tried while retaining destination retry state. Local backup decoded after interruption | Verify real ingest outages and measure viewer-visible gaps |
| ProPresenter audience and stage separation | Replay must isolate blackout and avoid stale pictures | Camera fallback, resolution change and blackout tests passed | Verify on independent physical displays with emergency controls |

Subjective workflow rating increased from 8.7 to 8.8 out of 10 for automatic selection and tested recovery. The short three-angle frame rates overlap RC49. No increase in sustained throughput is established. This is a workflow comparison without competitor speed measurements or production certification.

## RC51 studio review

| Reference workflow | RC50 friction | RC51 change |
|---|---|---|
| OBS Studio preview and multiview | Fixed eight-scene grid made it harder to find Program in long shows | Four or eight slots, matching number keys and a Find PGM button that leaves both buses untouched |
| vMix input monitoring and streaming | Operators had to check individual profile settings | One action sets landscape and portrait rates for configured social routes. The review lists hosts, mixes, delay and estimated upload before the send confirmation |
| ProPresenter booth operation | Editing tools competed with cues. Monitor focus hid the mixer | Operator mode keeps cue navigation, four-channel mixing and audience recovery in reach. Advanced brings the editing panels back |

Subjective workflow score rose from 8.8/10 to 9.0/10. The first 720p pass put wall controls below the fold. Sizing the grid to the space left by the monitors and switcher kept them visible. Custom posters still last only for the session, the mode switch is a layout preference, and broadcast presets require manually provisioned endpoints. This score covers operation of the sample show. It does not measure platform acceptance or Windows reliability.

## RC52 studio workflow review

| Reference workflow | RC51 weakness | RC52 change |
|---|---|---|
| OBS Studio movable docks | Mixer and cues occupied the same workspace as the switcher | Separate mixer and cue windows can be placed on a spare operator display |
| vMix bus control | Switching between prepared send and pan settings required manual edits | Two show-specific snapshots cover all fifteen sends, with a quarter-second ramp and undo |
| ProPresenter presentation cues | Custom shelf art disappeared when the session closed | Each saved show carries compressed thumbnails. Detached cues preview even in direct-cut mode |

Subjective workflow score moved from 9.0 to 9.1 out of 10. Review caught a delayed scene refresh and a wrapped Unmute label. The revised panels refresh on scene changes, reject stale requests and fit the mixer label at 440 pixels. The remaining limits include two snapshot slots, fixed panel types and no physical workstation qualification. The comparison is a feature review, not a head-to-head reliability test.

## RC53 graphics and playlist review

| Reference workflow | RC52 limitation | RC53 change |
|---|---|---|
| OBS Studio preview and program separation | Styling a guest title took manual design edits | Four selectable visual designs and a staged entrance can be previewed on each output |
| vMix data-driven titles | The CSV overlay workflow accepted a fixed pair of columns | Graphics Studio binds local CSV or JSON values to lower thirds and tickers. Take isolates on-air values from later row changes |
| ProPresenter cue navigation | Long playlists required scrolling and the main Next control advanced Program | Search across cue content and notes, preview adjacent matches and locate the live cue |

Subjective studio workflow rating rose from 9.1 to 9.2 out of 10. Review identified excess space above the template save controls and unnecessary redraws for clock titles on still scenes. The gallery now uses the artwork aspect ratio and static clock layers invalidate once per second. Data imports are local and manual. Network subscriptions, arbitrary keyframes and physical receiver checks remain outside this rating.

## 1.0.0 audit

OBS gives operators visibility into render and encoding pressure. Omega Cast now prioritizes visible preview work when the studio is busy. For the vMix multicamera workflow, the native JPEG handoff removes one managed copy per submitted frame. For the ProPresenter project workflow, switching shows cancels the effect of late manifest reads. See the [audit](AUDIT-v1.md) for measurements and limitations. These comparisons describe workflow goals. They do not establish equivalent hardware support or performance.
