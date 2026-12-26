using Microsoft.Web.WebView2.Core;
using System.Diagnostics;
using System.Text.Json;

sealed partial class Studio
{
    static int StreamDelay(JsonElement msg) =>
        msg.TryGetProperty("audioDelayMs", out var value) ? value.GetInt32() : 0;

    void StartPipeline(string id, Sink sink, JsonElement msg)
    {
        bool recording = id == "record";
        if (encoder == null || (!recording && id is not ("0" or "1" or "2" or "3")))
            throw new ArgumentException("Invalid pipeline slot or missing encoder.");
        var profile = msg.GetProperty("codec").GetString()!;
        if (profile is not ("cpu" or "nvenc" or "qsv" or "amf")) throw new ArgumentException("Unsupported encoder profile.");
        var fps = msg.GetProperty("fps").GetInt32();
        var rate = Math.Clamp(msg.GetProperty("rate").GetInt32(), 500, 30000);
        sink.Session = msg.GetProperty("session").GetInt32();
        var srt = false;
        string url;
        if (recording)
        {
            if (FreeSpace() < 512L * 1024 * 1024)
            {
                sinks.Remove(id);
                sink.Abort();
                Send(new { type = "failed", id });
                Send(new { type = "lowSpace" });
                return;
            }
            url = sink.EncodedFile = Path.Combine(media, $"Cast-Program-{DateTime.Now:yyyyMMdd-HHmmss}-{Guid.NewGuid().ToString("N")[..6]}.mkv");
        }
        else if (id == "3" && msg.TryGetProperty("srt", out var endpoint))
        {
            url = SrtEndpoint(endpoint);
            srt = true;
        }
        else
        {
            url = msg.GetProperty("url").GetString()!;
            if (!Uri.TryCreate(url, UriKind.Absolute, out var u) || u.Scheme is not ("rtmp" or "rtmps") ||
                string.IsNullOrEmpty(u.Host)) throw new ArgumentException("Invalid streaming endpoint.");
        }
        var video = sink.Video = new NativeVideo(msg.GetProperty("width").GetInt32(),
            msg.GetProperty("height").GetInt32(), fps);
        var core = view.CoreWebView2;
        sink.Pictures = core.Environment.CreateSharedBuffer(NativeVideo.Size);
        var start = new ProcessStartInfo(encoder)
        {
            UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true,
            RedirectStandardOutput = true, RedirectStandardError = true
        };
        string[] args = ["-n","-loglevel","error","-progress","pipe:1",..video.Inputs,
            ..EncoderProfiles.Video(profile, fps, rate, true),
            "-threads:v",profile == "cpu" ? "3" : "0",
            "-af",EncoderProfiles.AudioFilter(recording ? 0 : StreamDelay(msg), true),"-c:a","aac","-b:a","160k",
            "-f",recording ? "matroska" : srt ? "mpegts" : "flv",url];
        foreach (var arg in args) start.ArgumentList.Add(arg);
        var proc = sink.Proc = Process.Start(start)!;
        sink.Stream = proc.StandardInput.BaseStream;
        WatchEncoder(proc, id, sink);
        CaptureStderrTail(proc, sink);
        proc.BeginOutputReadLine();
        proc.BeginErrorReadLine();
        proc.Exited += (_, _) =>
        {
            if (!IsDisposed && !shuttingDown)
                BeginInvoke(() => { if (sinks.GetValueOrDefault(id) == sink) Fail(id); });
        };
        proc.EnableRaisingEvents = true;
        core.PostSharedBufferToScript(sink.Pictures, CoreWebView2SharedBufferAccess.ReadWrite,
            JsonSerializer.Serialize(new { role = "encoder", id, session = sink.Session }));
        sink.Writer = Task.Run(video.Run);
        ObserveWriter(id, sink);
    }

    async void ObserveWriter(string id, Sink sink)
    {
        try
        {
            await sink.Video!.Connected;
            if (!shuttingDown && sinks.GetValueOrDefault(id) == sink) Send(new { type = "ready", id });
            await sink.Writer!;
        }
        catch { if (!shuttingDown && sinks.GetValueOrDefault(id) == sink) Fail(id); }
    }

    unsafe void PublishPicture(string id, JsonElement msg)
    {
        if (!sinks.TryGetValue(id, out var sink) || sink.Video == null ||
            msg.GetProperty("session").GetInt32() != sink.Session) return;
        var length = msg.GetProperty("length").GetInt32();
        if (length is < 1 or > NativeVideo.Size) throw new InvalidDataException();
        // Publish copies synchronously into the producer slot under its lock.
        // Keep the WebView mapping alive until the copy finishes, before ACK.
        var pictures = sink.Pictures ?? throw new InvalidOperationException();
        sink.Video.Publish(new ReadOnlySpan<byte>(pictures.Buffer.ToPointer(), length));
        GC.KeepAlive(pictures);
        Send(new { type = "pictureAck", id, session = sink.Session });
    }

    async Task FinishPipeline(string id, Sink sink)
    {
        try
        {
            sink.Video!.Complete();
            sink.Stream.Close();
            await sink.Writer!.WaitAsync(TimeSpan.FromSeconds(6));
            await sink.Proc!.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(12));
            if (sink.Proc.ExitCode != 0 || sink.Video.Sent == 0) throw new IOException();
            if (sink.EncodedFile != null)
            {
                if (new FileInfo(sink.EncodedFile).Length < 1024) throw new IOException();
                recent = sink.EncodedFile;
            }
            Send(new { type = "stopped", id });
        }
        catch { Send(new { type = "failed", id }); }
        finally { sink.Abort(); }
    }
}
