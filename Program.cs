using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.Text.Json;
using Microsoft.Win32;

static class Program
{
    [STAThread]
    static void Main()
    {
        using var mutex = new Mutex(true, @"Local\OmegaCastStudio", out var first);
        if (!first) { MessageBox.Show("Omega Cast is already running."); return; }
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles();
        Application.Run(new Studio());
    }
}

sealed partial class Studio : Form
{
    readonly WebView2 view = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(16, 17, 21) };
    string media = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyVideos), "Omega Cast");
    readonly Dictionary<string, Sink> sinks = new();

    bool recoveringStudio;
    bool diskReplayBusy;
    bool probing;
    bool movingStudio;
    string? encoder;
    string? recent;
    string? folderWarning;
    string? lastScreen;
    FormWindowState normalWindowState = FormWindowState.Maximized;
    readonly List<Process> activeJobs = new();
    readonly object jobsLock = new();
    const string Origin = "https://cast.local/";
    public Studio()
    {
        Text = "Omega Cast";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        WindowState = FormWindowState.Maximized;
        MinimumSize = new Size(960, 650);
        Controls.Add(view);
        Shown += async (_, _) =>
        {
            lastScreen = Screen.FromControl(this).DeviceName;
            // Resolve and validate the recording folder separately from WebView2 initialization.
            var fallbackMedia = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "OmegaCast", "Recordings");
            try
            {
                var saved = Registry.GetValue(@"HKEY_CURRENT_USER\Software\OmegaCast", "RecordingFolder", null) as string;
                if (!string.IsNullOrWhiteSpace(saved))
                {
                    if (Path.IsPathFullyQualified(saved) && Directory.Exists(saved))
                        media = saved;
                    else
                    {
                        folderWarning = $"Saved recording folder was not found ({saved}). Using default folder until you choose another.";
                    }
                }
                Directory.CreateDirectory(media);
            }
            catch (Exception ex) when (ex is UnauthorizedAccessException or IOException)
            {
                try
                {
                    Directory.CreateDirectory(fallbackMedia);
                    media = fallbackMedia;
                    folderWarning = "Default Videos recording folder is not writable. Using AppData\\Local\\OmegaCast\\Recordings instead.";
                }
                catch (Exception inner)
                {
                    folderWarning = "Could not create a writable recording folder: " + inner.Message;
                }
            }
            try
            {
                var ffmpeg = Path.Combine(AppContext.BaseDirectory, "ffmpeg.exe");
                if (File.Exists(ffmpeg)) encoder = ffmpeg;
                var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "OmegaCast", "Runtime"),
                    new CoreWebView2EnvironmentOptions("--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows"));
                await view.EnsureCoreWebView2Async(env);
                var core = view.CoreWebView2;
                Configure(core);
                core.WebMessageReceived += Receive;
                core.NavigationStarting += (_, _) => CloseStudioPanels();
                core.NewWindowRequested += (_, eventArgs) => eventArgs.Handled = true;
                core.Settings.IsPasswordAutosaveEnabled = false;
                core.Settings.IsGeneralAutofillEnabled = false;
                core.ProcessFailed += (_, args) =>
                {
                    if (shuttingDown || recoveringStudio || args.ProcessFailedKind is not
                        (CoreWebView2ProcessFailedKind.RenderProcessExited or CoreWebView2ProcessFailedKind.BrowserProcessExited or CoreWebView2ProcessFailedKind.RenderProcessUnresponsive)) return;
                    recoveringStudio = true;
                    diskReplayBusy = false;
                    StopReplaySlots(force: true);
                    // Keep native black windows covering the outputs until the operator is ready.
                    foreach (var port in new[] { audience, second, stage })
                        if (port.Frames != null)
                            try { System.Runtime.InteropServices.Marshal.WriteInt32(port.Frames.Buffer, 36, 3); }
                            catch (Exception) { /* The native watchdog also runs if WebView2 is gone. */ }
                    foreach (var item in sinks.Values) item.Abort();
                    sinks.Clear();
                    StopReceiver(); StopHardware(sync: true);
                    var reload = args.ProcessFailedKind is CoreWebView2ProcessFailedKind.RenderProcessExited or CoreWebView2ProcessFailedKind.RenderProcessUnresponsive;
                    var reason = args.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessUnresponsive
                        ? "Studio rendering stopped responding."
                        : "Studio rendering stopped.";
                    BeginInvoke(() =>
                    {
                        if (shuttingDown) return;
                        MessageBox.Show(this, reason + " Streaming and recording were interrupted. " +
                            "Engage hardware blackout before continuing. Closing output windows can expose the desktop. " +
                            (reload ? "Press OK to reload the last saved project off air." : "Press OK to close, then restart Omega Cast."),
                            "Omega Cast · Recovery", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                        StopDisplays(sync: true);
                        if (!reload) { Close(); return; }
                        try
                        {
                            core.Reload();
                            recoveringStudio = false;
                        }
                        catch (Exception) { MessageBox.Show("Reload failed. Restart Omega Cast."); Close(); }
                    });
                };
                core.Navigate(Origin + "index.html");
                SystemEvents.DisplaySettingsChanged += DisplaysChanged;
            }
            catch (Exception e) { MessageBox.Show(e.Message + "\nCheck the Microsoft Edge WebView2 Runtime installation.", "Omega Cast"); Close(); }
        };
        FormClosing += (_, e) =>
        {
            if (!recoveringStudio && (exporting || recovering || finishingRecordings > 0) && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                MessageBox.Show(this, "Wait for recording finalization or export to complete before closing.", "Omega Cast");
                return;
            }
            if (!recoveringStudio && diskReplayBusy && e.CloseReason == CloseReason.UserClosing)
            {
                var choice = MessageBox.Show(this,
                    "Full HD replay is currently armed or saving. Stop replay and exit? Choosing No lets replay finish first.",
                    "Omega Cast · Replay", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
                if (choice != DialogResult.Yes)
                {
                    e.Cancel = true;
                    Send(new { type = "finishDiskReplay" });
                    return;
                }
            }
            if (!recoveringStudio && (sinks.Count > 0 || hardware.Count > 0 || DisplayActive || receiver != null) &&
                MessageBox.Show(this, "Stop active outputs and exit? Stop recording first to finalize files.", "Omega Cast", MessageBoxButtons.YesNo) != DialogResult.Yes)
            { e.Cancel = true; return; }
            SystemEvents.DisplaySettingsChanged -= DisplaysChanged;
            shuttingDown = true;
            foreach (var sink in sinks.Values) sink.Abort();
            sinks.Clear();
            StopReplaySlots(force: true);
            StopActiveJobs();
            if (!sampling) load?.Dispose();
            StopReceiver();
            StopHardware(sync: true);
            StopDisplays(sync: true);
        };
    }
    void TrackJob(Process proc)
    {
        lock (jobsLock) activeJobs.Add(proc);
    }
    void UntrackJob(Process proc)
    {
        lock (jobsLock) activeJobs.Remove(proc);
    }
    void StopActiveJobs()
    {
        Process[] snapshot;
        lock (jobsLock) { snapshot = activeJobs.ToArray(); activeJobs.Clear(); }
        foreach (var proc in snapshot)
        {
            try { if (!proc.HasExited) { proc.Kill(); proc.WaitForExit(1000); } }
            catch { }
        }
    }
    static string SanitizeErrorText(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "";
        var text = System.Text.RegularExpressions.Regex.Replace(raw, @"(passphrase|streamkey|key|token)=[^\s&'""]+", "$1=***", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        text = System.Text.RegularExpressions.Regex.Replace(text, @"(rtmps?://[^/\s]+/[^/\s]+/)[^\s'""]+", "$1***", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        return text.Length > 240 ? text[^240..].Trim() : text.Trim();
    }
    static void CaptureStderrTail(Process proc, Sink sink)
    {
        proc.ErrorDataReceived += (_, e) =>
        {
            if (string.IsNullOrWhiteSpace(e.Data)) return;
            sink.LastError = SanitizeErrorText(e.Data);
        };
    }
    void Configure(CoreWebView2 core)
    {
        core.SetVirtualHostNameToFolderMapping("cast.local", Path.Combine(AppContext.BaseDirectory, "studio"), CoreWebView2HostResourceAccessKind.Deny);
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.IsZoomControlEnabled = false;
        core.Settings.AreBrowserAcceleratorKeysEnabled = false;
        core.Settings.AreDevToolsEnabled = false;
        core.ContainsFullScreenElementChanged += (_, _) =>
        {
            if (core != view.CoreWebView2) return;
            if (core.ContainsFullScreenElement)
            {
                if (FormBorderStyle != FormBorderStyle.None) normalWindowState = WindowState;
                if (WindowState == FormWindowState.Maximized) WindowState = FormWindowState.Normal;
                FormBorderStyle = FormBorderStyle.None;
                WindowState = FormWindowState.Maximized;
            }
            else
            {
                FormBorderStyle = FormBorderStyle.Sizable;
                WindowState = normalWindowState;
            }
        };
        core.NavigationStarting += (_, e) => e.Cancel = !e.Uri.StartsWith(Origin, StringComparison.Ordinal);
    }
    void DisplaysChanged(object? sender, EventArgs e) => BeginInvoke(() =>
    {
        StopDisplays("Display configuration changed.");
        Info();
    });
    protected override void OnMove(EventArgs e)
    {
        base.OnMove(e);
        if (movingStudio || shuttingDown) return;
        var current = Screen.FromControl(this).DeviceName;
        var hit = new[] { audience, second, stage }.FirstOrDefault(port => port?.Child != null && Target(port) == null);
        if (hit != null)
        {
            var prev = lastScreen;
            if (MessageBox.Show(this, "Moving Studio onto an active output screen will stop that display. Stop the output and move here?",
                "Omega Cast · Output display", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes)
            {
                var restore = Screen.AllScreens.FirstOrDefault(s => s.DeviceName == prev);
                if (restore != null)
                {
                    movingStudio = true;
                    try
                    {
                        var area = restore.WorkingArea;
                        if (WindowState == FormWindowState.Maximized) WindowState = FormWindowState.Normal;
                        Bounds = new Rectangle(area.Left + Math.Max(0, (area.Width - Math.Min(Width, area.Width)) / 2),
                            area.Top + Math.Max(0, (area.Height - Math.Min(Height, area.Height)) / 2),
                            Math.Min(Width, area.Width), Math.Min(Height, area.Height));
                    }
                    finally { movingStudio = false; }
                    return;
                }
            }
            StopOutput(hit, "Keep the operator on a separate display.");
        }
        if (current != lastScreen)
        {
            lastScreen = current;
            Info();
        }
    }
    void Send(object data) { if (!recoveringStudio && !IsDisposed && !Disposing && view.CoreWebView2 != null) view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(data)); }
    long FreeSpace() { try { return new DriveInfo(Path.GetPathRoot(media)!).AvailableFreeSpace; } catch (IOException) { return 0; } }
    long diskCheck;
    void Info()
    {
        Send(new
        {
            type = "info",
            encoder = encoder != null,
            engine = File.Exists(Path.Combine(AppContext.BaseDirectory, "OmegaRenderer.exe")),
            replayNative = File.Exists(Path.Combine(AppContext.BaseDirectory, "OmegaReplay.dll")),
            folder = media,
            free = FreeSpace(),
            screens = Screen.AllScreens.Where(s => s.DeviceName != Screen.FromControl(this).DeviceName).Select(s => new { id = s.DeviceName, w = s.Bounds.Width, h = s.Bounds.Height })
        });
        if (folderWarning != null)
        {
            var warning = folderWarning;
            folderWarning = null;
            Send(new { type = "notice", text = warning });
        }
    }
    bool checkingSharing;
    async Task CheckTextureSharing()
    {
        if (checkingSharing) return;
        checkingSharing=true;
        int result=-1;
        try
        {
            var start=new ProcessStartInfo(Path.Combine(AppContext.BaseDirectory,"OmegaRenderer.exe"))
            {
                UseShellExecute=false,CreateNoWindow=true,Arguments="--check-sharing"
            };
            using var child=Process.Start(start) ?? throw new InvalidOperationException();
            using var limit=new CancellationTokenSource(TimeSpan.FromSeconds(10));
            try
            {
                await child.WaitForExitAsync(limit.Token);
                result=child.ExitCode;
            }
            catch (OperationCanceledException)
            {
                if (!child.HasExited) child.Kill();
                result=-2;
            }
        }
        catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception or IOException)
        {
            result=-1;
        }
        finally { checkingSharing=false; }
        Send(new {type="sharingResult",result});
    }
    async void Receive(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (recoveringStudio || e.Source != Origin + "index.html") return;
        string id = "";
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var msg = doc.RootElement;
            string Get(string key) => msg.GetProperty(key).GetString()!;
            id = msg.TryGetProperty("id", out var key) ? key.GetString()! : "";
            switch (Get("action"))
            {
                case "studioPanel": await OpenStudioPanel(id, Get("session")); break;
                case "guestView":
                    if (System.Text.RegularExpressions.Regex.IsMatch(id, @"\A[a-f0-9]{32}\z"))
                        Process.Start(new ProcessStartInfo("https://vdo.ninja/?view=" + id + "&cleanoutput") { UseShellExecute = true });
                    break;
                case "replayOpen": await OpenReplaySlot(id, Get("backend")); break;
                case "replayBatch":
                    var ids=msg.GetProperty("ids");
                    if (ids.ValueKind==JsonValueKind.Array && ids.GetArrayLength() is 2 or 3)
                        await EncodeReplayBatch(ids.EnumerateArray().Select(v=>v.GetString()??"").ToArray(),
                            msg.GetProperty("key").GetBoolean());
                    break;
                case "replayEncode": await EncodeReplayFrame(id,msg.GetProperty("key").GetBoolean()); break;
                case "replayClose": StopReplaySlot(id); break;
                case "diskReplayBusy": diskReplayBusy = id == "busy"; break;
                case "info": Info(); break;
                case "checkSharing": await CheckTextureSharing(); break;
                case "hardwareScan": await ScanHardware(); break;
                case "hardwareOpen": await OpenHardware(id, msg); break;
                case "hardwareStop": CloseHardware(id); break;
                case "systemLoad": await SampleSystem(); break;
                case "receiveSrt": await ReceiveSrt(msg); break;
                case "stopSrt": StopReceiver(); break;
                case "credential":
                    {
                        var op = msg.TryGetProperty("op", out var opEl) ? opEl.GetString() : "";
                        try { Send(Credentials.Handle(id, op!, msg)); }
                        catch { Send(new { type = "credential", id, op, ok = false, reason = "failed" }); }
                        break;
                    }
                case "select": await StartOutput(audience, id); break;
                case "close": StopOutput(audience); break;
                case "selectSecond": await StartOutput(second, id); break;
                case "closeSecond": StopOutput(second); break;
                case "selectStage": await StartOutput(stage, id); break;
                case "closeStage": StopOutput(stage); break;
                case "probe":
                    if (!probing)
                    {
                        var fps = msg.GetProperty("fps").GetInt32();
                        if (encoder == null)
                        {
                            Send(new { type = "profiles", available = Array.Empty<string>(), rates = new Dictionary<string, double>(), fps });
                            break;
                        }
                        probing = true;
                        try
                        {
                            var rates = await EncoderProfiles.BenchmarkAsync(encoder, fps);
                            if (!shuttingDown) Send(new { type = "profiles", available = rates.Keys, rates, fps });
                        }
                        catch
                        {
                            if (!shuttingDown) Send(new { type = "profiles", available = Array.Empty<string>(), rates = new Dictionary<string, double>(), fps });
                        }
                        finally { probing = false; }
                    }
                    break;
                case "recoverRecording": await RecoverRecording(); break;
                case "syncMp4": await ExportWithAudioClock(); break;
                case "mp4":
                    await ExportMp4();
                    break;
                case "chooseFolder":
                    if (sinks.Keys.Any(IsRecording) || finishingRecordings > 0 || exporting || recovering)
                    {
                        Send(new { type = "notice", text = "Finish active recording or export before changing the recording folder." });
                        break;
                    }
                    using (var picker = new FolderBrowserDialog { InitialDirectory = media, Description = "Select a local recording folder", UseDescriptionForTitle = true })
                    {
                        if (picker.ShowDialog(this) == DialogResult.OK)
                        {
                            var path = picker.SelectedPath;
                            if (new Uri(path).IsUnc)
                            {
                                Send(new { type = "notice", text = "Choose a local drive for recordings." });
                                break;
                            }
                            var drive = new DriveInfo(Path.GetPathRoot(path)!);
                            if (drive.DriveType is not (DriveType.Fixed or DriveType.Removable))
                            {
                                Send(new { type = "notice", text = "Choose a local drive for recordings." });
                                break;
                            }
                            var probeFile = Path.Combine(path, ".omegacast-write-" + Guid.NewGuid().ToString("N"));
                            try
                            {
                                File.WriteAllText(probeFile, "");
                                File.Delete(probeFile);
                            }
                            catch (Exception ex) when (ex is UnauthorizedAccessException or IOException)
                            {
                                Send(new { type = "notice", text = "That folder is not writable. Choose another local folder." });
                                break;
                            }
                            Registry.SetValue(@"HKEY_CURRENT_USER\Software\OmegaCast", "RecordingFolder", path);
                            media = path;
                            Info();
                            Send(new { type = "notice", text = "Recording folder updated." });
                        }
                    }
                    break;
                case "folder": Process.Start(new ProcessStartInfo(media) { UseShellExecute = true }); break;
                case "picture": PublishPicture(id, msg); break;
                case "start":
                    if (sinks.ContainsKey(id)) return;
                    var sink = new Sink();
                    if (!IsSink(id)) throw new ArgumentException("Unknown output slot.");
                    if (msg.TryGetProperty("pipeline", out var pipeline) && pipeline.ValueKind == JsonValueKind.True)
                    {
                        sinks.Add(id, sink);
                        StartPipeline(id, sink, msg);
                        break;
                    }
                    if (IsRecording(id))
                    {
                        if (FreeSpace() < 512L * 1024 * 1024) { Send(new { type = "failed", id }); Send(new { type = "lowSpace" }); break; }
                        if (id == "record" && msg.TryGetProperty("segment", out var duration) && duration.GetInt32() > 0)
                        {
                            StartSegments(sink, duration.GetInt32());
                            OfferRecordingBuffer(sink, msg);
                            Send(new { type = "ready", id });
                            break;
                        }
                        var directRecording = id == "record" && msg.TryGetProperty("direct", out var direct) && direct.ValueKind == JsonValueKind.True;
                        var extension = directRecording ? "mkv" : "webm";
                        sink.FileName = Path.Combine(media, $"Cast-{id}-{DateTime.Now:yyyyMMdd-HHmmss-fff}.{extension}");
                        sink.Stream = new FileStream(sink.FileName, FileMode.CreateNew, FileAccess.Write, FileShare.Read, 65536, true);
                    }
                    else
                    {
                        var srt = id == "3" && msg.TryGetProperty("srt", out var endpoint) && endpoint.ValueKind == JsonValueKind.Object;
                        var url = srt ? SrtEndpoint(msg.GetProperty("srt")) : Get("url");
                        if (encoder == null || !Uri.TryCreate(url, UriKind.Absolute, out var u) || (!srt && u.Scheme is not ("rtmp" or "rtmps")) || string.IsNullOrEmpty(u.Host)) throw new ArgumentException("Invalid stream endpoint or missing encoder.");
                        var rate = Math.Clamp(msg.GetProperty("rate").GetInt32(), 500, 30000);
                        var codec = Get("codec");
                        var start = new ProcessStartInfo(encoder) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true };
                        foreach (var arg in new[] { "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-fflags", "+genpts", "-analyzeduration", "1000000", "-probesize", "2097152", "-f", "webm", "-i", "pipe:0" }) start.ArgumentList.Add(arg);
                        var videoOptions = codec == "direct" ? new[] { "-c:v", "copy" } : EncoderProfiles.Video(codec, msg.GetProperty("fps").GetInt32(), rate);
                        foreach (var arg in videoOptions) start.ArgumentList.Add(arg);
                        foreach (var arg in new[] { "-af", EncoderProfiles.AudioFilter(StreamDelay(msg), false), "-c:a", "aac", "-ar", "48000", "-b:a", "160k", "-f", srt ? "mpegts" : "flv", url }) start.ArgumentList.Add(arg);
                        var proc = sink.Proc = Process.Start(start)!;
                        WatchEncoder(proc, id, sink);
                        CaptureStderrTail(proc, sink);
                        proc.BeginOutputReadLine(); proc.BeginErrorReadLine();
                        sink.Stream = proc.StandardInput.BaseStream;
                        proc.Exited += (_, _) => { if (!IsDisposed) BeginInvoke(() => { if (sinks.GetValueOrDefault(id) == sink) Fail(id); }); };
                        sinks.Add(id, sink); proc.EnableRaisingEvents = true;
                    }
                    sinks.TryAdd(id, sink);
                    if (id == "record") OfferRecordingBuffer(sink, msg);
                    Send(new { type = "ready", id }); break;
                case "chunk":
                    if (!sinks.TryGetValue(id, out var output)) return;
                    if (IsRecording(id) && Environment.TickCount64 >= diskCheck)
                    {
                        diskCheck = Environment.TickCount64 + 5000;
                        if (FreeSpace() < 512L * 1024 * 1024) Send(new { type = "lowSpace" });
                    }
                    if (output.Writing) throw new InvalidOperationException();
                    output.Writing = true;
                    ReadOnlyMemory<byte> bytes;
                    if (msg.TryGetProperty("length", out var length))
                    {
                        var count = length.GetInt32();
                        if (output.Transfer == null || count <= 0 || count > TransferCapacity ||
                            msg.GetProperty("session").GetInt32() != output.Session) throw new InvalidDataException();
                        // Snapshot the shared bytes before awaiting disk I/O. Only the
                        // matching acknowledgement lets the producer reuse this slot.
                        var copy = output.Scratch ??= new byte[TransferCapacity];
                        System.Runtime.InteropServices.Marshal.Copy(output.Transfer.Buffer, copy, 0, count);
                        bytes = copy.AsMemory(0, count);
                    }
                    else bytes = msg.GetProperty("data").GetBytesFromBase64();
                    try
                    {
                        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(15));
                        await output.Stream.WriteAsync(bytes, timeout.Token);
                        if (output.Video != null) await output.Stream.FlushAsync(timeout.Token);
                    }
                    catch { if (sinks.GetValueOrDefault(id) == output) Fail(id); return; }
                    output.Writing = false;
                    if (sinks.GetValueOrDefault(id) == output) Send(new { type = "ack", id });
                    break;
                case "stop":
                    if (sinks.Remove(id, out var done))
                    {
                        bool recording = IsRecording(id);
                        if (recording) finishingRecordings++;
                        try
                        {
                            if (done.Video != null) { await FinishPipeline(id, done); break; }
                            bool emptyRecording = done.FileName != null && done.Stream.Position == 0;
                            done.Transfer?.Dispose();
                            done.Stream.Close();
                            if (emptyRecording)
                            {
                                try { File.Delete(done.FileName!); } catch { }
                                Send(new { type = "failed", id });
                                break;
                            }
                            if (done.Proc is Process p)
                            {
                                bool ended = await Task.Run(() => p.WaitForExit(done.Segments == null ? 5000 : 30000));
                                if (!ended && !p.HasExited) p.Kill();
                                bool incomplete = done.Segments != null && (!ended || p.ExitCode != 0 ||
                                    !Directory.EnumerateFiles(done.Segments, "Program-*.mkv").Any());
                                p.Dispose();
                                done.Proc = null;
                                if (incomplete) { Send(new { type = "failed", id }); break; }
                            }
                            if (id == "record" && done.FileName != null) recent = done.FileName;
                            if (done.FileName != null && encoder != null)
                            {
                                var srcSize = new FileInfo(done.FileName).Length;
                                if (FreeSpace() < srcSize + 256L * 1024 * 1024)
                                {
                                    Send(new { type = "remuxFailed", detail = "Not enough free space to remux MKV. Original recording retained." });
                                }
                                else
                                {
                                    var targetFile = Path.ChangeExtension(done.FileName, done.FileName.EndsWith(".mkv", StringComparison.Ordinal) ? "indexed.mkv" : "mkv");
                                    var convert = new ProcessStartInfo(encoder) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = true };
                                    foreach (var a in new[] { "-nostdin", "-n", "-i", done.FileName, "-c", "copy", targetFile }) convert.ArgumentList.Add(a);
                                    string? lastErr = null;
                                    using var job = Process.Start(convert)!;
                                    job.ErrorDataReceived += (_, err) => { if (!string.IsNullOrWhiteSpace(err.Data)) lastErr = SanitizeErrorText(err.Data); };
                                    job.BeginErrorReadLine();
                                    TrackJob(job);
                                    try
                                    {
                                        using var limit = new CancellationTokenSource(TimeSpan.FromMinutes(15));
                                        await job.WaitForExitAsync(limit.Token);
                                        if (job.ExitCode != 0)
                                            Send(new { type = "remuxFailed", detail = string.IsNullOrWhiteSpace(lastErr) ? "MKV remux failed. Original recording retained." : "MKV remux failed: " + lastErr });
                                    }
                                    catch (OperationCanceledException)
                                    {
                                        try { if (!job.HasExited) job.Kill(); } catch { }
                                        Send(new { type = "remuxFailed", detail = "MKV remux timed out. Original recording retained." });
                                    }
                                    finally { UntrackJob(job); }
                                }
                            }
                        }
                        catch
                        {
                            done.Abort();
                            Send(new { type = "failed", id });
                            break;
                        }
                        finally { if (recording) finishingRecordings--; }
                    }
                    Send(new { type = "stopped", id }); break;
            }
        }
        catch { if (IsSink(id)) Fail(id); else Send(new { type = "notice", text = "Could not complete operation. Check your settings and folder permissions." }); }
    }
    static bool IsSink(string id) => IsRecording(id) || id is "0" or "1" or "2" or "3";
    void Fail(string id) { if (sinks.Remove(id, out var item)) item.Abort(); Send(new { type = "failed", id }); }
    sealed class Sink
    {
        public Stream Stream = Stream.Null;
        public CoreWebView2SharedBuffer? Transfer;
        public int Session;
        public byte[]? Scratch;
        public bool Writing;
        public NativeVideo? Video;
        public CoreWebView2SharedBuffer? Pictures;
        public Task? Writer;
        public string? EncodedFile;
        public Process? Proc;
        public string? FileName;
        public string? Segments;
        public string? LastError;
        public void Abort()
        {
            try { Proc?.Kill(); } catch { }
            // A broken pipe must not prevent the remaining handles being released.
            foreach (var resource in new IDisposable?[] { Video, Pictures, Transfer, Stream, Proc })
                try { resource?.Dispose(); }
                catch (Exception e) { Trace.TraceWarning("Output cleanup failed: " + e.GetType().Name); }
        }
    }
}
