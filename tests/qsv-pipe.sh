#!/usr/bin/env bash
set -eu
work=$(mktemp -d)
cp GpuReplay.cs "$work"
cd "$work"
cat > transport.csproj <<'PROJ'
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup><AllowUnsafeBlocks>true</AllowUnsafeBlocks><TargetFramework>net10.0</TargetFramework><OutputType>Exe</OutputType><Nullable>enable</Nullable><ImplicitUsings>enable</ImplicitUsings></PropertyGroup>
</Project>
PROJ
cat > Program.cs <<'CS'
using System.Runtime.InteropServices;
string binary=Environment.GetEnvironmentVariable("FFMPEG")??"ffmpeg";
foreach (bool av1 in new[]{false,true}) {
using var encoder=new GpuReplay(binary,av1?
    ["-pix_fmt","yuv420p","-c:v","libaom-av1","-usage","realtime","-cpu-used","8","-lag-in-frames","0"]:
    ["-pix_fmt","yuv420p","-c:v","libvpx-vp9","-deadline","realtime","-cpu-used","8","-lag-in-frames","0"],av1);
using var ivf=new BinaryWriter(File.Create(av1?"av1.ivf":"probe.ivf"));
ivf.Write("DKIF"u8);ivf.Write(32<<16);ivf.Write(av1?"AV01"u8:"VP90"u8);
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
if(av1) {
    if(encoder.Configuration?.Length!=4) throw new Exception();
    File.WriteAllBytes("config.bin",encoder.Configuration);
}
}
foreach(var invalid in new byte[][] {[],[10,255],[10,1,0],[50,1,16]}) {
    try {GpuReplay.CheckAv1(invalid);throw new Exception("Accepted invalid AV1");}
    catch(InvalidDataException){}
}
foreach(var name in new[]{"qsv","nvenc","amf"}) try {
    using var qsv=new GpuReplay(binary,name);
    Console.WriteLine(name+" startup succeeded");
} catch(Exception e) when (e is IOException or InvalidDataException) {Console.WriteLine(name+" unavailable, startup rejected");}
CS
dotnet run -c Release
ffmpeg -v error -xerror -i probe.ivf -f null -
test "$(ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 probe.ivf)" = 12
echo '12 VP9 frames decoded through the managed IVF transport with software test codec'
ffmpeg -v error -xerror -i av1.ivf -f null -
test "$(ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 av1.ivf)" = 12
echo '12 AV1 frames decoded through the managed IVF transport with software test codec'
if test -n "${REPLAY_FIXTURES:-}";then cp av1.ivf config.bin "$REPLAY_FIXTURES";fi
