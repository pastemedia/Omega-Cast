// One instance per angle. Called serially on a worker thread, never on the UI thread.
#include <cstdint>
#include <cstring>
#include <new>
#include "replay_pixels.h"
#include <vpx/vp8cx.h>
#include <vpx/vpx_encoder.h>

namespace {
constexpr int width=1920, height=1080, capacity=width*height*4;
struct Encoder {
    vpx_codec_ctx_t codec{};
    vpx_image_t image{};
    int64_t index=0;
    bool ready=false;
    ~Encoder() {
        if (ready) vpx_codec_destroy(&codec);
        if (image.img_data) vpx_img_free(&image);
    }
    bool open() {
        vpx_codec_enc_cfg_t c{};
        auto iface=vpx_codec_vp8_cx();
        if (vpx_codec_enc_config_default(iface,&c,0)) return false;
        c.g_w=width; c.g_h=height;
        c.g_threads=3; c.g_timebase={1,30}; c.g_lag_in_frames=0;
        c.rc_target_bitrate=6500; c.rc_end_usage=VPX_CBR;
        c.rc_dropframe_thresh=0; c.kf_max_dist=60;
        if (!vpx_img_alloc(&image,VPX_IMG_FMT_I420,width,height,32)) return false;
        if (vpx_codec_enc_init(&codec,iface,&c,0)) return false;
        ready=true;
        return vpx_codec_control(&codec,VP8E_SET_CPUUSED,12)==VPX_CODEC_OK;
    }
    // BT.601 studio range. One chroma sample per 2x2 block.
    void convert(const uint8_t* rgba) {
        for(int y=0;y<height;y+=2) {
            auto Y=image.planes[0]+y*image.stride[0];
            auto U=image.planes[1]+y/2*image.stride[1];
            auto V=image.planes[2]+y/2*image.stride[2];
            static_assert(width%8==0 && height%2==0);
            for(int x=0;x<width;x+=8)
                replay_pixels::block(rgba+4*(y*width+x),width*4,Y+x,image.stride[0],U+x/2,V+x/2);
        }
    }
};
}
extern "C" __declspec(dllexport) Encoder* ReplayCreate() {
    auto e=new(std::nothrow) Encoder;
    if (e && e->open()) return e;
    delete e;
    return nullptr;
}
extern "C" __declspec(dllexport) void ReplayClose(Encoder* e) {delete e;}
// Input and output share a slot. A positive result is a keyframe, negative is delta.
extern "C" __declspec(dllexport) int ReplayPicture(Encoder* e,uint8_t* bytes,int length,int key) {
    if (!e || !bytes || length!=capacity) return 0;
    e->convert(bytes);
    if (vpx_codec_encode(&e->codec,&e->image,e->index++,1,key?VPX_EFLAG_FORCE_KF:0,VPX_DL_REALTIME)) return 0;
    vpx_codec_iter_t it=nullptr;
    while(auto pkt=vpx_codec_get_cx_data(&e->codec,&it)) {
        if(pkt->kind!=VPX_CODEC_CX_FRAME_PKT) continue;
        const auto& f=pkt->data.frame;
        if(!f.sz || f.sz>capacity || (f.flags&VPX_FRAME_IS_INVISIBLE)) return 0;
        std::memcpy(bytes,f.buf,f.sz);
        return (f.flags&VPX_FRAME_IS_KEY)?int(f.sz):-int(f.sz);
    }
    return 0;
}
