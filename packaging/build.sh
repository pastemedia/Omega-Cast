#!/usr/bin/env bash
# Linux cross-build. Supply the verified offline dependencies.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DEPS:?Set DEPS to the directory containing ffmpeg.zip and MicrosoftEdgeWebView2RuntimeInstallerX64.exe}"
: "${CXX:=x86_64-w64-mingw32-g++}"
DEPS=$(realpath "$DEPS")
(cd "$DEPS" && sha256sum -c - <<'HASHES'
b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd  ffmpeg.zip
6cc7c2c8b4b220aac1d593aa80b1bec425933cfc5c57f2a0156409fc13580e01  MicrosoftEdgeWebView2RuntimeInstallerX64.exe
HASHES
)
export DEPS
export SIGN_MODE=${SIGN_MODE:-test}
case "$SIGN_MODE" in
  test)
    export SIGN_DIR=$(mktemp -d)
    trap 'unlink "$SIGN_DIR/key.pem" 2>/dev/null || true' EXIT
    openssl req -new -x509 -newkey rsa:3072 -nodes -sha256 -days 90 \
      -subj '/CN=Omega Cast 1.0.0 TEST ONLY - Unverified Publisher' \
      -addext basicConstraints=critical,CA:FALSE -addext keyUsage=critical,digitalSignature \
      -addext extendedKeyUsage=codeSigning -keyout "$SIGN_DIR/key.pem" -out "$SIGN_DIR/test.pem"
    ;;
  publisher) ;;
  *) echo "Unknown signing mode" >&2; exit 2 ;;
esac
work=$(mktemp -d)
echo "Build staging directory: $work"
payload=$work/payload
mkdir -p deliverables "$payload"
g++ -std=c++17 tests/engine.cpp -o "$work/protocol"
"$work/protocol"
g++ -std=c++17 tests/wire.cpp -o "$work/wire"
"$work/wire"
g++ -std=c++17 -O3 tests/replay-pixels.cpp -o "$work/pixels"
"$work/pixels"
g++ -std=c++17 -O3 tests/upload.cpp -o "$work/upload"
"$work/upload"
"$CXX" -std=c++17 -O2 -Wall -Wextra -static -s -municode engine/hardware.cpp -lole32 -loleaut32 -luuid -o "$payload/OmegaHardware.exe"
"$CXX" -std=c++17 -O2 -Wall -Wextra -static -s -municode engine/renderer.cpp -ld3d11 -ldxgi -ld3dcompiler -lgdi32 -o "$payload/OmegaRenderer.exe"
vpx_build="$PWD/packaging/vpx.sh"
(cd "$work" && bash "$vpx_build")
"$CXX" -std=c++17 -O3 -Wall -Wextra -static -shared -s -I"$work/vpx-src" engine/replay.cpp "$work/vpx-src/libvpx.a" -o "$payload/OmegaReplay.dll"
dotnet publish OmegaCast.csproj -c Release --self-contained true -r win-x64 -o "$work/host" "$@"
mv "$work/host/OmegaCast.exe" "$payload/"
cp README.md "$payload/"
cp -r licenses "$work/host/studio" "$payload/"
unzip -p "$DEPS/ffmpeg.zip" '*/bin/ffmpeg.exe' > "$payload/ffmpeg.exe"
bash packaging/sign.sh "$payload/OmegaCast.exe"
bash packaging/sign.sh "$payload/OmegaRenderer.exe"
bash packaging/sign.sh "$payload/OmegaHardware.exe"
bash packaging/sign.sh "$payload/OmegaReplay.dll"
cp "$work/vpx-src/LICENSE" "$payload/licenses/libvpx-LICENSE.txt"
cp "$work/vpx-src/PATENTS" "$payload/licenses/libvpx-PATENTS.txt"
python3 packaging/manifest.py "$payload" > "$work/remove.nsh"
makensis -V2 "-DSIGNER=$PWD/packaging/sign.sh" "-DOUTFILE=$PWD/deliverables/Omega-Cast-Setup-1.0.0-x64.exe" "-DMANIFEST=$work/remove.nsh" "-DPAYLOAD=$payload" "-DRUNTIME=$DEPS/MicrosoftEdgeWebView2RuntimeInstallerX64.exe" packaging/installer.nsi
bash packaging/sign.sh deliverables/Omega-Cast-Setup-1.0.0-x64.exe
if [[ "$SIGN_MODE" == test ]]; then
  cp "$SIGN_DIR/test.pem" deliverables/1.0.0-test.pem
fi
sha256sum deliverables/Omega-Cast-Setup-1.0.0-x64.exe > deliverables/SHA256SUMS-1.0.0.txt
