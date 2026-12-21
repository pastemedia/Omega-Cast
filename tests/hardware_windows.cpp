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

struct TestPacket final : deckapi::Packet {
    int16_t samples[4]={16384,-8192,32767,-32768};
    HRESULT QueryInterface(REFIID,void**) override { return E_NOINTERFACE; }
    ULONG AddRef() override { return 1; }
    ULONG Release() override { return 1; }
    LONG Count() override { return 2; }
    HRESULT Data(void** data) override { *data=samples; return S_OK; }
};

int main() {
    LONG state[16]{};
    std::vector<Byte> pixels(Bytes+AudioBytes), out(Bytes);
    Port port{nullptr,state,pixels.data()};
    TestFrame frame;
    deckapi::Capture input(&port);
    TestPacket packet;
    input.Arrived(nullptr,&packet);
    assert(state[6]==2 && port.audio.samples[0]==.5f &&
        port.audio.samples[1]==-.25f && port.audio.samples[3]==-1.f);
    state[10]=1;
    input.Arrived(nullptr,&packet);
    assert(state[6]==2);
    state[10]=0;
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
    // Fractional rates must never accumulate a rounded sample per picture.
    for(int fps : {25,29,30,50,59,60}) {
        SampleClock clock(fps);
        int64_t total=0;
        for(int i=0;i<clock.num;i++) total+=clock.next();
        assert(total==48000LL*clock.den && clock.phase==0);
    }
    assert(pcm(1)==32767 && pcm(-1)==-32768 && pcm(NAN)==0);
    state[4]=0;
    state[6]=state[7]=Ring-200;
    float data[3840];
    auto tone=[](int,int c){return c?-.5f:.25f;};
    port.audio.push(3000,tone);
    port.audio.pull(1600,data);
    assert(data[0]==.25f && data[1]==-.5f && state[7]==1400);
    port.audio.pull(1600,data);
    assert(state[8]==1 && data[0]==0);
    state[11]=100;
    port.audio.push(3200,tone);
    port.audio.pull(1600,data);
    assert(data[0]==0);
    port.audio.push(3000,tone);
    port.audio.pull(1600,data);
    assert(data[0]==.25f);
    state[5]=1;
    port.audio.pull(1600,data);
    assert(state[6]==state[7] && data[0]==0);
    state[5]=0;
    // Simulate both signs of a 625 ppm source clock error for two minutes.
    for(int delta : {-1,1}) {
        state[11]=0;
        state[6]=state[7]=state[8]=state[9]=0;
        port.audio=AudioQueue{state,reinterpret_cast<float*>(pixels.data()+Bytes)};
        port.audio.push(1200,tone);
        for(int k=0;k<3600;k++) {
            port.audio.push(1600+delta,tone);
            port.audio.pull(1600,data);
            assert(data[0]==.25f && data[1]==-.5f);
        }
        assert(!state[8]&&!state[9]);
        int reserve=(state[6]-state[7])&(Ring-1);
        assert(reserve>750 && reserve<1650);
    }
    state[11]=-100;
    SampleClock clock(30);
    VideoDelay delay;
    std::vector<Byte> image(8,42);
    delay.apply(image,state,clock,true);
    assert(image[0]==0);
    for(int i=0;i<6;i++) delay.apply(image,state,clock,false);
    assert(image[0]==42);
    state[5]=1;
    delay.apply(image,state,clock,false);
    assert(delay.queue.empty());
    puts("Embedded clock, ring wrap, trim, repeated frames and silence passed");
    puts("Worker callback, stride, pending frame, blackout and timeout passed");
}
