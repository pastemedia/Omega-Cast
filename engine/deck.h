// Desktop Video COM ABI (DeckLink API 12.x). Only the x64 prefixes used here.
// Keep unused slots in declaration order. Query exact versioned IIDs.
namespace deckapi {
using U=unsigned;
constexpr U yuv=0x32767579;
struct Device : IUnknown {
    virtual HRESULT Model(BSTR*)=0;
    virtual HRESULT Name(BSTR*)=0;
};
struct Iterator : IUnknown { virtual HRESULT Next(Device**)=0; };
struct Config : IUnknown {
    virtual void reserved0()=0;
    virtual void reserved1()=0;
    virtual void reserved2()=0;
    virtual HRESULT GetInt(U,LONGLONG*)=0;
};
struct Frame : IUnknown {
    virtual LONG Width()=0;
    virtual LONG Height()=0;
    virtual LONG Stride()=0;
    virtual U Format()=0;
    virtual U Flags()=0;
    virtual HRESULT Data(void**)=0;
};
struct VideoPort : IUnknown {
    virtual HRESULT Supports(U,U,U,U,U,U*,BOOL*)=0;
    virtual void mode()=0;
    virtual void modes()=0;
    virtual void preview()=0;
};
struct Output : VideoPort {
    virtual HRESULT Enable(U,U)=0;
    virtual HRESULT Disable()=0;
    virtual void allocator()=0;
    virtual HRESULT Create(int,int,int,U,U,Frame**)=0;
    virtual void ancillary()=0;
    virtual HRESULT Display(Frame*)=0;
};
struct Callback : IUnknown {
    virtual HRESULT Changed(U,IUnknown*,U)=0;
    virtual HRESULT Arrived(Frame*,IUnknown*)=0;
};
struct Input : VideoPort {
    virtual HRESULT Enable(U,U,U)=0;
    virtual HRESULT Disable()=0;
    virtual void count()=0;
    virtual void allocator()=0;
    virtual void audioOn()=0;
    virtual void audioOff()=0;
    virtual void audioCount()=0;
    virtual HRESULT Start()=0;
    virtual HRESULT Stop()=0;
    virtual void pause()=0;
    virtual void flush()=0;
    virtual HRESULT SetCallback(Callback*)=0;
};
GUID guid(const wchar_t* text) {
    GUID id{};
    if(FAILED(CLSIDFromString(text,&id))) throw "Invalid device interface";
    return id;
}
struct Capture final : Callback {
    Port* port;
    LONG refs=1;
    explicit Capture(Port* p):port(p){}
    HRESULT QueryInterface(REFIID id,void** out) override {
        if(!out) return E_POINTER;
        *out=nullptr;
        if(id!=IID_IUnknown&&id!=guid(L"{C6FCE4C9-C4E4-4047-82FB-5D238232A902}")) return E_NOINTERFACE;
        *out=this;
        AddRef();
        return S_OK;
    }
    ULONG AddRef() override { return InterlockedIncrement(&refs); }
    ULONG Release() override {
        LONG n=InterlockedDecrement(&refs);
        if(!n) delete this;
        return n;
    }
    HRESULT Changed(U,IUnknown*,U) override { return S_OK; }
    HRESULT Arrived(Frame* frame,IUnknown*) override {
        if(!frame) return S_OK;
        if(frame->Flags()&0x80000000u) { port->state[4]=1; return S_OK; }
        if(!port->available()) return S_OK;
        void* data=nullptr;
        int stride=frame->Stride();
        if(frame->Width()!=W||frame->Height()!=H||frame->Format()!=yuv||stride<W*2||
            stride>65536||FAILED(frame->Data(&data))||!data) return S_OK;
        for(int i=0;i<H;i++) decode((Byte*)data+i*stride,port->pixels+i*W*4,W);
        port->publish();
        return S_OK;
    }
};
void verify(VideoPort* port,U mode) {
    BOOL supported=FALSE;
    U actual=0;
    if(FAILED(port->Supports(1,mode,yuv,0x6e6f6e65,0,&actual,&supported))||!supported)
        throw "Unsupported SDI format or connector";
}
}
void deck(Port* port,bool input,const std::string& target,int fps) {
    using namespace deckapi;
    ComPtr<Iterator> iterator;
    if(FAILED(CoCreateInstance(guid(L"{BA6C6F44-6DA5-4DCE-94AA-EE2D1372A676}"),nullptr,
        CLSCTX_INPROC_SERVER,guid(L"{50FB36CD-3063-4B73-BDBB-958087F2D8BA}"),(void**)iterator.GetAddressOf())))
        throw "Install Blackmagic Desktop Video";
    ComPtr<Device> dev;
    for(int index=1; ;index++) {
        if(iterator->Next(dev.ReleaseAndGetAddressOf())!=S_OK||!dev) {
            if(port) throw "DeckLink device changed. Scan again";
            return;
        }
        BSTR label=nullptr;
        if(FAILED(dev->Name(&label))) continue;
        auto name=std::to_string(index)+" · "+utf8(label);
        SysFreeString(label);
        if(!validName(name)) continue;
        if(!port) printf("SDI\t%s\n",name.c_str());
        else if(name==target) break;
    }
    U mode=0x48703030u+((fps/10)<<8)+fps%10;
    ComPtr<Config> config;
    LONGLONG connector=0;
    if(SUCCEEDED(dev->QueryInterface(guid(L"{912F634B-2D4E-40A4-8AAB-8D80B73F1289}"),(void**)config.GetAddressOf()))
        &&config->GetInt(input?0x7669636e:0x766f636e,&connector)==S_OK && !(connector&1))
        throw "Select SDI in Desktop Video Setup";
    if(input) {
        ComPtr<Input> in;
        if(FAILED(dev->QueryInterface(guid(L"{C21CDB6E-F414-46E4-A636-80A566E0ED37}"),(void**)in.GetAddressOf())))
            throw "DeckLink capture interface unavailable";
        verify(in.Get(),mode);
        ComPtr<Capture> callback;
        callback.Attach(new Capture(port));
        if(FAILED(in->Enable(mode,yuv,0))) throw "SDI input busy or unsupported";
        bool started=SUCCEEDED(in->SetCallback(callback.Get()))&&SUCCEEDED(in->Start());
        if(started) {
            ready();
            while(port->alive()) Sleep(50);
            in->Stop();
        }
        in->SetCallback(nullptr);
        in->Disable();
        if(!started) throw "Cannot start SDI capture";
    } else {
        ComPtr<Output> out;
        if(FAILED(dev->QueryInterface(guid(L"{BE2D9020-461E-442F-84B7-E949CB953B9D}"),(void**)out.GetAddressOf())))
            throw "DeckLink playback interface unavailable";
        verify(out.Get(),mode);
        std::vector<Byte> rgba(Bytes);
        ComPtr<Frame> frame;
        void* data=nullptr;
        if(FAILED(out->Create(W,H,W*2,yuv,0,frame.GetAddressOf()))||!frame||
            frame->Stride()!=W*2||FAILED(frame->Data(&data))||!data) throw "Cannot allocate SDI frame";
        if(FAILED(out->Enable(mode,0))) throw "SDI output busy or unsupported";
        ready();
        while(port->alive()) {
            port->take(rgba.data());
            encode(rgba.data(),(Byte*)data,W*H);
            if(FAILED(out->Display(frame.Get()))) {
                out->Disable();
                throw "DeckLink playback failed";
            }
            InterlockedIncrement(port->state+2);
        }
        out->Disable();
    }
}
