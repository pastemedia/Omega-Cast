// One instance per angle. Called serially on a worker thread, never on the UI thread.
#include <cstdint>
#include <cstring>
#include <new>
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
            for(int x=0;x<width;x+=2) {
                int r=0,g=0,b=0;
                for(int j=0;j<2;j++) for(int i=0;i<2;i++) {
                    const auto p=rgba+((y+j)*width+x+i)*4;
                    Y[j*image.stride[0]+x+i]=16+((66*p[0]+129*p[1]+25*p[2]+128)>>8);
                    r+=p[0];g+=p[1];b+=p[2];
                }
                U[x/2]=(131584-38*r-74*g+112*b)>>10;
                V[x/2]=(131584+112*r-94*g-18*b)>>10;
            }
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
