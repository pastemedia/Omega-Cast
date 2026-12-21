#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DEPS:?Set DEPS}"
: "${SEVENZIP:=7z}"
stage="${1:?Supply build staging directory}"
unpacked=$(mktemp -d)
"$SEVENZIP" x -y "-o$unpacked" deliverables/Omega-Cast-Setup-RC38-x64.exe >/dev/null
diff -qr "$stage/payload" "$unpacked/stage"
cmp "$unpacked/\$PLUGINSDIR/WebView2.exe" "$DEPS/MicrosoftEdgeWebView2RuntimeInstallerX64.exe"
diff -qr studio "$unpacked/stage/studio"
sha256sum -c deliverables/SHA256SUMS-RC38.txt
echo "Installer payload verified."
