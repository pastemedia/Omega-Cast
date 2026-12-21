#pragma once
#include <cstdint>
#include <cstring>
#include <emmintrin.h>

// SSE2 is part of the x64 baseline. Convert two rows of eight RGBA pixels
// to studio-range BT.601. Round chroma once, after summing all four pixels.
namespace replay_pixels {
struct Channels { __m128i r,g,b; };

template<int shift>
inline __m128i channel(__m128i lo,__m128i hi) {
    const auto mask=_mm_set1_epi32(255);
    return _mm_packs_epi32(_mm_and_si128(_mm_srli_epi32(lo,shift),mask),
                            _mm_and_si128(_mm_srli_epi32(hi,shift),mask));
}
inline Channels luma(const uint8_t* src,uint8_t* out) {
    auto a=_mm_loadu_si128(reinterpret_cast<const __m128i*>(src));
    auto b=_mm_loadu_si128(reinterpret_cast<const __m128i*>(src+16));
    Channels c{channel<0>(a,b),channel<8>(a,b),channel<16>(a,b)};
    // Max 60324, so unsigned 16-bit intermediates and logical shift suffice.
    auto y=_mm_add_epi16(_mm_set1_epi16(16*256+128),_mm_mullo_epi16(c.r,_mm_set1_epi16(66)));
    y=_mm_add_epi16(y,_mm_mullo_epi16(c.g,_mm_set1_epi16(129)));
    y=_mm_add_epi16(y,_mm_mullo_epi16(c.b,_mm_set1_epi16(25)));
    y=_mm_srli_epi16(y,8);
    _mm_storel_epi64(reinterpret_cast<__m128i*>(out),_mm_packus_epi16(y,y));
    return c;
}
inline void chroma(uint8_t* out,Channels c,int r,int g,int b) {
    auto value=_mm_add_epi32(_mm_set1_epi32(131584),_mm_madd_epi16(c.r,_mm_set1_epi16(r)));
    value=_mm_add_epi32(value,_mm_madd_epi16(c.g,_mm_set1_epi16(g)));
    value=_mm_add_epi32(value,_mm_madd_epi16(c.b,_mm_set1_epi16(b)));
    value=_mm_srli_epi32(value,10);
    auto words=_mm_packs_epi32(value,value);
    int bytes=_mm_cvtsi128_si32(_mm_packus_epi16(words,words));
    std::memcpy(out,&bytes,4);
}
inline void block(const uint8_t* src,int pitch,uint8_t* y,int stride,uint8_t* u,uint8_t* v) {
    auto a=luma(src,y),b=luma(src+pitch,y+stride);
    Channels sums{_mm_add_epi16(a.r,b.r),_mm_add_epi16(a.g,b.g),_mm_add_epi16(a.b,b.b)};
    chroma(u,sums,-38,-74,112);
    chroma(v,sums,112,-94,-18);
}
}
