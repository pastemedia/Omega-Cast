#pragma once
#include <system_error>
#include <atomic>
#include <thread>

// A separate message queue and an unowned, non-activating GDI window.
// Never call the Direct3D context here. Present or texture uploads can block.
class OutputSafety {
    Cast::Header* h;
    RECT bounds;
    UINT key;
    std::atomic<bool> done{false};
    std::atomic<int> ready{0};
    std::atomic<ULONGLONG> lastPresent{GetTickCount64()};
    std::atomic<unsigned> generation{1}, visible{1};
    std::atomic<UINT> rejectedFrame{0};
    std::thread worker;

    void latch(LONG reason) {
        InterlockedCompareExchange(reinterpret_cast<volatile LONG*>(&h->emergency),reason,0);
    }
    void run() {
        SetThreadPriority(GetCurrentThread(),THREAD_PRIORITY_ABOVE_NORMAL);
        const int w=bounds.right-bounds.left, height=bounds.bottom-bounds.top;
        HWND cover=CreateWindowExW(WS_EX_TOOLWINDOW|WS_EX_NOACTIVATE|WS_EX_TOPMOST,
            L"OmegaCastOutput",L"Omega Cast Blackout",WS_POPUP,bounds.left,bounds.top,w,height,
            nullptr,nullptr,GetModuleHandleW(nullptr),nullptr);
        if(!cover){ready=-1;return;}
        const bool registered=RegisterHotKey(cover,1,MOD_CONTROL|MOD_SHIFT|MOD_NOREPEAT,key);
        auto beat=h->heartbeat;
        auto last=GetTickCount64();
        lastPresent=last;
        bool shown=false, latched=false;
        ready=registered?2:1;
        while(!done){
            MSG msg;
            while(PeekMessageW(&msg,nullptr,0,0,PM_REMOVE)){
                if(msg.message==WM_HOTKEY)latch(1);
                TranslateMessage(&msg);DispatchMessageW(&msg);
            }
            const auto now=GetTickCount64();
            if(beat!=h->heartbeat){beat=h->heartbeat;last=now;}
            if(Cast::expired(now-last))latch(2);
            const auto presented=lastPresent.load();
            if(now>=presented && Cast::expired(now-presented))latch(4);
            const bool blocked=h->emergency!=0;
            if(blocked && !latched){
                rejectedFrame=h->frameId;
                ++generation;
            }
            latched=blocked;
            const bool black=blocked || visible.load()!=generation.load();
            if(black && !shown){
                shown=SetWindowPos(cover,HWND_TOPMOST,bounds.left,bounds.top,w,height,
                    SWP_NOACTIVATE|SWP_SHOWWINDOW)!=FALSE;
                RedrawWindow(cover,nullptr,nullptr,RDW_INVALIDATE|RDW_ERASE|RDW_UPDATENOW);
            }else if(!black && shown){
                // Shrink and demote in the same operation as hiding. Some
                // compositors keep a full-sized hidden surface above the video.
                if(SetWindowPos(cover,HWND_BOTTOM,0,0,1,1,SWP_NOACTIVATE|SWP_HIDEWINDOW))
                    shown=false;
            }
            MsgWaitForMultipleObjects(0,nullptr,FALSE,10,QS_ALLINPUT);
        }
        if(registered)UnregisterHotKey(cover,1);
        DestroyWindow(cover);
    }
public:
    OutputSafety(Cast::Header* header,RECT rect,UINT vk):
        h(header),bounds(rect),key(vk),worker(&OutputSafety::run,this){}
    ~OutputSafety(){done=true;worker.join();}
    int startStatus(){
        while(!ready.load())Sleep(1);
        return ready.load();
    }
    bool queuedBeforeLatch(UINT id)const{
        return generation.load()!=1 && rejectedFrame.load()==id;
    }
    unsigned epoch()const{return generation.load();}
    void presented(unsigned epoch,Cast::Mode mode){
        lastPresent=GetTickCount64();
        // A draw started before a latch cannot uncover a recovered output.
        if(mode!=Cast::Black && !h->emergency)visible=epoch;
    }
};
