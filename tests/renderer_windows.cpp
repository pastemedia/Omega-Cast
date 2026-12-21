// Automated display test. Run only on an isolated test desktop.
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <algorithm>
#include "../engine/protocol.h"
using namespace Cast;
int wmain(int argc,wchar_t**argv){
 if(argc!=2)return 1;
 auto file=CreateFileMappingW(INVALID_HANDLE_VALUE,nullptr,PAGE_READWRITE,0,capacity,nullptr);
 auto h=static_cast<Header*>(MapViewOfFile(file,FILE_MAP_WRITE,0,0,capacity));
 if(!h)return 2;
 h->mode=Black;h->gain=h->gamma=100;h->width=640;h->height=360;
 std::fill_n(reinterpret_cast<unsigned*>(h+1),640*360,0xff0000ffu);
 h->pending=1;
 MONITORINFOEXW m{};m.cbSize=sizeof(m);
 if(!GetMonitorInfoW(MonitorFromPoint(POINT{},MONITOR_DEFAULTTOPRIMARY),&m))return 3;
 auto command=std::wstring(L"\"")+argv[1]+L"\" "+std::to_wstring(GetCurrentProcessId())+L" "+
   std::to_wstring(reinterpret_cast<UINT_PTR>(file))+L" "+m.szDevice;
 STARTUPINFOW si{}; si.cb=sizeof(si); PROCESS_INFORMATION pi{};
 if(!CreateProcessW(argv[1],command.data(),nullptr,nullptr,FALSE,0,nullptr,nullptr,&si,&pi))return 4;
 auto paint=[&](Mode mode,int ms){
   h->mode=mode;
   for(int t=0;t<ms;t+=50){
    if(mode==Picture&&!h->pending){++h->frameId;h->pending=1;}
    h->heartbeat++;
    if(WaitForSingleObject(pi.hProcess,50)==WAIT_OBJECT_0){
     DWORD code;GetExitCodeProcess(pi.hProcess,&code);printf("Early exit %lu\n",code);exit(5);
    }
   }
 };
 auto sample=[](){
   HDC dc=GetDC(nullptr);auto color=GetPixel(dc,64,70);ReleaseDC(nullptr,dc);
   printf("Pixel %06lx\n",color);return color;
 };
 paint(Picture,4000);
 if(std::getenv("OMEGA_SOAK")){
   for(int i=0;i<12;++i){
     auto before=h->completedId;
     paint(Picture,5000);
     if(!h->presents||h->completedId==before||!h->completedMs)return 10;
   }
 }
 auto red=sample();paint(Hold,500);auto held=sample();
 paint(Bars,500);auto bars=sample();paint(Black,500);auto black=sample();
 paint(Picture,500);h->emergency=1;paint(Picture,500);auto latch=sample();
 h->emergency=0;paint(Picture,500);
 // Healthy static frames should not require full-rate GPU presents.
 auto startCount=h->presents;
 for(int i=0;i<20;++i){++h->heartbeat; Sleep(50);}
 auto idle=h->presents-startCount;
 printf("Static presents %u\n",unsigned(idle));
 if(!idle||idle>18||sample()!=red)return 12;
 // Time the actual visible change, including any driver delay.
 const auto stopped=GetTickCount64();
 Sleep(600);
 auto stale=sample();
 const bool recovered=stale==red;
 while(!h->emergency && GetTickCount64()-stopped<2500)Sleep(5);
 const auto latched=GetTickCount64()-stopped;
 printf("Watchdog latch observed at %llu ms\n",latched);
 while(stale!=0 && GetTickCount64()-stopped<6000){
   Sleep(40);
   HDC dc=GetDC(nullptr);stale=GetPixel(dc,64,70);ReleaseDC(nullptr,dc);
 }
 const auto blackoutMs=GetTickCount64()-stopped;
 printf("Stale-feed blackout observed at %llu ms after final heartbeat loop, pixel %06lx\n",blackoutMs,stale);
 if(h->emergency!=2 || latched>1500)return 13;
 paint(Picture,400);
 if(sample()!=0 || h->emergency!=2)return 14;
 h->emergency=0;
 for(int i=0;i<6;++i){++h->heartbeat;Sleep(50);}
 if(sample()!=0)return 15;
 paint(Picture,500);
 if(sample()!=red)return 16;
 h->stop=1;
 if(WaitForSingleObject(pi.hProcess,3000)!=WAIT_OBJECT_0)return 6;
 printf("Uploads %d presents %u last picture %u interval %u ms\n",int(h->presented),unsigned(h->presents),unsigned(h->completedId),unsigned(h->intervalMs));
 if(!h->completedId||!h->completedMs||!h->presents||(h->timingSequence&1))return 11;
 return red==RGB(255,0,0)&&held==red&&bars==RGB(255,255,255)&&black==0&&latch==0&&recovered&&stale==0&&blackoutMs<=1800&&h->presented>0?0:7;
}
