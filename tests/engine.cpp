#include "../engine/protocol.h"
#include <cassert>
#include <climits>
using namespace Cast;
int main(){
    static_assert(sizeof(Header)==64 && capacity==67108928);
    assert(valid(3840,1080) && valid(64,64) && valid(4096,4096));
    assert(!valid(0,1080) && !valid(UINT_MAX,64) && !valid(64,4097));
    for(unsigned i=0;i<=Hold;++i){
        assert(output(i,3000,false)==i);
        assert(output(i,3001,false)==Black);
        assert(output(i,0,true)==Black);
    }
    assert(output(255,0,false)==Black);
}
