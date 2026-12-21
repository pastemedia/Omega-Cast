#!/usr/bin/env bash
# Supply a Windows FFmpeg path (Z:\... under Wine) and the .NET 10 SDK.
set -eu
work=$(mktemp -d)
cp NativeVideo.cs EncoderProfiles.cs "$work/"
cd "$work"
cat >bench.csproj <<'XML'
<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework><ImplicitUsings>enable</ImplicitUsings><RuntimeIdentifier>win-x64</RuntimeIdentifier><SelfContained>true</SelfContained></PropertyGroup></Project>
XML
cat >Program.cs <<'CS'
using System.Diagnostics;
using var video = new NativeVideo(1920,1080,int.Parse(args[1]));
var start = new ProcessStartInfo(args[0]){UseShellExecute=false,RedirectStandardInput=true};
string[] opts=["-loglevel","error","-y",..video.Inputs,..EncoderProfiles.Video("cpu",int.Parse(args[1]),6000,true),"-threads:v","3","-af","aresample=48000:async=1000:first_pts=0","-c:a","aac","-shortest","out.mkv"];
foreach(var x in opts)start.ArgumentList.Add(x);
using var proc=Process.Start(start)!;
var frames=Directory.GetFiles(".", "frame*.jpg").Order().Select(File.ReadAllBytes).ToArray();
int i=0;
var writer=Task.Run(video.Run);
var audio=Task.Run(async()=>{using var input=File.OpenRead("audio.webm");await input.CopyToAsync(proc.StandardInput.BaseStream);proc.StandardInput.Close();});
var watch=Stopwatch.StartNew();
while (watch.ElapsedMilliseconds < 60000 && !writer.IsCompleted){

    video.Publish(frames[i++%frames.Length]);
    await Task.Delay(33);
}
video.Complete();
await writer.WaitAsync(TimeSpan.FromSeconds(10));
await audio;
await proc.WaitForExitAsync();
Console.WriteLine($"Sent {video.Sent} repeated {video.Repeated} replaced {video.Replaced} exit {proc.ExitCode}");
return proc.ExitCode;
CS
ffmpeg -y -v error -f lavfi -i testsrc2=size=1920x1080:rate=30 -frames:v 30 -q:v 3 frame%02d.jpg
ffmpeg -y -v error -f lavfi -i sine=frequency=480:sample_rate=48000:duration=60 -ac 2 -c:a libopus audio.webm
dotnet publish bench.csproj -c Release --ignore-failed-sources -p:NuGetAudit=false -o bin-test
fps=${FPS:-30}
timeout 105 wine64 bin-test/bench.exe "${WINDOWS_FFMPEG:?}" "$fps"
ffprobe -v error -count_packets -show_entries stream=codec_name,width,height,nb_read_packets -of csv out.mkv
ffprobe -v error -show_entries packet=stream_index,dts -of csv=p=0 out.mkv |
  awk -F, '{if(($1 in last)&&$2+0<=last[$1])bad++;last[$1]=$2+0}END{if(NR<2||bad)exit 1;print NR,"ordered packets"}'
ffmpeg -v error -xerror -i out.mkv -fps_mode passthrough -enc_time_base:v demux -f null -
count=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 out.mkv)
((count>=fps*60-2 && count<=fps*60+3))
echo "One-minute 1080p encode decoded"
