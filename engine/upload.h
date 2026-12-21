#pragma once
#include <cstdint>
#include <cstddef>
#include <cstring>
#include <emmintrin.h>

namespace Cast {
// D3D11 WRITE_DISCARD mappings may be write-combined. Never read them.
// Stream complete aligned cache lines and leave all driver padding alone.
inline void uploadPixels(void* destination, std::size_t pitch, const void* source,
                         std::size_t bytes, unsigned rows, bool hardware) {
    auto dst=static_cast<std::uint8_t*>(destination);
    auto src=static_cast<const std::uint8_t*>(source);
    const bool stream=hardware && bytes>=1024 &&
        ((reinterpret_cast<std::uintptr_t>(dst)|pitch|bytes)&63)==0;
    if (!stream && pitch==bytes) {
        std::memcpy(dst,src,bytes*rows);
        return;
    }
    for(unsigned y=0;y<rows;y++,dst+=pitch,src+=bytes) {
        if(!stream) {std::memcpy(dst,src,bytes);continue;}
        for(std::size_t i=0;i<bytes;i+=64) {
            auto from=reinterpret_cast<const __m128i*>(src+i);
            auto to=reinterpret_cast<__m128i*>(dst+i);
            _mm_stream_si128(to,_mm_loadu_si128(from));
            _mm_stream_si128(to+1,_mm_loadu_si128(from+1));
            _mm_stream_si128(to+2,_mm_loadu_si128(from+2));
            _mm_stream_si128(to+3,_mm_loadu_si128(from+3));
        }
    }
    if(stream) _mm_sfence();
}
}
