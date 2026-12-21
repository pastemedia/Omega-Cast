#include "../engine/replay_pixels.h"
#include <cassert>
#include <random>
#include <array>
#include <algorithm>
#include <cstdio>
int main(){
    std::mt19937 rng(45);
    for(int n=0;n<65536;n++){
        std::array<uint8_t,80> data{};
        for(auto& p:data) p=n<2?n*255:rng()&255;
        const auto src=data.data()+1;
        uint8_t y[22]{},u[4]{},v[4]{};
        replay_pixels::block(src,37,y,11,u,v);
        for(int x=0;x<8;x+=2){
            int r=0,g=0,b=0;
            for(int row=0;row<2;row++) for(int dx=0;dx<2;dx++){
                auto p=src+37*row+4*(x+dx);
                assert(y[row*11+x+dx]==16+((66*p[0]+129*p[1]+25*p[2]+128)>>8));
                r+=p[0];g+=p[1];b+=p[2];
            }
            assert(u[x/2]==(131584-38*r-74*g+112*b)>>10);
            assert(v[x/2]==(131584+112*r-94*g-18*b)>>10);
        }
    }
    puts("1048576 RGBA pixels matched scalar BT.601 including unaligned rows");
}
