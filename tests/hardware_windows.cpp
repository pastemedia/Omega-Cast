// Exercise the same worker mailbox, watchdog and DeckLink callback as the
// shipping worker without loading a driver or sending to a network.
#define wmain hardware_worker_entry
#include "../engine/hardware.cpp"
#undef wmain
#include <cassert>

struct TestFrame final : deckapi::Frame {
    std::vector<Byte> pixels = std::vector<Byte>((W*2+64)*H,128);
    unsigned flags=0;
    HRESULT QueryInterface(REFIID,void**) override { return E_NOINTERFACE; }
    ULONG AddRef() override { return 1; }
    ULONG Release() override { return 1; }
    LONG Width() override { return W; }
    LONG Height() override { return H; }
    LONG Stride() override { return W*2+64; }
    unsigned Format() override { return deckapi::yuv; }
    unsigned Flags() override { return flags; }
    HRESULT Data(void** data) override { *data=pixels.data(); return S_OK; }
};

int main() {
    LONG state[16]{};
    std::vector<Byte> pixels(Bytes), out(Bytes);
    Port port{nullptr,state,pixels.data()};
    TestFrame frame;
    deckapi::Capture input(&port);
    frame.pixels[frame.Stride()+1]=235;
    input.Arrived(&frame,nullptr);
    assert(state[0]==1 && state[2]==1 && pixels[W*4]==255);
    frame.pixels[frame.Stride()+1]=16;
    input.Arrived(&frame,nullptr);
    assert(state[3]==1 && pixels[W*4]==255);
    port.take(out.data());
    assert(!state[0] && out[W*4]==255);
    state[5]=1;
    port.take(out.data());
    assert(out[W*4]==0 && out[3]==255);
    state[5]=0;
    input.Arrived(&frame,nullptr);
    port.take(out.data());
    assert(out[0]>0 && out[W*4]==0);
    port.last=GetTickCount64()-1500;
    port.take(out.data());
    assert(state[4] && out[0]==0);
    frame.flags=0x80000000;
    input.Arrived(&frame,nullptr);
    assert(!state[0] && state[4]);
    puts("Worker callback, stride, pending frame, blackout and timeout passed");
}
