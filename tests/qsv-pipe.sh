#!/usr/bin/env bash
set -eu
work=$(mktemp -d)
cp QuickSyncReplay.cs "$work"
cd "$work"
cat > transport.csproj <<'PROJ'
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup><TargetFramework>net10.0</TargetFramework><OutputType>Exe</OutputType><ImplicitUsings>enable</ImplicitUsings></PropertyGroup>
</Project>
PROJ
cat > Program.cs <<'CS'
using System.Runtime.InteropServices;
string binary=Environment.GetEnvironmentVariable("FFMPEG")??"ffmpeg";
using var encoder=new QuickSyncReplay(binary,["-pix_fmt","yuv420p","-c:v","libvpx-vp9","-deadline","realtime","-cpu-used","8","-lag-in-frames","0"]);
using var ivf=new BinaryWriter(File.Create("probe.ivf"));
ivf.Write("DKIF"u8);ivf.Write(32<<16);ivf.Write("VP90"u8);
ivf.Write(1920|(1080<<16));ivf.Write(30);ivf.Write(1);ivf.Write(12);ivf.Write(0);
byte[] pixels=new byte[1920*1080*4];
var pin=GCHandle.Alloc(pixels,GCHandleType.Pinned);
try {
    for(int n=0;n<12;n++){
        Array.Fill(pixels,(byte)(n*20));
        int size=encoder.Encode(pin.AddrOfPinnedObject());
        ivf.Write(size);ivf.Write((long)n);ivf.Write(pixels,0,size);
    }
} finally {pin.Free();}
try {
    using var qsv=new QuickSyncReplay(binary);
    Console.WriteLine("Quick Sync startup succeeded");
} catch(IOException) {Console.WriteLine("Quick Sync unavailable, startup rejected");}
CS
dotnet run -c Release
ffmpeg -v error -xerror -i probe.ivf -f null -
test "$(ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 probe.ivf)" = 12
echo '12 VP9 frames decoded through the managed IVF transport with software test codec'
