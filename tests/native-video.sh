#!/usr/bin/env bash
# Windows under Wine by default. PORTABLE=1 relays the same writer to Linux FFmpeg.
set -euo pipefail
work=$(mktemp -d)
echo "$work"
cp NativeVideo.cs EncoderProfiles.cs "$work/"
cd "$work"
cat >bench.csproj <<'XML'
<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework><ImplicitUsings>enable</ImplicitUsings></PropertyGroup></Project>
XML
cat >Program.cs <<'CS'
using System.Diagnostics;
using System.IO.Pipes;
int fps = int.Parse(args[1]), seconds = int.Parse(args[2]);
if (Environment.GetEnvironmentVariable("PROBE") == "1") {
    var rates = await EncoderProfiles.BenchmarkAsync(args[0], fps);
    var profiles = rates.Keys;
    foreach (var entry in rates) Console.WriteLine($"Measured {entry.Key} {entry.Value} fps");
    if (rates.Any(r=>r.Value<=0)) return 1;
    Console.WriteLine($"Verified 1080p{fps} encoders: {string.Join(", ",profiles)}");
    return profiles.Contains("cpu") ? 0 : 1;
}
bool live = args[3] == "1";
bool portrait = Environment.GetEnvironmentVariable("PORTRAIT") == "1";
int delay = portrait ? 120 : 0;
using var video = new NativeVideo(portrait?720:1920,portrait?1280:1080,fps);
var start = new ProcessStartInfo(args[0]){UseShellExecute=false,RedirectStandardInput=true};
var inputs = video.Inputs.ToArray();
var pipe = Array.FindIndex(inputs,x=>x.StartsWith(@"\\.\pipe\"));
var name = inputs[pipe].Split('\\').Last();
if (!OperatingSystem.IsWindows()) inputs[pipe] = "video.fifo";
string[] opts=["-loglevel","error","-n",..inputs,..EncoderProfiles.Video("cpu",fps,live?6000:10000,true),
    "-threads:v","3","-af",EncoderProfiles.AudioFilter(delay,true),"-c:a","aac","-b:a","160k",
    "-f",live?"flv":"matroska",live?(portrait?"rtmp://127.0.0.1:19392/live/omega":"rtmp://127.0.0.1:19391/live/omega"):"out.mkv"];
foreach(var x in opts)start.ArgumentList.Add(x);
var frames=Directory.GetFiles(".", "frame*.jpg").Order().Select(File.ReadAllBytes).ToArray();
using var proc=Process.Start(start)!;
try {
    var writer=Task.Run(video.Run);
    async Task Relay() {
        if (OperatingSystem.IsWindows()) return;
        using var client = new NamedPipeClientStream(".",name,PipeDirection.In,PipeOptions.Asynchronous);
        await client.ConnectAsync(5000);
        using var fifo = File.OpenWrite("video.fifo");
        await client.CopyToAsync(fifo);
    }
    var relay=Task.Run(Relay);
    await video.Connected.WaitAsync(TimeSpan.FromSeconds(12));
    var watch=Stopwatch.StartNew();
    Console.WriteLine($"CaptureStart {DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}");
    var audio=Task.Run(async()=>{
        using var input=File.OpenRead("audio.webm");
        byte[] chunk=new byte[(int)Math.Ceiling(input.Length/(seconds*4.0))];
        int read;
        while ((read=await input.ReadAsync(chunk))>0) {
            await proc.StandardInput.BaseStream.WriteAsync(chunk.AsMemory(0,read));
            await proc.StandardInput.BaseStream.FlushAsync();
            var delay=input.Position*seconds*1000/input.Length-watch.ElapsedMilliseconds;
            if(delay>0) await Task.Delay((int)delay);
        }
        proc.StandardInput.Close();
    });
    int i=0;
    while (watch.ElapsedMilliseconds < seconds*1000 && !writer.IsCompleted){
        video.Publish(frames[i++%frames.Length]);
        await Task.Delay(33);
    }
    video.Complete();
    await Task.WhenAll(writer,relay,audio).WaitAsync(TimeSpan.FromSeconds(12));
    await proc.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(12));
    Console.WriteLine($"Elapsed {watch.ElapsedMilliseconds} ms sent {video.Sent} repeated {video.Repeated} replaced {video.Replaced} skipped {video.Skipped} exit {proc.ExitCode}");
    return proc.ExitCode;
} finally { if(!proc.HasExited) proc.Kill(); }
CS
fps=${FPS:-30}
live=${LIVE:-0}
seconds=${DURATION:-60}
size=1920x1080 port=19391
if [[ ${PORTRAIT:-0} == 1 ]];then size=720x1280 port=19392;fi
ffmpeg -y -v error -f lavfi -i testsrc2=size=$size:rate=30 -frames:v 30 -q:v 3 frame%02d.jpg
ffmpeg -y -v error -f lavfi -i sine=frequency=480:sample_rate=48000:duration="$seconds" -ac 2 -c:a libopus -b:a 128k -vbr off -cluster_time_limit 200 -live 1 -f webm audio.webm
if [[ ${OS:-} == Windows_NT ]]; then
  # The Windows workflow has a job deadline. Windows timeout.exe only sleeps.
  timeout() { shift; "$@"; }
  dotnet build -c Release -p:NuGetAudit=false
  run=(dotnet bin/Release/net10.0/bench.dll "$(cygpath -w "$(command -v ffmpeg.exe)")")
elif [[ ${PORTABLE:-0} == 1 ]]; then
  mkfifo video.fifo
  dotnet build -c Release -p:NuGetAudit=false
  run=(dotnet bin/Release/net10.0/bench.dll ffmpeg)
else
  dotnet publish -r win-x64 --self-contained -c Release --ignore-failed-sources -p:NuGetAudit=false -o bin-test
  run=(wine64 bin-test/bench.exe "${WINDOWS_FFMPEG:?}")
fi
if [[ ${PROBE:-0} == 1 ]]; then
  timeout 105 "${run[@]}" "$fps" "$seconds" 0
  exit
fi
if [[ $live == 1 ]]; then
  timeout "$((seconds+55))" ffmpeg -v error -listen 1 -i rtmp://127.0.0.1:$port/live/omega -c copy out.mkv &
  receiver=$!
  trap 'kill "$receiver" 2>/dev/null || true' EXIT
  sleep 1
fi
timeout "$((seconds+45))" "${run[@]}" "$fps" "$seconds" "$live"
if [[ $live == 1 ]]; then
  wait "$receiver" || echo "Receiver closed with status $?, checking capture"
  trap - EXIT
fi
ffprobe -v error -count_packets -show_entries stream=codec_name,width,height,nb_read_packets -of csv out.mkv
ffprobe -v error -show_entries packet=stream_index,dts_time -of csv=p=0 out.mkv |
  awk -F, -v duration="$seconds" -v fps="$fps" '{
    if($2=="N/A" || ($1 in last)&&$2+0<=last[$1])bad++
    last[$1]=$2+0; count[$1]++
  }END{
    print NR,"packets, last timestamps",last[0],last[1]
    if(bad || count[0]<fps*duration*0.9 || !count[1])exit 1
    for(i=0;i<2;i++)if(last[i]<duration-0.25 || last[i]>duration+0.25)exit 1
  }'
ffmpeg -v error -xerror -i out.mkv -fps_mode passthrough -enc_time_base:v demux -f null -
actual=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 out.mkv | tr -d '\r')
[[ "$actual" == "$size" ]]
if [[ ${PORTRAIT:-0} == 1 ]];then
  ffmpeg -v info -i out.mkv -t 1 -vn -af silencedetect=noise=-45dB:d=0.06 -f null - 2>silence.log
  awk '/silence_end:/ {for(i=1;i<NF;i++)if($i=="silence_end:"){t=$(i+1);print "Tone onset",t;if(t>=0.10 && t<=0.17)ok=1}}END{exit !ok}' silence.log
fi
echo "$size encode decoded"
