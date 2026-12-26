using System.Diagnostics;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using System.Globalization;

sealed partial class Studio
{
    bool recovering, exporting;
    int finishingRecordings;

    async Task ExportMp4()
    {
        var input = recent;
        if (exporting || recovering || finishingRecordings != 0 || encoder == null ||
            !File.Exists(input) || sinks.Keys.Any(IsRecording))
        {
            Send(new { type = "conversion", ok = false, detail = "Check for a completed recording before exporting MP4." });
            return;
        }
        var destination = Path.ChangeExtension(input, "mp4");
        var partial = destination + "." + Guid.NewGuid().ToString("N") + ".partial";
        exporting = true;
        bool ok = false;
        string? detail = null;
        string? lastErr = null;
        try
        {
            if (File.Exists(destination)) { detail = "An MP4 copy already exists beside the recording."; return; }
            if (FreeSpace() < new FileInfo(input).Length + 256L * 1024 * 1024) { detail = "Not enough free disk space to export MP4."; return; }
            var start = new ProcessStartInfo(encoder) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = true };
            foreach (var arg in new[] { "-nostdin", "-n", "-i", input, "-c:v", "libx264", "-preset", "veryfast",
                "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", "-f", "mp4", partial })
                start.ArgumentList.Add(arg);
            using var job = Process.Start(start)!;
            job.ErrorDataReceived += (_, e) => { if (!string.IsNullOrWhiteSpace(e.Data)) lastErr = SanitizeErrorText(e.Data); };
            job.BeginErrorReadLine();
            TrackJob(job);
            try
            {
                using var limit = new CancellationTokenSource(TimeSpan.FromMinutes(30));
                await job.WaitForExitAsync(limit.Token);
            }
            catch (OperationCanceledException)
            {
                try { if (!job.HasExited) job.Kill(); } catch { }
                detail = "MP4 export timed out.";
                return;
            }
            finally { UntrackJob(job); }
            if (job.ExitCode != 0 || new FileInfo(partial).Length < 1024)
            {
                detail = string.IsNullOrWhiteSpace(lastErr) ? "MP4 conversion failed." : "MP4 conversion failed: " + lastErr;
                return;
            }
            File.Move(partial, destination);
            ok = true;
        }
        catch (Exception e) { Trace.TraceWarning("MP4 export failed: " + e.GetType().Name); detail ??= "MP4 export failed."; }
        finally
        {
            exporting = false;
            if (!ok) try { File.Delete(partial); } catch (IOException) { } catch (UnauthorizedAccessException) { }
            Send(new { type = "conversion", ok, detail });
        }
    }
    const int TransferCapacity = 4 * 1024 * 1024;

    void OfferRecordingBuffer(Sink sink, JsonElement message)
    {
        if (!message.TryGetProperty("session", out var token) || !token.TryGetInt32(out sink.Session)) return;
        try
        {
            var core = view.CoreWebView2;
            sink.Transfer = core.Environment.CreateSharedBuffer(TransferCapacity);
            core.PostSharedBufferToScript(sink.Transfer, CoreWebView2SharedBufferAccess.ReadWrite,
                JsonSerializer.Serialize(new { role = "recording", session = sink.Session }));
        }
        catch
        {
            sink.Transfer?.Dispose();
            sink.Transfer = null; // Older WebView2 runtimes continue using normal chunks.
        }
    }

    async Task ExportWithAudioClock()
    {
        void Notice(string text) => Send(new { type = "notice", text });
        var input = recent;
        if (exporting || recovering || finishingRecordings != 0 || encoder == null || !File.Exists(input) || sinks.Keys.Any(IsRecording))
        {
            Notice("Finish recording and any audio-clock export first.");
            return;
        }
        var output = Path.ChangeExtension(input, "sync.mp4");
        if (File.Exists(output)) { Notice("An audio-clock MP4 already exists."); return; }
        if (FreeSpace() < new FileInfo(input).Length + 256L * 1024 * 1024)
        {
            Notice("Not enough free disk space for audio-clock MP4 export.");
            return;
        }
        var partial = output + "." + Guid.NewGuid().ToString("N") + ".partial";
        exporting = true;
        string? lastErr = null;
        try
        {
            var start = new ProcessStartInfo(encoder) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = true };
            // Preserve both tracks on one timeline. Fill timestamp holes with
            // silence and hold the last picture to the end of the audio track.
            foreach (var arg in new[] { "-nostdin", "-loglevel", "error", "-n", "-i", input,
                "-map", "0:v:0", "-map", "0:a:0?", "-vf", "fps=30:start_time=0,tpad=stop_mode=clone:stop=-1",
                "-af", "aresample=48000:async=1000:first_pts=0:min_hard_comp=0.05",
                "-c:v", "libx264", "-preset", "veryfast", "-tune", "zerolatency", "-bf", "0", "-crf", "19", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-shortest", "-movflags", "+faststart", "-f", "mp4", partial })
                start.ArgumentList.Add(arg);
            using var conversion = Process.Start(start)!;
            conversion.ErrorDataReceived += (_, e) => { if (!string.IsNullOrWhiteSpace(e.Data)) lastErr = SanitizeErrorText(e.Data); };
            conversion.BeginErrorReadLine();
            TrackJob(conversion);
            Notice("Creating a 30 fps copy using the audio timeline. Keep Omega Cast open.");
            try
            {
                using var limit = new CancellationTokenSource(TimeSpan.FromMinutes(30));
                await conversion.WaitForExitAsync(limit.Token);
            }
            catch (OperationCanceledException)
            {
                try { if (!conversion.HasExited) conversion.Kill(); } catch { }
                Notice("Audio-clock export timed out. The original recording is unchanged.");
                return;
            }
            finally { UntrackJob(conversion); }
            if (conversion.ExitCode != 0 || new FileInfo(partial).Length < 1024) throw new IOException();
            File.Move(partial, output);
            Notice("Audio-clock MP4 saved beside the recording. Check playback before use.");
        }
        catch { Notice(string.IsNullOrWhiteSpace(lastErr) ? "Audio-clock export failed. The original recording is unchanged." : "Audio-clock export failed: " + lastErr); }
        finally
        {
            exporting = false;
            try { File.Delete(partial); } catch { }
        }
    }

    // Copy packets directly from the recorder. Each completed segment has its
    // own Matroska header, cues and trailer, independent of later segments.
    void StartSegments(Sink sink, int minutes)
    {
        if (encoder == null || minutes is not (1 or 5 or 15 or 30 or 60))
            throw new ArgumentException("Invalid recording segment duration or missing encoder.");
        var folder = Directory.CreateDirectory(Path.Combine(media,
            $"Cast-record-{DateTime.Now:yyyyMMdd-HHmmss-fff}-{Guid.NewGuid():N}"));
        var start = new ProcessStartInfo(encoder)
        {
            UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardInput = true, WorkingDirectory = folder.FullName
        };
        foreach (var arg in new[] { "-hide_banner", "-loglevel", "error", "-n",
            "-f", "webm", "-i", "pipe:0", "-map", "0:v:0", "-map", "0:a:0?",
            "-c", "copy", "-f", "segment", "-segment_format", "matroska",
            "-segment_time", (minutes * 60).ToString(CultureInfo.InvariantCulture),
            "-reset_timestamps", "1", "Program-%05d.mkv" })
            start.ArgumentList.Add(arg);
        var process = sink.Proc = Process.Start(start)!;
        sink.Stream = process.StandardInput.BaseStream;
        sink.Segments = folder.FullName;
        recent = null;
        process.Exited += (_, _) =>
        {
            if (!IsDisposed && !shuttingDown)
                BeginInvoke(() => { if (sinks.GetValueOrDefault("record") == sink) Fail("record"); });
        };
        sinks.Add("record", sink);
        process.EnableRaisingEvents = true;
    }

    async Task RecoverRecording()
    {
        void Notice(string text) => Send(new { type = "notice", text });
        if (encoder == null || recovering || exporting || finishingRecordings != 0 || sinks.Keys.Any(IsRecording))
        {
            Notice("Stop recordings and wait for FFmpeg to become available.");
            return;
        }
        using var picker = new OpenFileDialog
        {
            InitialDirectory = media, CheckFileExists = true,
            Filter = "Recordings (*.webm;*.mkv)|*.webm;*.mkv",
            Title = "Recover recording to a new MKV"
        };
        if (picker.ShowDialog(this) != DialogResult.OK) return;
        var source = picker.FileName;
        if (new Uri(source).IsUnc || new DriveInfo(Path.GetPathRoot(source)!).DriveType == DriveType.Network)
        {
            Notice("Select a local recording.");
            return;
        }
        var output = Path.Combine(media, $"Recovered-{DateTime.Now:yyyyMMdd-HHmmss}-{Guid.NewGuid():N}.mkv");
        var temporary = output + ".partial";
        recovering = true;
        try
        {
            if (FreeSpace() < new FileInfo(source).Length + 512L * 1024 * 1024)
            {
                Notice("Insufficient free space to create a recovered copy.");
                return;
            }
            var start = new ProcessStartInfo(encoder) { UseShellExecute = false, CreateNoWindow = true };
            foreach (var arg in new[] { "-nostdin", "-hide_banner", "-loglevel", "error", "-n",
                "-protocol_whitelist", "file", "-fflags", "+genpts+discardcorrupt",
                "-f", "matroska", "-i", source, "-map", "0:v:0", "-map", "0:a:0?",
                "-c", "copy", "-f", "matroska", temporary })
                start.ArgumentList.Add(arg);
            using var task = Process.Start(start)!;
            Notice("Recovering recording. Keep the studio open.");
            await task.WaitForExitAsync();
            if (task.ExitCode != 0 || new FileInfo(temporary).Length < 1024)
                throw new IOException();
            File.Move(temporary, output);
            Notice("Recovered copy saved to the recording folder. Check playback and duration.");
        }
        catch { Notice("Recovery failed. The original file was preserved."); }
        finally
        {
            recovering = false;
            try { File.Delete(temporary); } catch { }
        }
    }
}
