# Omega graphics ABI 1

Build a compatible overlay with WABT. Run this from the repository root.

```sh
wat2wasm sdk/poll.wat -o poll.wasm
```

In Settings → Graphics plugins, load poll.wasm and check the preview. The installed sample is built from the same source. Set the caption to `Votes · {value}%` to display the numeric control. Choose outputs and Take plugin. With no draft loaded, Update live commits changes. The elapsed clock starts when preview loads and continues across a take.

## Contract

Export a synchronous function `render(elapsedMs: i32, value: i32)` returning nothing. The first argument is milliseconds since loading, wrapping at 32 bits. The second is an integer from 0 through 100. A fresh drawing list begins on each call. Draw using these two optional function imports, each with five i32 parameters and no result.

| Import | Arguments | Action |
|---|---|---|
| omega.rect | x, y, width, height, color | Fill a rectangle |
| omega.label | x, y, width, height, color | Draw the operator caption inside the box |

Positions and dimensions use thousandths of the destination canvas, measured from its top left. Use positive dimensions and keep the entire rectangle in 0–1000. The palette is 0 dark navy, 1 operator accent, 2 white and 3 muted blue. Design for the destination aspect ratios. Later commands cover earlier ones. The regular overlay slots are composited above plugin graphics.

## Limits

Use a module no larger than 65,536 bytes. Only the custom, type, import, function, global, export and code sections are supported. No linear memory, start section, imported objects, WASI, tables or host callbacks beyond the drawing functions. Only the caption renderer sees caption text. Modules receive no project data, credentials, native bridge or media. Choose trusted modules from verified sources. Runtime checks are not a substitute for code review.

Each slot runs in a dedicated worker at up to about 15 updates per second. A maximum of 64 commands is accepted per update. The host stops the affected worker on an invalid command, trap, incompatible import, initial response over three seconds or later response over 500 milliseconds. Busy systems can also trigger timeouts. Test with the actual show before relying on a plugin.

The studio has one live and one preview worker. A failed preview leaves the live graphic in place. Loading a new project terminates both. Sessions do not persist executable modules. The ABI supports graphics only. Native OBS and VST binaries cannot be loaded.
