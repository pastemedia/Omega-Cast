#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <objbase.h>
#include <oleauto.h>
#include <wrl/client.h>
#include <cstdio>
#include <string>
#include <vector>
#include <cstring>
#include "wire.h"
using namespace wire;
#include "embedded.h"
using Microsoft::WRL::ComPtr;

// One worker per route. A single pending frame bounds memory and latency.
// Words: pending, stop, transferred, dropped/repeated, no signal, blackout.
struct Port {
    HANDLE parent;
    volatile LONG* state;
    Byte* pixels;
    ULONGLONG last=0;
    AudioQueue audio{state,reinterpret_cast<float*>(pixels+Bytes)};
    bool alive() {
        InterlockedIncrement(state+14);
        return !state[1] && WaitForSingleObject(parent,0)==WAIT_TIMEOUT; }
    bool available() {
        if(!state[0]) return true;
        InterlockedIncrement(state+3);
        return false;
    }
    void publish() {
        state[4]=0;
        InterlockedIncrement(state+2);
        InterlockedExchange(state,1);
    }
    bool take(Byte* dst) {
        auto now=GetTickCount64();
        bool fresh=state[0]!=0;
        if(fresh) {
            memcpy(dst,pixels,Bytes);
            InterlockedExchange(state,0);
            last=now;
        } else InterlockedIncrement(state+3);
        state[4]=!last || now-last>1000;
        if(state[4]||state[5]) {
            auto p=reinterpret_cast<uint32_t*>(dst);
            std::fill(p,p+W*H,0xff000000u);
        }
        return fresh;
    }
};
std::string utf8(const wchar_t* p) {
    if(!p) return {};
    int n=WideCharToMultiByte(CP_UTF8,0,p,-1,nullptr,0,nullptr,nullptr);
    std::string s(n,'\0');
    if(n) WideCharToMultiByte(CP_UTF8,0,p,-1,s.data(),n,nullptr,nullptr);
    if(n) s.pop_back();
    return s;
}
bool validName(const std::string& s) {
    return !s.empty() && s.size()<=512 && s.find_first_of("\r\n\t")==std::string::npos;
}
void ready() { puts("READY"); fflush(stdout); }
#include "ndi.h"
#include "deck.h"

int wmain(int argc,wchar_t** argv) {
    SetErrorMode(SEM_FAILCRITICALERRORS|SEM_NOGPFAULTERRORBOX);
    CoInitializeEx(nullptr,COINIT_MULTITHREADED);
    try {
        if(argc==2 && !wcscmp(argv[1],L"scan")) {
            try { deck(nullptr,false,"",0); } catch(const char* e) { printf("SDI!\t%s\n",e); }
            try { ndi(nullptr,false,"",0); } catch(const char* e) { printf("NDI!\t%s\n",e); }
            return 0;
        }
        if(argc!=6) return 2;
        HANDLE parent=OpenProcess(PROCESS_DUP_HANDLE|SYNCHRONIZE,FALSE,wcstoul(argv[1],nullptr,10)),map{};
        if(!parent||!DuplicateHandle(parent,(HANDLE)_wcstoui64(argv[2],nullptr,10),
            GetCurrentProcess(),&map,0,FALSE,DUPLICATE_SAME_ACCESS)) return 3;
        auto mem=(Byte*)MapViewOfFile(map,FILE_MAP_ALL_ACCESS,0,0,64+Bytes+AudioBytes);
        if(!mem) return 4;
        Port port{parent,(LONG*)mem,mem+64};
        auto route=utf8(argv[3]), name=utf8(argv[4]);
        int rate=_wtoi(argv[5]);
        if(rate!=25&&rate!=29&&rate!=30&&rate!=50&&rate!=59&&rate!=60) return 5;
        if(route=="ndiIn"||route=="ndiOut") ndi(&port,route=="ndiIn",name,rate);
        else if(route=="sdiIn"||route=="sdiOut") deck(&port,route=="sdiIn",name,rate);
        else return 6;
        return 0;
    } catch(const char* e) { puts(e); return 1; }
}
