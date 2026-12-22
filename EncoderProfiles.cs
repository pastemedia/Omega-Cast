using System.Diagnostics;

static class EncoderProfiles
{
    public static string AudioFilter(int delayMs, bool native)
    {
        if (delayMs is < 0 or > 1000) throw new ArgumentOutOfRangeException(nameof(delayMs));
        var clock = native ? "aresample=48000:async=1000:first_pts=0"
            : "aresample=48000:async=1000,asetpts=STARTPTS+N/SR/TB";
        return delayMs == 0 ? clock : clock + $",adelay={delayMs}:all=1";
    }

    public static string[] Video(string codec, int fps, int rate, bool paced = false)
    {
        string[] options = codec switch
        {
            "nvenc" => ["h264_nvenc", "-preset", "p4", "-tune", "ll", "-rc", "cbr"],
            "qsv" => ["h264_qsv", "-preset", "veryfast", "-look_ahead", "0"],
            "amf" => ["h264_amf", "-usage", "lowlatency", "-rc", "cbr"],
            _ => ["libx264", "-preset", paced ? "ultrafast" : "veryfast", "-tune", "zerolatency"]
        };
        var bitrate = rate + "k";
        return ["-c:v", ..options, "-pix_fmt", options[0] == "libx264" ? "yuv420p" : "nv12",
            "-bf", "0", "-g", (2 * Math.Clamp(fps, 24, 60)).ToString(System.Globalization.CultureInfo.InvariantCulture),
            "-b:v", bitrate, "-maxrate", bitrate, "-bufsize", (2 * rate) + "k"];
    }

    // Verify the bitstream, not just driver initialization. No user media or URLs.
    public static async Task<List<string>> TestAsync(string path, int fps) =>
        (await BenchmarkAsync(path,fps)).Keys.ToList();

    public static async Task<Dictionary<string,double>> BenchmarkAsync(string path, int fps)
    {
        var available = new Dictionary<string,double>();
        if (fps is not (24 or 30 or 60)) return available;
        foreach (var profile in new[] { "nvenc", "qsv", "amf", "cpu" })
        {
            var file = Path.Combine(Path.GetTempPath(), $"OmegaProbe-{Guid.NewGuid():N}.h264");
            try
            {
                // Include startup and drain so short-lived encoders are not
                // ranked by FFmpeg's initial burst. Decode separately.
                int count=2*fps;
                var clock=Stopwatch.StartNew();
                var encoded = await RunProbe(path, ["-n", "-f", "lavfi", "-i",
                    $"testsrc2=size=1920x1080:rate={fps}", "-frames:v", count.ToString(System.Globalization.CultureInfo.InvariantCulture),
                    ..Video(profile, fps, 6000), "-f", "h264", file]);
                clock.Stop();
                if (!encoded) continue;
                if (await RunProbe(path, ["-xerror", "-i", file, "-map", "0:v:0",
                    "-fps_mode", "passthrough", "-progress", "pipe:1", "-f", "null", "-"], count))
                    available.Add(profile,Math.Round(count/Math.Max(.001,clock.Elapsed.TotalSeconds),1));
            }
            finally
            {
                try { File.Delete(file); }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
        }
        return available;
    }

    static readonly string[] ProbeOptions = ["-nostdin", "-v", "error"];
    static async Task<bool> RunProbe(string path, string[] args, int frames = 0)
    {
        using var job = new Process { StartInfo = new(path)
            { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true } };
        foreach (var arg in ProbeOptions.Concat(args))
            job.StartInfo.ArgumentList.Add(arg);
        try
        {
            if (!job.Start()) return false;
            var report = job.StandardOutput.ReadToEndAsync();
            await job.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(10));
            if (job.ExitCode != 0) return false;
            return frames == 0 || (await report).Split('\n', StringSplitOptions.TrimEntries)
                .LastOrDefault(line => line.StartsWith("frame=", StringComparison.Ordinal)) == $"frame={frames}";
        }
        catch (TimeoutException)
        {
            try { job.Kill(); await job.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(2)); }
            catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception or TimeoutException) { }
        }
        catch (System.ComponentModel.Win32Exception) { }
        catch (IOException) { }
        return false;
    }
}
