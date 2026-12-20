# Omega Cast RC4 · Operator workflow comparison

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

## Important differences

Omega Cast still controls a single external LED display. It does not implement ProPresenter's multi-room stage system, vMix hardware control surface support or the full OBS plugin ecosystem. The extra monitors show local compositions before display calibration and transmission. They cannot confirm what an LED processor or streaming platform received. Monitor cues from real receivers during rehearsals.
