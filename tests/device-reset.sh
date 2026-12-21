#!/usr/bin/env bash
# Run only on an isolated virtual display with Wine and a MinGW C++ compiler.
set -eu
work=$(mktemp -d)
flags=(-std=c++17 -O2 -static -s -municode -DOMEGA_TEST_DEVICE_LOSS)
"${CXX:-x86_64-w64-mingw32-g++-posix}" "${flags[@]}" engine/renderer.cpp -ld3d11 -ldxgi -ld3dcompiler -lgdi32 -o "$work/reset.exe"
"${CXX:-x86_64-w64-mingw32-g++-posix}" "${flags[@]}" tests/renderer_windows.cpp -lgdi32 -o "$work/test.exe"
wine64 "$work/test.exe" "Z:${work//\//\\}\\reset.exe"
