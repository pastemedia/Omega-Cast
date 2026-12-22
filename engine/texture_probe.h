#pragma once
#include <d3d11.h>
#include <wrl/client.h>

// Test a real same-adapter transfer with separate producer and consumer
// devices. Only the final verification pixel is read by the CPU.
namespace Cast {
inline int textureProbe() {
    using Microsoft::WRL::ComPtr;
    ComPtr<ID3D11Device> source,sink;
    ComPtr<ID3D11DeviceContext> write,read;
    if(FAILED(D3D11CreateDevice(nullptr,D3D_DRIVER_TYPE_HARDWARE,nullptr,0,nullptr,0,
            D3D11_SDK_VERSION,&source,nullptr,&write))) return 10;
    ComPtr<IDXGIDevice> dx;
    ComPtr<IDXGIAdapter> adapter;
    DXGI_ADAPTER_DESC info{};
    if(FAILED(source.As(&dx)) || FAILED(dx->GetAdapter(&adapter)) ||
       FAILED(adapter->GetDesc(&info)) || info.VendorId==0x1414 ||
       FAILED(D3D11CreateDevice(adapter.Get(),D3D_DRIVER_TYPE_UNKNOWN,nullptr,0,nullptr,0,
            D3D11_SDK_VERSION,&sink,nullptr,&read))) return 11;
    D3D11_TEXTURE2D_DESC desc{};
    desc.Width=1920; desc.Height=1080;
    desc.ArraySize=desc.MipLevels=desc.SampleDesc.Count=1;
    desc.Format=DXGI_FORMAT_R8G8B8A8_UNORM;
    desc.BindFlags=D3D11_BIND_RENDER_TARGET|D3D11_BIND_SHADER_RESOURCE;
    desc.MiscFlags=D3D11_RESOURCE_MISC_SHARED_KEYEDMUTEX;
    ComPtr<ID3D11Texture2D> from,to,pixel;
    ComPtr<ID3D11RenderTargetView> target;
    ComPtr<IDXGIResource> resource;
    ComPtr<IDXGIKeyedMutex> producer,consumer;
    HANDLE handle=nullptr; // DXGI legacy handle lives with the resource.
    if(FAILED(source->CreateTexture2D(&desc,nullptr,&from)) ||
       FAILED(source->CreateRenderTargetView(from.Get(),nullptr,&target)) ||
       FAILED(from.As(&resource)) || FAILED(from.As(&producer)) ||
       FAILED(resource->GetSharedHandle(&handle)) || !handle ||
       FAILED(sink->OpenSharedResource(handle,IID_PPV_ARGS(&to))) ||
       FAILED(to.As(&consumer))) return 12;
    desc.Width=desc.Height=1;
    desc.BindFlags=desc.MiscFlags=0;
    desc.Usage=D3D11_USAGE_STAGING;
    desc.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
    if(FAILED(sink->CreateTexture2D(&desc,nullptr,&pixel)))return 13;
    const D3D11_BOX center{960,540,0,961,541,1};
    for(unsigned i=0;i<6;++i){
        const float color[]={float(i%2),0,float(1-i%2),1};
        if(producer->AcquireSync(0,500)!=S_OK)return 14;
        write->ClearRenderTargetView(target.Get(),color);
        write->Flush();
        if(producer->ReleaseSync(1)!=S_OK || consumer->AcquireSync(1,500)!=S_OK)return 14;
        read->CopySubresourceRegion(pixel.Get(),0,0,0,0,to.Get(),0,&center);
        read->Flush();
        if(consumer->ReleaseSync(0)!=S_OK)return 14;
        D3D11_MAPPED_SUBRESOURCE mapped{};
        if(FAILED(read->Map(pixel.Get(),0,D3D11_MAP_READ,0,&mapped)))return 15;
        const auto* rgba=static_cast<const BYTE*>(mapped.pData);
        const bool valid=rgba[0]==255*(i%2) && !rgba[1] && rgba[2]==255*(1-i%2) && rgba[3]==255;
        read->Unmap(pixel.Get(),0);
        if(!valid)return 16;
    }
    return 0;
}
}
