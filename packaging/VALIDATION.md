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
