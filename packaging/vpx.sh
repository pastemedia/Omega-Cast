#!/usr/bin/env bash
# Run in the build staging area. Produce a static encoder-only library.
set -eu
echo "1020f184046187baa2985dbde38e0691f49c44088bca7a1842b0236c6081dc0a  $DEPS/libvpx.tar.gz" | sha256sum -c -
mkdir vpx-src
cd vpx-src
tar xzf "$DEPS/libvpx.tar.gz" --strip-components=1
export CROSS=x86_64-w64-mingw32-
export CC=${CC_WIN:-${CROSS}gcc} LD=${CC_WIN:-${CROSS}gcc}
./configure --target=x86_64-win64-gcc --as=nasm --disable-vp9 --disable-vp8-decoder \
  --disable-examples --disable-tools --disable-docs --disable-unit-tests --disable-webm-io --disable-libyuv
make -j3 libvpx.a
