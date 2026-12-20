# Omega Cast RC2 · Operator workflow comparison

This review compares documented features with RC1 source behaviour. It does not benchmark encoding speed or rank competitors by reliability.

| Reference | RC1 limitation | RC2 change |
|---|---|---|
| [OBS Studio](https://obsproject.com/) describes Studio Mode and Multiview for eight scenes. | Small source cards did not represent complete scene layouts. Editing a scene shared with Program could put the change on air. | The new paged Multiview draws eight composed scenes per page. Selecting a tile only cues Preview. Edits to scenes assigned to Program, LED or portrait create preview copies. |
| [vMix keyboard and controller shortcuts](https://www.vmix.com/help28/Shortcuts.html) support configurable live controls. | Switching keys were fixed. Operators had to open output settings for common LED controls. | Assign or disable eight letter shortcuts locally. Hold, blackout and resume are available alongside the scene grid. |
| [ProPresenter](https://www.renewedvision.com/propresenter) supports separate feeds for stages, rooms and online audiences. | LED and portrait layouts could be routed independently but were visible together only inside output settings. | Preview, Program, LED and portrait monitors share the same view. Manual and timed cues check the availability of their assigned sources before switching. |

## Important differences

Omega Cast still controls a single external LED display. It does not implement ProPresenter's multi-room stage system, vMix hardware control surface support or the full OBS plugin ecosystem. The extra monitors show local compositions before display calibration and transmission. They cannot confirm what an LED processor or streaming platform received. Monitor cues from real receivers during rehearsals.
