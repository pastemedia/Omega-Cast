#pragma once
#include <cmath>
#include <deque>

// Header 6/7: single-writer stereo frame cursors. 8/9: starvation/trim
// events, 10: mute, 11: signed sync ms, 12: format fault, 13: delivered
// frames, 14: worker heartbeat, 15: master mute.
constexpr int Ring=32768, AudioBytes=Ring*2*sizeof(float);
struct SampleClock {
    int num,den,phase=0;
    explicit SampleClock(int fps):num(fps==29?30000:fps==59?60000:fps),
        den(fps==29||fps==59?1001:1) {}
    int next() {
        phase+=48000*den;
        int frames=phase/num;
        phase%=num;
        return frames;
    }
};
inline float bounded(float v) {
    return std::isfinite(v)?std::clamp(v,-1.f,1.f):0.f;
}
inline int16_t pcm(float v) {
    return int16_t(std::clamp(std::lround(bounded(v)*32768),-32768L,32767L));
}
struct AudioQueue {
    volatile LONG* h;
    float* samples;
    bool primed=false;
    double phase=0, error=0;

    template<class Read> void push(int n,Read read) {
        if(n<=0 || n>=Ring || h[10]) return;
        int w=h[6]&(Ring-1), r=h[7]&(Ring-1);
        if(n>=Ring-((w-r)&(Ring-1))) { InterlockedIncrement(h+9); return; }
        for(int i=0;i<n;i++,w=(w+1)&(Ring-1))
            for(int c=0;c<2;c++) samples[w*2+c]=bounded(read(i,c));
        InterlockedExchange(h+6,w);
        InterlockedExchangeAdd(h+13,n);
    }
    // Keep a short reserve and trim stale audio after a stall. A fractional
    // frame clock supplies the exact number of samples for each picture.
    void pull(int n,float* out) {
        int w=h[6]&(Ring-1), r=h[7]&(Ring-1);
        int size=(w-r)&(Ring-1);
        std::fill(out,out+n*2,0.f);
        if(h[4]||h[5]||h[10]||h[15]) {
            InterlockedExchange(h+7,w);
            phase=error=0;
            primed=false;
            return;
        }
        int delay=std::clamp(int(h[11]),0,300)*48;
        if(size<n+delay+(primed?0:960)) {
            if(primed) InterlockedIncrement(h+8);
            phase=error=0;
            primed=false;
            return;
        }
        if(size>n+delay+3840) {
            size=n+delay+960;
            phase=error=0;
            r=(w-size)&(Ring-1);
            InterlockedIncrement(h+9);
        }
        // The device and Web Audio clocks are independent. Smooth the queue
        // error so 512-sample packet boundaries do not modulate the rate.
        // Limit tracking to 0.1%. Large discontinuities use the guards above.
        if(primed) error+=0.02*(size-n-delay-1200-error);
        primed=true;
        const double step=1.0+std::clamp(error/480000.0,-0.001,0.001);
        for(int i=0;i<n;i++,phase+=step) {
            int pos=int(phase);
            int a=(r+std::min(pos,size-1))&(Ring-1);
            int b=(r+std::min(pos+1,size-1))&(Ring-1);
            float blend=float(phase-pos);
            for(int c=0;c<2;c++) {
                float x=bounded(samples[a*2+c]), y=bounded(samples[b*2+c]);
                out[2*i+c]=x+(y-x)*blend;
            }
        }
        int consumed=std::min(int(phase),size);
        phase-=consumed;
        r=(r+consumed)&(Ring-1);
        InterlockedExchange(h+7,r);
        InterlockedExchangeAdd(h+13,n);
    }
};

// A negative output trim delays video. Clear the history on every blackout.
struct VideoDelay {
    std::deque<std::vector<Byte>> queue;
    std::vector<Byte> spare,latest;
    void apply(std::vector<Byte>& picture,volatile LONG* h,const SampleClock& clock,bool fresh) {
        int ms=-std::clamp(int(h[11]),-100,0);
        int frames=(ms*clock.num+500*clock.den)/(1000*clock.den);
        if(!frames||h[4]||h[5]) { queue.clear(); latest.clear(); return; }
        if(fresh||latest.empty()) latest.assign(picture.begin(),picture.end());
        while(int(queue.size())>frames) queue.pop_front();
        spare.assign(latest.begin(),latest.end());
        queue.emplace_back(std::move(spare));
        if(int(queue.size())<=frames) {
            std::fill(picture.begin(),picture.end(),0);
            return;
        }
        picture.swap(queue.front());
        spare.swap(queue.front());
        queue.pop_front();
    }
};
