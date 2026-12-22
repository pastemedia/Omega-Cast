# Omega Cast 1.0.0 code audit

Compared with RC53 (3f396f5). Treat the installer as test-signed. Windows cannot authenticate the publisher. Rehearse on the target PC with independent blackout and backup recording before any live use.

## Scope

The repository review covered the Windows host, native engine and hardware workers, browser studio, plug-in sample, tests, installer, dependency inventory and build scripts. Automated checks covered all first-party code areas. Manual review concentrated on buffer lifetimes, recording shutdown, imports, rendering pressure, device and plug-in boundaries, and installation. This was a targeted review within each area. It did not independently audit every line of vendor code, drivers or binary runtimes.

## Findings and repairs

| Priority | Finding | Resolution and evidence |
| --- | --- | --- |
| High | Recording shutdown could overlap finalization or conversion. A failed export could occupy the intended MP4 path. | Track outstanding finalization, guard shutdown and recovery, and rename a unique partial file only after FFmpeg success and a size check. Test Windows shutdown and disk-full recovery on the target PC. |
| High | An interrupted setup swap could leave the previous program outside the launch directory. Staging could contain unrelated files. | Restore the previous installation when the app is absent. Refuse to activate a contaminated staging directory. |
| High | A slow import could modify a newly opened show. Invalid second-wall routing could pass validation. | Check project identity after asynchronous reads, limit manifest size before parsing and validate wall B. The new browser regression covers late manifests, oversized reads and invalid routes. |
| Medium | The native pipeline retained a redundant 4 MiB array per encoder. | Pass a bounded read-only span to the synchronous locked copy before acknowledging the frame. Keep the mapping alive through the copy. Savings are based on removed allocations. Windows working set remains unmeasured. |
| Medium | Thumbnail maintenance revisited hidden cards. | Track visibility and prioritize cold previews. The 1,000-card fixture with 12 visible entries took 12 scheduling cycles before and 6 after. Follow-up lookups fell from 1,000 to zero. This measures scheduling only. |
| Medium | Host analyzers flagged unchecked results, culture-dependent formatting and unnecessary allocations. | Recommended .NET analyzer warnings fell from 29 to zero. |

## Checks and limits

- Rebuild with the SDK and dependencies in [BUILD.md](BUILD.md) using `dotnet build -c Release -t:Rebuild --no-restore -p:AnalysisLevel=latest-recommended -p:RunAnalyzers=true`. NuGet reported no known vulnerable direct or transitive packages. A separate npm inventory of lucide 0.468.0, JSZip 3.10.1 and pdfjs-dist 4.10.38 returned no advisories with optional packages omitted. This does not authenticate bundled JavaScript or cover native advisories.
- Checked JavaScript syntax and linted 39 main scripts, six standalone scripts and 49 Node programs. The existing output function named `stop` shadows the browser global. Browser globals inside injected test code also trigger Node lint warnings. Keep the current output API until callers can migrate together.
- Ran the portable engine, protocol, replay-pixel and upload tests with AddressSanitizer and UndefinedBehaviorSanitizer, leak checks disabled. Matched 1,048,576 reference pixels and passed 112 upload cases. Checked four Windows test sources with MinGW. Validated the WebAssembly sample and checked shell and Python syntax.
- Run `node tests/thumbnail-budget.cjs /path/to/RC53/payload`, `node tests/v1.cjs` and `node tests/mux-benchmark.cjs /path/to/RC53/payload`. The VP8 and multi-cluster AV1 outputs matched byte for byte. The mux median rose from 6.33 to 8.19 ms in one run with unchanged mux code. Repeat under controlled load before drawing throughput conclusions.
- The first suite run passed 44 of 45 browser programs. Under concurrent compilation the three-angle HD replay check measured audio ending at 3,900 ms and picture at 3,231 ms. The studio correctly restricted those clips to inspection. Retain that guard and check headroom before using multicamera replay. See [validation](VALIDATION.md) for reruns.

## Operator review

Subjective workflow score rose from 9.2/10 to 9.3/10 for faster visible previews, safer show changes and clearer failure containment. The benchmark was OBS for render-pressure feedback, vMix for multicamera recording and ProPresenter for show isolation. No head-to-head hardware benchmark was performed. The score excludes production reliability.

Physical Windows WebView2 operation, NVENC/QSV/AMF, sustained A/V timing, NDI/SDI, stage and audience routing, real platform ingest, and long-duration endurance still require bench tests. Use private destinations and check the recorded file after a controlled interruption. A trusted, timestamped publisher signature is still outstanding.
