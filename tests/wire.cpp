#include "../engine/wire.h"
#include <cassert>
#include <vector>
#include <cstdlib>
using namespace wire;
int main() {
    Byte pixels[8]={0,0,0,255,255,255,255,255}, packed[4], result[8];
    encode(pixels,packed,2);
    assert(packed[0]==128 && packed[1]==16 && packed[2]==128 && packed[3]==235);
    decode(packed,result,2);
    assert(std::equal(result,result+8,pixels));
    for(int c=0;c<3;c++) {
        std::fill(pixels,pixels+8,0);
        pixels[c]=pixels[c+4]=pixels[3]=pixels[7]=255;
        encode(pixels,packed,2);
        decode(packed,result,2);
        for(int i=0;i<8;i++) assert(std::abs(pixels[i]-result[i])<=3);
    }
    std::vector<Byte> dst(Bytes);
    Byte src[12]={3,2,1,0,0,0,0,0,6,5,4,0};
    assert(!scale(src,2,2,4,dst.data()));
    assert(scale(src,1,2,8,dst.data()));
    assert(dst[0]==1 && dst[1]==2 && dst[2]==3 && dst[Bytes-4]==4 && dst.back()==255);
}
