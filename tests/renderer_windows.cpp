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
 auto sample=[&](){
   const auto begin=GetTickCount64();
   HDC dc=GetDC(nullptr);auto color=GetPixel(dc,64,70);ReleaseDC(nullptr,dc);
   printf("Pixel %06lx mode %u latch %d sample %llu ms presents %u\n",color,
          unsigned(h->mode),int(h->emergency),GetTickCount64()-begin,unsigned(h->presents));
   std::fflush(stdout);
   return color;
 };
 for(int n=0;n<400 && !h->completedId;++n)paint(Picture,50);
 if(!h->completedId)return 23;
#ifdef OMEGA_TEST_DEVICE_LOSS
 for(int i=0;i<60 && !h->emergency;++i)paint(Picture,50);
 if(h->emergency!=5)return 24;
 const auto prior=h->completedId;
 for(int i=0;i<300 && h->emergency==5;++i)paint(Picture,50);
 if(h->emergency!=6 && h->emergency!=7)return 25;
 paint(Picture,300);
 if(sample()!=0 || h->completedId!=prior)return 26;
 h->emergency=0;
 for(int i=0;i<6;++i){++h->heartbeat;Sleep(50);}
 if(sample()!=0)return 27;
 for(int i=0;i<50 && h->completedId==prior;++i)paint(Picture,100);
 paint(Picture,500);
 if(sample()!=RGB(255,0,0) || h->completedId==prior)return 28;
 puts("Device reset rebuilt black and resumed with a new picture");
#endif
 paint(Picture,1000);
 if(std::getenv("OMEGA_SOAK")){
   for(int i=0;i<12;++i){
     auto before=h->completedId;
     paint(Picture,5000);
     if(!h->presents||h->completedId==before||!h->completedMs)return 10;
   }
 }
 printf("Startup mode %u latch %d uploads %d presents %u\n",unsigned(h->mode),int(h->emergency),int(h->presented),unsigned(h->presents));
 auto red=sample();paint(Hold,500);auto held=sample();
 paint(Bars,500);auto bars=sample();paint(Black,500);auto black=sample();
 // Returning to Picture after manual black must await a fresh upload.
 h->mode=Picture;
 for(int i=0;i<10;++i){++h->heartbeat;Sleep(50);}
 if(sample()!=0)return 21;
 paint(Picture,500);if(sample()!=red)return 22;
 h->emergency=1;paint(Picture,500);auto latch=sample();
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
 // Stop only the Direct3D thread while the producer remains healthy.
 // The independent watchdog must black out a frozen red picture.
 if(SuspendThread(pi.hThread)==DWORD(-1))return 17;
 if(!h->pending){++h->frameId;h->pending=1;}
 const auto queued=h->frameId;
 const auto hung=GetTickCount64();
 while(!h->emergency && GetTickCount64()-hung<1600){++h->heartbeat;Sleep(10);}
 const auto stallLatch=GetTickCount64()-hung;
 auto covered=sample();
 while(covered!=0 && GetTickCount64()-hung<1800){++h->heartbeat;Sleep(20);covered=sample();}
 const auto stallBlack=GetTickCount64()-hung;
 const auto reason=h->emergency;
 if(ResumeThread(pi.hThread)==DWORD(-1))return 18;
 printf("Render stall latch %llu ms, black %llu ms, reason %d\n",stallLatch,stallBlack,int(reason));
 if(reason!=4||covered!=0||stallLatch>1500||stallBlack>1800)return 19;
 for(int i=0;i<6;++i){++h->heartbeat;Sleep(50);}
 if(sample()!=0 || h->completedId==queued)return 20;
 h->emergency=0;
 paint(Picture,600);
 if(sample()!=red)return 21;
 // Resize to a non-aligned pitch, checking a pixel beyond row zero.
 h->width=641;
 std::fill_n(reinterpret_cast<unsigned*>(h+1),641*360,0xff00ff00u);
 paint(Picture,500);
 if(sample()!=RGB(0,255,0))return 22;
 h->stop=1;
 if(WaitForSingleObject(pi.hProcess,3000)!=WAIT_OBJECT_0)return 6;
 printf("Uploads %d presents %u last picture %u interval %u ms\n",int(h->presented),unsigned(h->presents),unsigned(h->completedId),unsigned(h->intervalMs));
 if(!h->completedId||!h->completedMs||!h->presents||(h->timingSequence&1))return 11;
 return red==RGB(255,0,0)&&held==red&&bars==RGB(255,255,255)&&black==0&&latch==0&&recovered&&stale==0&&blackoutMs<=1800&&h->presented>0?0:7;
}
