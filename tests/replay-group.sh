#!/usr/bin/env bash
# Run the real host scheduler with pinned stand-ins for WebView2 mappings.
set -euo pipefail
work=$(mktemp -d)
cp NativeReplay.cs GpuReplay.cs "$work"
cd "$work"
cat >group.csproj <<'PROJECT'
<Project Sdk="Microsoft.NET.Sdk">
<PropertyGroup>
  <TargetFramework>net10.0</TargetFramework>
  <OutputType>Exe</OutputType>
  <Nullable>enable</Nullable>
  <ImplicitUsings>enable</ImplicitUsings>
  <AllowUnsafeBlocks>true</AllowUnsafeBlocks>
</PropertyGroup>
</Project>
PROJECT
cat >Test.cs <<'CS'
using System.Runtime.InteropServices;
using System.Collections.Concurrent;
using Microsoft.Web.WebView2.Core;
namespace Microsoft.Web.WebView2.Core {
    sealed class CoreWebView2SharedBuffer : IDisposable {
        public readonly byte[] Pixels=new byte[1920*1080*4];
        readonly GCHandle pin;
        public CoreWebView2SharedBuffer(){pin=GCHandle.Alloc(Pixels,GCHandleType.Pinned);}
        public IntPtr Buffer=>pin.AddrOfPinnedObject();
        public void Dispose()=>pin.Free();
    }
    enum CoreWebView2SharedBufferAccess { ReadWrite }
}
sealed partial class Studio {
    dynamic view=null!;
    string? encoder=null;
    readonly ConcurrentBag<(string id,int bytes)> replies=new();
    void Send(dynamic item)=>replies.Add((item.id,item.bytes));
    static async Task Main(){
        var host=new Studio();
        string[] ids=["a","b","c"];
        try {
            foreach(var id in ids) {
                var slot=new ReplaySlot(new CoreWebView2SharedBuffer(),IntPtr.Zero);
                host.replaySlots.Add(id,slot);
                slot.GPU=new GpuReplay("ffmpeg",["-pix_fmt","yuv420p","-c:v","libvpx-vp9",
                    "-threads","1","-deadline","realtime","-cpu-used","8","-lag-in-frames","0"]);
            }
            await host.EncodeReplayBatch(["a","b","missing"],true);
            if(host.replies.Count!=3 || host.replies.Any(x=>x.bytes!=0))throw new Exception("Partial group");
            host.replies.Clear();
            for(int n=0;n<4;n++){
                for(int i=0;i<3;i++)
                    Array.Fill(host.replaySlots[ids[i]].Buffer.Pixels,(byte)(i*90+n*5));
                await host.EncodeReplayBatch(ids,true);
                if(host.replies.Count!=3 || host.replies.Any(x=>x.bytes<=0))throw new Exception("Missing packet");
                var pictures=host.replies.Select(r=>Convert.ToBase64String(
                    host.replaySlots[r.id].Buffer.Pixels,0,r.bytes));
                if(pictures.Distinct().Count()!=3)throw new Exception("Repeated view");
                host.replies.Clear();
            }
            Console.WriteLine("Three concurrent software VP9 slots, 12 distinct-view packets and invalid group rejection passed");
        } finally {host.StopReplaySlots();}
    }
}
CS
dotnet run -c Release
