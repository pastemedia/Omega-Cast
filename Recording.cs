using System.Diagnostics;
using System.Globalization;

sealed partial class Studio
{
    bool recovering;

    // Copy packets directly from the recorder. Each completed segment has its
    // own Matroska header, cues and trailer, independent of later segments.
    void StartSegments(Sink sink, int minutes)
    {
        if (encoder == null || minutes is not (1 or 5 or 15 or 30 or 60))
            throw new ArgumentException();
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
        if (encoder == null || recovering || sinks.Keys.Any(IsRecording))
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
