#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <d3d11.h>
#include <d3dcompiler.h>
#include <wrl/client.h>
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include "protocol.h"
#include "upload.h"
#include "texture_probe.h"
#include "safety.h"
using Microsoft::WRL::ComPtr;
using namespace Cast;

// The studio supplies RGBA frames. The renderer owns scanout, calibration,
// alignment patterns and the emergency latch independent of the UI event loop.
constexpr char shader[] = R"(
Texture2D image : register(t0);
Texture2D incoming : register(t1);
SamplerState linearClamp : register(s0);
cbuffer Settings : register(b0) { float mode; float gain; float curve; float blend; };
struct V { float4 p : SV_POSITION; float2 uv : TEXCOORD0; };
V vs(uint id : SV_VertexID) {
    V v;
    v.uv=float2((id<<1)&2,id&2);
    v.p=float4(v.uv*float2(2,-2)+float2(-1,1),0,1);
    return v;
}
float4 ps(V v) : SV_TARGET {
    if(mode==1) return float4(0,0,0,1);
    if(mode==2){
        uint i=min(7u,(uint)(v.uv.x*8));
        return float4((i&2)==0?1:0,i<4?1:0,(i&1)==0?1:0,1);
    }
    if(mode==3){
        float2 lines=abs(frac(v.uv*float2(16,9)+0.5)-0.5);
        float2 center=abs(v.uv-0.5);
        if(center.x<0.001 || center.y<0.002) return float4(0,1,0.5,1);
        return min(lines.x,lines.y)<0.012?float4(1,1,1,1):float4(0,0,0,1);
    }
    float3 color=image.Sample(linearClamp,v.uv).rgb;
    // Integer part selects the transition. Half the fractional range
    // represents progress, so the endpoint remains in the same mode.
    if(blend>=1.0){
        float t=frac(blend)*2.0;
        float4 layer=incoming.Sample(linearClamp,v.uv);
        float amount=blend<2.0 ? t : (blend<3.0 ?
            (v.uv.x<t ? 1.0 : 0.0) : (abs(v.uv.x-0.5)<t*0.5 ? 1.0 : 0.0));
        color=lerp(color,layer.rgb,amount*layer.a);
    }
    float3 adjusted=saturate(color*gain);
    if(curve==1.0) return float4(adjusted,1);
    return float4(pow(adjusted,1.0/curve),1);
}
)";
void check(HRESULT result) {
    if(FAILED(result)) throw result;
}
struct Pipeline {
    ComPtr<ID3D11Device> device;
    ComPtr<ID3D11DeviceContext> context;
    ComPtr<IDXGISwapChain> swap;
    ComPtr<ID3D11RenderTargetView> target;
    ComPtr<ID3D11VertexShader> vertex;
    ComPtr<ID3D11PixelShader> pixel;
    ComPtr<ID3D11SamplerState> sampler;
    ComPtr<ID3D11Buffer> params;
    struct Layer {
        ComPtr<ID3D11Texture2D> texture;
        ComPtr<ID3D11ShaderResourceView> view;
        UINT width=0,height=0;
    } base, incoming;
    UINT layerIds[2]{};
    float blend=0,oldBlend=0;
    bool software=false;
    UINT oldMode=~0u,oldGain=0,oldGamma=0;
    void init(HWND hwnd, UINT w, UINT h) {
        DXGI_SWAP_CHAIN_DESC desc{};
        desc.BufferDesc.Width=w; desc.BufferDesc.Height=h;
        desc.BufferDesc.Format=DXGI_FORMAT_R8G8B8A8_UNORM;
        desc.SampleDesc.Count=1; desc.BufferUsage=DXGI_USAGE_RENDER_TARGET_OUTPUT;
        desc.BufferCount=2; desc.OutputWindow=hwnd; desc.Windowed=TRUE;
        desc.SwapEffect=DXGI_SWAP_EFFECT_FLIP_DISCARD;
        auto create=[&](D3D_DRIVER_TYPE kind) {
            return D3D11CreateDeviceAndSwapChain(nullptr,kind,nullptr,0,nullptr,0,
                D3D11_SDK_VERSION,&desc,&swap,&device,nullptr,&context);
        };
        if(FAILED(create(D3D_DRIVER_TYPE_HARDWARE))){
            check(create(D3D_DRIVER_TYPE_WARP));
            software=true;
        }
        // Keep stale pictures from queuing ahead of a safety blackout.
        ComPtr<IDXGIDevice1> latency;
        if(SUCCEEDED(device.As(&latency))) latency->SetMaximumFrameLatency(1);
        ComPtr<IDXGIFactory> factory;
        check(swap->GetParent(IID_PPV_ARGS(&factory)));
        check(factory->MakeWindowAssociation(hwnd,DXGI_MWA_NO_ALT_ENTER));
        ComPtr<ID3D11Texture2D> back;
        check(swap->GetBuffer(0,IID_PPV_ARGS(&back)));
        check(device->CreateRenderTargetView(back.Get(),nullptr,&target));
        auto compile=[](const char* entry,const char* profile){
            ComPtr<ID3DBlob> binary,errors;
            check(D3DCompile(shader,sizeof(shader)-1,nullptr,nullptr,nullptr,entry,profile,
                             D3DCOMPILE_ENABLE_STRICTNESS,0,&binary,&errors));
            return binary;
        };
        auto vs=compile("vs","vs_4_0"), ps=compile("ps","ps_4_0");
        check(device->CreateVertexShader(vs->GetBufferPointer(),vs->GetBufferSize(),nullptr,&vertex));
        check(device->CreatePixelShader(ps->GetBufferPointer(),ps->GetBufferSize(),nullptr,&pixel));
        D3D11_SAMPLER_DESC sd{};
        sd.Filter=D3D11_FILTER_MIN_MAG_MIP_LINEAR;
        sd.AddressU=sd.AddressV=sd.AddressW=D3D11_TEXTURE_ADDRESS_CLAMP;
        sd.ComparisonFunc=D3D11_COMPARISON_NEVER; sd.MaxLOD=D3D11_FLOAT32_MAX;
        check(device->CreateSamplerState(&sd,&sampler));
        D3D11_BUFFER_DESC bd{};
        bd.BindFlags=D3D11_BIND_CONSTANT_BUFFER; bd.ByteWidth=16;
        check(device->CreateBuffer(&bd,nullptr,&params));
        D3D11_VIEWPORT vp{0,0,float(w),float(h),0,1};
        context->RSSetViewports(1,&vp);
        context->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
        context->VSSetShader(vertex.Get(),nullptr,0);
        context->PSSetShader(pixel.Get(),nullptr,0);
        context->PSSetSamplers(0,1,sampler.GetAddressOf());
        context->PSSetConstantBuffers(0,1,params.GetAddressOf());
    }
    void releaseDevice(){
        // DXGI permits only one flip swap chain per window. Release all views
        // and flush deferred destruction before attempting to reuse the HWND.
        auto oldContext=context;
        if(oldContext)oldContext->ClearState();
        *this=Pipeline{};
        if(oldContext)oldContext->Flush();
    }
    void uploadLayer(Layer& layer,UINT w,UINT h,const void* data){
        auto& [texture,view,width,height]=layer;
        if(!valid(w,h))throw E_INVALIDARG;
        if(w!=width||h!=height){
            D3D11_TEXTURE2D_DESC desc{};
            desc.Width=w;desc.Height=h;desc.MipLevels=desc.ArraySize=desc.SampleDesc.Count=1;
            desc.Format=DXGI_FORMAT_R8G8B8A8_UNORM;
            desc.BindFlags=D3D11_BIND_SHADER_RESOURCE;
            // Reuse the allocation across frames. Let the driver rename busy
            // dynamic textures, avoiding UpdateSubresource's staging copy.
            desc.Usage=D3D11_USAGE_DYNAMIC;
            desc.CPUAccessFlags=D3D11_CPU_ACCESS_WRITE;
            check(device->CreateTexture2D(&desc,nullptr,&texture));
            check(device->CreateShaderResourceView(texture.Get(),nullptr,&view));
            width=w;height=h;
        }
        D3D11_MAPPED_SUBRESOURCE mapped{};
        check(context->Map(texture.Get(),0,D3D11_MAP_WRITE_DISCARD,0,&mapped));
        Cast::uploadPixels(mapped.pData,mapped.RowPitch,data,w*4,h,!software);
        context->Unmap(texture.Get(),0);
    }
    void upload(UINT packedWidth,UINT packedHeight,const void* data){
        const auto f=layout(packedWidth,packedHeight);
        if(!f.fits())throw HRESULT(E_INVALIDARG);
        if(!f.effect){
            blend=0;
            layerIds[0]=layerIds[1]=0;
            incoming=Layer{};
            uploadLayer(base,f.width,f.height,data);
            return;
        }
        const auto* words=static_cast<const UINT*>(data);
        // A camera transition can change one layer independently. The
        // producer retains both images until the renderer releases pending.
        if(!words[0] || !words[1])throw HRESULT(E_INVALIDARG);
        for(UINT i=0;i<2;i++){
            Layer& layer=i?incoming:base;
            const UINT id=words[i];
            if(id!=layerIds[i] || layer.width!=f.width || layer.height!=f.height){
                uploadLayer(layer,f.width,f.height,words+2+i*f.width*f.height);
                layerIds[i]=id;
            }
        }
        blend=float(f.effect)+float(f.progress)/131070.f;
    }
    bool draw(Mode mode,UINT gain,UINT gamma){
        if(mode==Black){
            // Discard queued flip frames on entry. Return to paced presents
            // while black so an idle wall cannot spin at full CPU.
            constexpr float black[]={0.f,0.f,0.f,1.f};
            context->ClearRenderTargetView(target.Get(),black);
            const HRESULT status=swap->Present(oldMode==Black ? 1 : 0,0);
            oldMode=Black;
            check(status);
            return status==S_OK;
        }
        const bool leavingBlack=oldMode==Black;
        composite(mode,gain,gamma);
        const HRESULT status=swap->Present(leavingBlack ? 0 : 1,0);
        check(status);
        return status==S_OK;
    }
    void composite(Mode mode,UINT gain,UINT gamma){
        if(mode!=oldMode || gain!=oldGain || gamma!=oldGamma || blend!=oldBlend){
            float values[]={float(mode),std::min(gain,150u)/100.f,std::clamp(gamma,50u,250u)/100.f,blend};
            oldBlend=blend;
            context->UpdateSubresource(params.Get(),0,nullptr,values,0,0);
            oldMode=mode; oldGain=gain; oldGamma=gamma;
        }
        ID3D11ShaderResourceView* layers[]={base.view.Get(),incoming.view.Get()};
        context->PSSetShaderResources(0,2,layers);
        context->OMSetRenderTargets(1,target.GetAddressOf(),nullptr);
        context->Draw(3,0);
    }
};
struct Display { const wchar_t* name; RECT bounds{}; };
BOOL CALLBACK findDisplay(HMONITOR handle,HDC,LPRECT,LPARAM arg){
    auto& d=*reinterpret_cast<Display*>(arg);
    MONITORINFOEXW info{}; info.cbSize=sizeof(info);
    if(GetMonitorInfoW(handle,&info)&&!wcscmp(info.szDevice,d.name)){
        d.bounds=info.rcMonitor;return FALSE;
    }
    return TRUE;
}
LRESULT CALLBACK windowProc(HWND window,UINT msg,WPARAM w,LPARAM l){
    if(msg==WM_DISPLAYCHANGE || msg==WM_CLOSE){PostQuitMessage(0);return 0;}
    if(msg==WM_SETCURSOR){SetCursor(nullptr);return TRUE;}
    return DefWindowProcW(window,msg,w,l);
}
int wmain(int argc,wchar_t** argv){
    if(argc==2 && !wcscmp(argv[1],L"--check-sharing"))return textureProbe();
    if(argc==2 && !wcscmp(argv[1],L"--check-shaders")){
        for(auto name:{"vs","ps"}){
            ComPtr<ID3DBlob> code,errors;
            auto result=D3DCompile(shader,sizeof(shader)-1,nullptr,nullptr,nullptr,name,
                name[0]=='v'?"vs_4_0":"ps_4_0",D3DCOMPILE_ENABLE_STRICTNESS,0,&code,&errors);
            if(errors)std::fwrite(errors->GetBufferPointer(),1,errors->GetBufferSize(),stderr);
            if(FAILED(result))return 9;
        }
        return 0;
    }
    const bool stage=argc==5 && !wcscmp(argv[4],L"--stage");
    const bool second=argc==5 && !wcscmp(argv[4],L"--second");
    if(argc!=4 && !stage && !second)return 2;
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    HANDLE parent=OpenProcess(PROCESS_DUP_HANDLE|SYNCHRONIZE,FALSE,wcstoul(argv[1],nullptr,10));
    HANDLE file=nullptr;
    if(!parent||!DuplicateHandle(parent,reinterpret_cast<HANDLE>(_wcstoui64(argv[2],nullptr,10)),
        GetCurrentProcess(),&file,0,FALSE,DUPLICATE_SAME_ACCESS))return 3;
    auto* header=static_cast<Header*>(MapViewOfFile(file,FILE_MAP_WRITE,0,0,capacity));
    if(!header)return 4;
    Display display{argv[3]};
    EnumDisplayMonitors(nullptr,nullptr,findDisplay,reinterpret_cast<LPARAM>(&display));
    RECT r=display.bounds;int width=r.right-r.left,height=r.bottom-r.top;
    if(width<=0||height<=0)return 5;
    WNDCLASSW cls{}; cls.hInstance=GetModuleHandleW(nullptr);
    cls.lpfnWndProc=windowProc;cls.lpszClassName=L"OmegaCastOutput";
    cls.hbrBackground=static_cast<HBRUSH>(GetStockObject(BLACK_BRUSH));
    if(!RegisterClassW(&cls))return 6;
    HWND window=CreateWindowExW(WS_EX_TOOLWINDOW|WS_EX_NOACTIVATE|WS_EX_TOPMOST,
        cls.lpszClassName,stage?L"Omega Cast Stage":second?L"Omega Cast LED B":L"Omega Cast LED A",WS_POPUP,r.left,r.top,width,height,
        nullptr,nullptr,cls.hInstance,nullptr);
    if(!window)return 7;
    try {
        Pipeline engine;
        engine.init(window,width,height);
        engine.draw(Black,100,100);
        ShowWindow(window,SW_SHOWNOACTIVATE);
        OutputSafety safety(header,r,stage?VK_F10:second?VK_F9:VK_F11);
        const auto status=safety.startStatus();
        if(status<0)return 10;
        const bool hotkey=status==2;
        auto epoch=safety.epoch();
        std::printf("READY %s %d\n",engine.software?"WARP":"GPU",hotkey);std::fflush(stdout);
        auto beat=header->heartbeat;
        auto last=GetTickCount64();
        // QPC is shared across processes. GetTickCount alone may quantize
        // two different present completions to the same 16 ms clock tick.
        LARGE_INTEGER frequency{};
        QueryPerformanceFrequency(&frequency);
        DWORD previous=0;
        UINT submitted=0;
        bool fresh=false;
        ULONGLONG drawn=0;
        Mode displayed=Black;
        UINT gain=0, gamma=0;
        bool rebuilding=false;
        ULONGLONG retryAt=0;
        unsigned failures=0;
        auto* alarm=reinterpret_cast<volatile LONG*>(&header->emergency);
        while(!header->stop && WaitForSingleObject(parent,0)==WAIT_TIMEOUT){
            MSG msg;
            while(PeekMessageW(&msg,nullptr,0,0,PM_REMOVE)){
                if(msg.message==WM_QUIT)return 0;
                TranslateMessage(&msg);DispatchMessageW(&msg);
            }
            if(rebuilding){
                // Keep the safety window and message pump alive even when
                // hardware and WARP both fail. Never reopen the feed here.
                if(GetTickCount64()<retryAt){Sleep(10);continue;}
                try{
                    engine.init(window,width,height);
                    if(!engine.draw(Black,100,100))throw E_FAIL;
                    safety.presented(safety.epoch(),Black);
                    displayed=Black;
                    drawn=GetTickCount64();
                    previous=0;
                    beat=header->heartbeat;
                    last=drawn;
                    rebuilding=false;
                    InterlockedExchange(reinterpret_cast<volatile LONG*>(&header->pending),0);
                    InterlockedCompareExchange(alarm,engine.software?7:6,5);
                }catch(HRESULT){
                    engine.releaseDevice();
                    retryAt=GetTickCount64()+std::min(5000u,250u<<std::min(++failures,5u));
                }
                continue;
            }
            try {
                const auto current=safety.epoch();
                if(current!=epoch){epoch=current;fresh=false;submitted=0;}
                if(beat!=header->heartbeat){beat=header->heartbeat;last=GetTickCount64();}
                const auto age=GetTickCount64()-last;
                // A late heartbeat must never restore a stale picture automatically.
                if(expired(age))
                    InterlockedCompareExchange(reinterpret_cast<volatile LONG*>(&header->emergency),2,0);
                auto mode=output(header->mode,age,header->emergency!=0);
                if(mode==Black || header->emergency || expired(age))fresh=false;
                bool changed=false;
                if(InterlockedCompareExchange(reinterpret_cast<volatile LONG*>(&header->pending),1,1)==1){
                    // Acquire the publication flag before sampling mode. A release
                    // can occur between the earlier control poll and publication.
                    mode=output(header->mode,age,header->emergency!=0);
                    if(mode==Picture && !safety.queuedBeforeLatch(header->frameId)){
                        submitted=header->frameId;
#ifdef OMEGA_TEST_DEVICE_LOSS
                        static bool injected=false;
                        if(!injected && header->completedId){
                            injected=true;
                            throw HRESULT(DXGI_ERROR_DEVICE_RESET);
                        }
#endif
                        engine.upload(header->width,header->height,header+1);
                        ++header->presented;
                        fresh=changed=true;
                    }
                    InterlockedExchange(reinterpret_cast<volatile LONG*>(&header->pending),0);
                }
                // Recheck after a potentially blocking driver upload.
                if(header->emergency || expired(GetTickCount64()-last)){
                    fresh=false;
                    mode=Black;
                }
                if(!fresh && (mode==Picture || mode==Hold))mode=Black;
                if(mode!=Picture)submitted=0;
                const UINT nextGain=header->gain, nextGamma=header->gamma;
                // Preserve the displayed swap chain image. Poll controls even when
                // no frame or calibration change requires a new draw.
                if(!changed && mode==displayed && gain==nextGain && gamma==nextGamma &&
                   GetTickCount64()-drawn<100){
                    Sleep(3);
                    continue;
                }
                if(engine.draw(mode,nextGain,nextGamma)){
                    safety.presented(epoch,mode);
                    displayed=mode;
                    gain=nextGain;
                    gamma=nextGamma;
                    drawn=GetTickCount64();
                    LARGE_INTEGER stamp{};
                    QueryPerformanceCounter(&stamp);
                    const auto ticks=stamp.QuadPart, hz=frequency.QuadPart;
                    const DWORD now=static_cast<DWORD>((ticks/hz)*1000+(ticks%hz)*1000/hz);
                    auto* sequence=reinterpret_cast<volatile LONG*>(&header->timingSequence);
                    InterlockedIncrement(sequence);
                    header->intervalMs=previous ? now-previous : 0;
                    previous=now;
                    ++header->presents;
                    if(submitted){
                        header->completedMs=now;
                        header->completedId=submitted;
                        submitted=0;
                    }
                    InterlockedIncrement(sequence);
                }else Sleep(16);
                if(IsIconic(window))Sleep(16);
            }catch(HRESULT hr){
                if(hr!=DXGI_ERROR_DEVICE_REMOVED && hr!=DXGI_ERROR_DEVICE_RESET &&
                   hr!=DXGI_ERROR_DEVICE_HUNG && hr!=DXGI_ERROR_DRIVER_INTERNAL_ERROR)throw;
                InterlockedExchange(alarm,5);
                fresh=false;
                submitted=0;
                rebuilding=true;
                failures=0;
                retryAt=GetTickCount64()+250;
                engine.releaseDevice();
            }
        }
    }catch(const std::system_error&){return 10;}catch(HRESULT hr){std::fprintf(stderr,"Direct3D error %08lx\n",static_cast<unsigned long>(hr));return 8;}
    UnmapViewOfFile(header);CloseHandle(file);CloseHandle(parent);
    DestroyWindow(window);
    return 0;
}
