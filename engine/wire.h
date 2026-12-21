#pragma once
#include <algorithm>
#include <cstdint>

namespace wire {
using Byte = uint8_t;
constexpr int W=1920, H=1080, Bytes=W*H*4;
inline Byte clip(int n) { return Byte(std::clamp(n,0,255)); }

// Rec.709 studio-range 4:2:2, U Y0 V Y1. Chroma uses both pixels.
inline void encode(const Byte* p,Byte* q,int width) {
    for(int i=0;i<width;i+=2,p+=8,q+=4) {
        int r=p[0]+p[4],g=p[1]+p[5],b=p[2]+p[6];
        q[0]=clip(128+((-26*r-87*g+113*b+256)>>9));
        q[2]=clip(128+((112*r-102*g-10*b+256)>>9));
        for(int j=0;j<2;j++) {
            auto a=p+4*j;
            q[1+j*2]=16+((47*a[0]+157*a[1]+16*a[2]+128)>>8);
        }
    }
}
inline void decode(const Byte* q,Byte* p,int width) {
    for(int i=0;i<width;i+=2,q+=4) {
        int u=q[0]-128,v=q[2]-128;
        for(int j=0;j<2;j++,p+=4) {
            int y=298*(q[1+j*2]-16)+128;
            p[0]=clip((y+459*v)>>8);
            p[1]=clip((y-55*u-136*v)>>8);
            p[2]=clip((y+541*u)>>8);
            p[3]=255;
        }
    }
}
inline bool scale(const Byte* src,int w,int h,int stride,Byte* dst) {
    if(!src||w<1||h<1||w>8192||h>8192||stride<w*4||stride>65536) return false;
    for(int y=0;y<H;y++) {
        auto row=src+(y*h/H)*stride;
        for(int x=0;x<W;x++,dst+=4) {
            auto p=row+(x*w/W)*4;
            dst[0]=p[2]; dst[1]=p[1]; dst[2]=p[0]; dst[3]=255;
        }
    }
    return true;
}
}
