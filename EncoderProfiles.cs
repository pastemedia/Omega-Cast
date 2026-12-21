using System.Diagnostics;

static class EncoderProfiles
{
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
            "-bf", "0", "-g", (2 * Math.Clamp(fps, 24, 60)).ToString(),
            "-b:v", bitrate, "-maxrate", bitrate, "-bufsize", (2 * rate) + "k"];
    }

    // Exercise driver initialization and actual H.264 output, without using a stream key.
    public static async Task<List<string>> TestAsync(string path, int fps)
    {
        var available = new List<string>();
        foreach (var profile in new[] { "nvenc", "qsv", "amf", "cpu" })
        {
            using var job = new Process { StartInfo = new(path) { UseShellExecute = false, CreateNoWindow = true } };
            string[] args = ["-nostdin", "-v", "error", "-f", "lavfi", "-i",
                $"color=c=black:s=1920x1080:r={Math.Clamp(fps,24,60)}", "-frames:v", "8",
                ..Video(profile, fps, 6000), "-f", "null", "-"];
            foreach (var arg in args) job.StartInfo.ArgumentList.Add(arg);
            try
            {
                if (!job.Start()) continue;
                await job.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(8));
                if (job.ExitCode == 0) available.Add(profile);
            }
            catch (TimeoutException) { try { job.Kill(); } catch (InvalidOperationException) { } }
            catch (System.ComponentModel.Win32Exception) { }
        }
        return available;
    }
}
