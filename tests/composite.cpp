// Standalone Windows integration test. Read the real shader output before Present.
#define wmain rendererEntry
#include "../engine/renderer.cpp"
#undef wmain
#include <vector>
int wmain(){
    HWND window=CreateWindowW(L"STATIC",L"Mix test",WS_POPUP,0,0,64,64,nullptr,nullptr,nullptr,nullptr);
    if(!window)return 1;
    try{
        Pipeline p;
        p.init(window,64,64);
        ComPtr<ID3D11Texture2D> back,readback;
        check(p.swap->GetBuffer(0,IID_PPV_ARGS(&back)));
        D3D11_TEXTURE2D_DESC d{};
        back->GetDesc(&d);
        d.Usage=D3D11_USAGE_STAGING;
        d.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
        d.BindFlags=d.MiscFlags=0;
        check(p.device->CreateTexture2D(&d,nullptr,&readback));
        std::vector<UINT> src(8194,0xff0000ff);
        src[0]=src[1]=1;
        std::fill(src.begin()+4098,src.end(),0xffff0000);
        auto sample=[&](UINT effect,UINT progress,int x,int red,int blue,int green=0){
            p.upload(64|(effect<<16),64|(progress<<16),src.data());
            p.composite(Picture,100,100);
            p.context->CopyResource(readback.Get(),back.Get());
            D3D11_MAPPED_SUBRESOURCE mapped{};
            check(p.context->Map(readback.Get(),0,D3D11_MAP_READ,0,&mapped));
            auto pixel=static_cast<BYTE*>(mapped.pData)+32*mapped.RowPitch+4*x;
            std::printf("effect %u at %u x %d RGB %d %d %d\n",effect,progress,x,pixel[0],pixel[1],pixel[2]);
            bool ok=abs(pixel[0]-red)<=1 && pixel[1]==green && abs(pixel[2]-blue)<=1;
            p.context->Unmap(readback.Get(),0);
            if(!ok)throw HRESULT(E_FAIL);
        };
        sample(1,0,32,255,0);
        src[4098+32*64+32]=0xff00ff00; // a repeat must reuse the original textures
        sample(1,32768,32,127,128);
        sample(1,65535,32,0,255);
        sample(2,32768,8,0,255);
        sample(2,32768,56,255,0);
        sample(3,32768,32,0,255);
        sample(3,32768,8,255,0);
        src[1]=2;
        src[2+32*64+32]=0xff00ff00; // unchanged base ID must keep the red texture
        std::fill(src.begin()+4098,src.end(),0x80ff0000);
        sample(1,65535,32,127,128);
        src[0]=3;
        sample(2,0,32,0,0,255); // green base after updating its ID
        sample(0,0,32,255,0);
    }catch(HRESULT hr){std::printf("D3D failure %08lx\n",hr);return 2;}
    DestroyWindow(window);
    return 0;
}
