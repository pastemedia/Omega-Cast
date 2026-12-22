#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DEPS:?Set DEPS}"
: "${SEVENZIP:=7z}"
stage="${1:?Supply build staging directory}"
unpacked=$(mktemp -d)
installer=deliverables/Omega-Cast-Setup-RC52-x64.exe
"$SEVENZIP" x -y "-o$unpacked" "$installer" 'stage/*' >/dev/null
diff -qr "$stage/payload" "$unpacked/stage"
"$SEVENZIP" x -so "$installer" '$PLUGINSDIR/WebView2.exe' | cmp - "$DEPS/MicrosoftEdgeWebView2RuntimeInstallerX64.exe"
diff -qr studio "$unpacked/stage/studio"
sha256sum -c deliverables/SHA256SUMS-RC52.txt
echo "Installer payload verified."
