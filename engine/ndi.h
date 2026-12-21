// NDI runtime C ABI, x64. The optional vendor runtime is loaded only in this worker.
namespace ndiapi {
struct Source { const char *name,*url; };
struct Find { bool local; const char *groups,*ips; };
struct Send { const char *name,*groups; bool videoClock,audioClock; };
struct Receive { Source source; int color,bandwidth; bool fields; const char* name; };
struct Video {
    int width,height,format,num,den;
    float aspect;
    int scan;
    int64_t timecode;
    Byte* data;
    int stride;
    const char* metadata;
    int64_t timestamp;
};
static_assert(sizeof(Video)==72 && sizeof(Receive)==40);
HMODULE runtime() {
    wchar_t dir[1024];
    for(auto key:{L"NDI_RUNTIME_DIR_V6",L"NDI_RUNTIME_DIR_V5",L"ProgramFiles"}) {
        DWORD len=GetEnvironmentVariableW(key,dir,1024);
        if(!len||len>=1024||dir[1]!=L':'||dir[2]!=L'\\') continue;
        std::wstring path(dir);
        if(!wcscmp(key,L"ProgramFiles")) path+=L"\\NDI\\NDI 6 Runtime\\v6";
        path+=L"\\Processing.NDI.Lib.x64.dll";
        if(auto mod=LoadLibraryExW(path.c_str(),nullptr,
            LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR|LOAD_LIBRARY_SEARCH_SYSTEM32)) return mod;
    }
    throw "Install NDI Runtime 6 x64 and restart Omega Cast";
}
template<class Fn> Fn symbol(HMODULE m,const char* key) {
    auto p=GetProcAddress(m,key);
    if(!p) throw "Incompatible NDI runtime";
    Fn fn;
    memcpy(&fn,&p,sizeof(fn));
    return fn;
}
}
void ndi(Port* port,bool input,const std::string& name,int fps) {
    using namespace ndiapi;
    auto mod=runtime();
#define NDI(fn,type) auto fn=symbol<type>(mod,"NDIlib_" #fn)
    NDI(initialize,bool(*)());
    NDI(destroy,void(*)());
    if(!initialize()) throw "NDI initialization failed";
    if(!port) {
        NDI(find_create_v2,void*(*)(const Find*));
        NDI(find_get_current_sources,const Source*(*)(void*,uint32_t*));
        NDI(find_destroy,void(*)(void*));
        Find options{true,nullptr,nullptr};
        auto f=find_create_v2(&options);
        if(!f) throw "NDI discovery unavailable";
        Sleep(2000);
        uint32_t count=0;
        auto list=find_get_current_sources(f,&count);
        for(uint32_t i=0;list&&i<count&&i<256;i++)
            if(list[i].name&&validName(list[i].name)) printf("NDI\t%s\n",list[i].name);
        find_destroy(f);
    } else if(input) {
        NDI(recv_create_v3,void*(*)(const Receive*));
        NDI(recv_capture_v2,int(*)(void*,Video*,void*,void*,uint32_t));
        NDI(recv_free_video_v2,void(*)(void*,Video*));
        NDI(recv_destroy,void(*)(void*));
        Receive settings{{name.c_str(),nullptr},0,100,false,"Omega Cast Input"};
        auto receiver=recv_create_v3(&settings);
        if(!receiver) throw "Cannot open NDI source";
        ready();
        while(port->alive()) {
            Video frame{};
            int kind=recv_capture_v2(receiver,&frame,nullptr,nullptr,150);
            if(kind==4) throw "NDI receiver error";
            if(kind!=1) continue;
            if(port->available() && (frame.format==0x41524742||frame.format==0x58524742)
                && scale(frame.data,frame.width,frame.height,frame.stride,port->pixels)) port->publish();
            recv_free_video_v2(receiver,&frame);
        }
        recv_destroy(receiver);
    } else {
        NDI(send_create,void*(*)(const Send*));
        NDI(send_send_video_v2,void(*)(void*,const Video*));
        NDI(send_destroy,void(*)(void*));
        Send settings{"Omega Cast Program",nullptr,true,false};
        auto sender=send_create(&settings);
        if(!sender) throw "Cannot create NDI sender";
        std::vector<Byte> pixels(Bytes);
        Video frame{W,H,0x58424752,fps==29?30000:fps==59?60000:fps,
            fps==29||fps==59?1001:1,16.f/9,1,INT64_MAX,pixels.data(),W*4,nullptr,0};
        ready();
        while(port->alive()) {
            port->take(pixels.data());
            send_send_video_v2(sender,&frame);
            InterlockedIncrement(port->state+2);
        }
        send_destroy(sender);
    }
    destroy();
#undef NDI
}
