#include <vector>
#include <cstdio>
#include <cassert>
#include <chrono>
#include <thread>
#include <cstdint>
#include <cstring>
#include <windows.h>
int main() {
    auto dll=LoadLibraryW(L"OmegaReplay.dll");
    assert(dll);
    auto open=(void*(*)())GetProcAddress(dll,"ReplayCreate");
    auto encode=(int(*)(void*,uint8_t*,int,int))GetProcAddress(dll,"ReplayPicture");
    auto close=(void(*)(void*))GetProcAddress(dll,"ReplayClose");
    assert(open && encode && close);
    auto instance=open();
    assert(instance);
    constexpr int w=1920,h=1080,n=900;
    std::vector<uint8_t> image(w*h*4);
    assert(!encode(instance,image.data(),1,0));
    auto f=fopen("moving.ivf","wb");
    assert(f);
    uint32_t header[]={0x46494b44,32u<<16,0x30385056,w|(h<<16),30,1,n,0};
    fwrite(header,1,32,f);
    auto start=std::chrono::steady_clock::now();
    int late=0;
    for(int64_t i=0;i<n;i++){
        std::this_thread::sleep_until(start+std::chrono::microseconds(i*1000000/30));
        for(int y=0;y<h;y++) {
            auto row=image.data()+w*y*4;
            memset(row,32+y%160,w*4);
            memset(row+(i*9%1600)*4,240,320*4);
        }
        auto bytes=encode(instance,image.data(),int(image.size()),i%47==0);
        assert(bytes && (i%47 || bytes>0));
        if (bytes<0) bytes=-bytes;
        fwrite(&bytes,1,4,f);fwrite(&i,1,8,f);fwrite(image.data(),1,bytes,f);
        if(std::chrono::steady_clock::now()>start+std::chrono::microseconds((i+1)*1000000/30)) late++;
    }
    double sec=std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count();
    printf("900 paced moving synthetic 1080p frames in %.3f s, %.1f fps, %d late frames\n",sec,n/sec,late);
    fclose(f);close(instance);FreeLibrary(dll);
}
