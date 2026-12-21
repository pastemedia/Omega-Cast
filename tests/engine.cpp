#include "../engine/protocol.h"
#include <cassert>
#include <climits>
using namespace Cast;
int main(){
    static_assert(sizeof(Header)==64 && capacity==67108928);
    assert(valid(3840,1080) && valid(64,64) && valid(4096,4096));
    assert(!valid(0,1080) && !valid(UINT_MAX,64) && !valid(64,4097));
    static_assert(layout(1920|(1u<<16),1080|(65535u<<16)).fits());
    static_assert(layout(3840|(3u<<16),2160).fits());
    static_assert(!layout(4096|(1u<<16),2048).fits());
    static_assert(!layout(1920|(4u<<16),1080).fits());
    static_assert(!layout(1920,1080|(1u<<16)).fits());
    static_assert(!layout(UINT_MAX,UINT_MAX).fits());
    for(unsigned i=0;i<=Hold;++i){
        assert(output(i,1199,false)==i);
        assert(output(i,1200,false)==Black);
        assert(output(i,0,true)==Black);
    }
    assert(output(255,0,false)==Black);
}
