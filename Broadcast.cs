using System.Diagnostics;
using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Web.WebView2.Core;

sealed partial class Studio
{
    static bool IsIso(string id) => id is "iso1" or "iso2" or "iso3" or "iso4";
    static bool IsRecording(string id) => id == "record" || IsIso(id) || id is "stem-mic" or "stem-media" or "stem-screen" or "stem-mix";
    static string SrtEndpoint(JsonElement msg)
    {
        var host = msg.GetProperty("host").GetString() ?? "";
        var port = msg.GetProperty("port").GetInt32();
        var latency = msg.GetProperty("latency").GetInt32();
        var secret = msg.GetProperty("passphrase").GetString() ?? "";
        if (!Regex.IsMatch(host, @"\A[A-Za-z0-9][A-Za-z0-9.-]{0,252}\z") ||
            port is < 1 or > 65535 || latency is < 20 or > 8000 ||
            (secret.Length != 0 && !Regex.IsMatch(secret, @"\A[A-Za-z0-9._~-]{10,79}\z")))
            throw new ArgumentException("Invalid SRT endpoint or latency.");
        return $"srt://{host}:{port}?mode=caller&transtype=live&latency={latency*1000}&pkt_size=1316" +
               (secret.Length == 0 ? "" : "&pbkeylen=32&passphrase=" + secret);
    }
    void WatchEncoder(Process proc, string id, Sink sink)
    {
        double fps = 0, kbps = 0, speed = 0;
        long frames = 0, dropped = 0;
        proc.OutputDataReceived += (_, line) =>
        {
            if (line.Data is not string data) return;
            var parts = data.Split('=', 2);
            if (parts.Length != 2) return;
            if (parts[0] == "progress")
            {
                if (frames <= 0 || shuttingDown || !IsHandleCreated) return;
                var report = new { type = "sending", id, fps, kbps, frames, dropped, speed,
                    repeats = sink.Video?.Repeated ?? 0, replaced = sink.Video?.Replaced ?? 0, skipped = sink.Video?.Skipped ?? 0 };
                BeginInvoke(() => { if (sinks.GetValueOrDefault(id) == sink) Send(report); });
                return;
            }
            if (!double.TryParse(parts[1].Replace("kbits/s", "").TrimEnd('x'), NumberStyles.Float,
                    CultureInfo.InvariantCulture, out double value) || !double.IsFinite(value)) return;
            switch (parts[0])
            {
                case "frame": frames = (long)value; break;
                case "fps": fps = value; break;
                case "bitrate": kbps = value; break;
                case "drop_frames": dropped = (long)value; break;
                case "speed": speed = value; break;
            }
        };
    }

    // One incoming SRT caller. A private buffer carries at most one unconsumed frame.
    Process? receiver;
    CancellationTokenSource? receiving;
    void StopReceiver()
    {
        receiving?.Cancel();
        if (receiver != null) { try { receiver.Kill(); } catch (InvalidOperationException) { } }
    }
    async Task ReceiveSrt(JsonElement msg)
    {
        if (receiver != null || encoder == null) { Send(new { type="inputClosed" }); return; }
        using var stop = new CancellationTokenSource();
        using var process = new Process { StartInfo = new(encoder) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true } };
        try
        {
            var core = view.CoreWebView2;
            const int size = 960 * 540 * 4;
            using var buffer = core.Environment.CreateSharedBuffer(64 + size);
            foreach (var arg in new[] { "-nostdin","-loglevel","error","-i",SrtEndpoint(msg),"-an",
                "-vf","fps=25,scale=960:540:force_original_aspect_ratio=decrease,pad=960:540:(ow-iw)/2:(oh-ih)/2",
                "-pix_fmt","rgba","-f","rawvideo","pipe:1" }) process.StartInfo.ArgumentList.Add(arg);
            if (!process.Start()) throw new IOException();
            receiver = process;
            receiving = stop;
            core.PostSharedBufferToScript(buffer, CoreWebView2SharedBufferAccess.ReadWrite, "{\"role\":\"srt\"}");
            var bytes = new byte[size];
            var stream = process.StandardOutput.BaseStream;
            while (!stop.IsCancellationRequested)
            {
                stop.CancelAfter(TimeSpan.FromSeconds(12));
                await stream.ReadExactlyAsync(bytes, stop.Token);
                if (System.Runtime.InteropServices.Marshal.ReadInt32(buffer.Buffer) != 0) continue;
                System.Runtime.InteropServices.Marshal.Copy(bytes, 0, buffer.Buffer + 64, size);
                Thread.MemoryBarrier();
                System.Runtime.InteropServices.Marshal.WriteInt32(buffer.Buffer, 1);
            }
        }
        catch (Exception ex) when (ex is IOException or OperationCanceledException or ArgumentException or System.ComponentModel.Win32Exception or InvalidOperationException) { }
        finally
        {
            StopReceiver();
            receiver = null;
            receiving = null;
            if (!shuttingDown) Send(new { type = "inputClosed" });
        }
    }
}
