#include "../engine/upload.h"
#include <algorithm>
#include <cassert>
#include <cstdio>
#include <vector>
int main(){
    constexpr int height=37;
    for(int width:{64,320,721,1280,1920,3840,4096})
    for(int pad:{0,4,64,256})
    for(int misalign:{0,1})
    for(bool hardware:{false,true}){
        int bytes=width*4,pitch=bytes+pad;
        std::vector<unsigned char> src(bytes*height+1),dst(pitch*height+256,0xa5);
        for(unsigned i=0;i<src.size();i++) src[i]=(i*17+i/7)&255;
        auto expected=dst;
        int offset=64-(reinterpret_cast<std::uintptr_t>(dst.data())&63)+misalign;
        for(int y=0;y<height;y++) std::memcpy(expected.data()+offset+pitch*y,src.data()+1+bytes*y,bytes);
        Cast::uploadPixels(dst.data()+offset,pitch,src.data()+1,bytes,height,hardware);
        assert(dst==expected);
    }
    puts("112 aligned, unaligned, padded and software upload cases passed");
}
