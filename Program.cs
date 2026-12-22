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
    string? encoder;
    string? recent;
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
            try
            {
                var saved = Registry.GetValue(@"HKEY_CURRENT_USER\Software\OmegaCast", "RecordingFolder", null) as string;
                if (!string.IsNullOrWhiteSpace(saved) && Path.IsPathFullyQualified(saved) && Directory.Exists(saved)) media = saved;
                Directory.CreateDirectory(media);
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
                        (CoreWebView2ProcessFailedKind.RenderProcessExited or CoreWebView2ProcessFailedKind.BrowserProcessExited)) return;
                    recoveringStudio = true;
                    diskReplayBusy = false;
                    StopReplaySlots();
                    // Keep native black windows covering the outputs until the operator is ready.
                    foreach (var port in new[] { audience, second, stage })
                        if (port.Frames != null)
                            try { System.Runtime.InteropServices.Marshal.WriteInt32(port.Frames.Buffer, 36, 3); }
                            catch (Exception) { /* The native watchdog also runs if WebView2 is gone. */ }
                    foreach (var item in sinks.Values) item.Abort();
                    sinks.Clear();
                    StopReceiver(); StopHardware();
                    var reload = args.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited;
                    BeginInvoke(() =>
                    {
                        if (shuttingDown) return;
                        MessageBox.Show(this, "Studio rendering stopped. Streaming and recording were interrupted. " +
                            "Engage hardware blackout before continuing. Closing output windows can expose the desktop. " +
                            (reload ? "Press OK to reload the last saved project off air." : "Press OK to close, then restart Omega Cast."),
                            "Omega Cast · Recovery", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                        StopDisplays();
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
            if ((exporting || recovering || finishingRecordings > 0) && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                MessageBox.Show(this, "Wait for recording finalization or export to complete before closing.", "Omega Cast");
                return;
            }
            if (diskReplayBusy && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                Send(new { type = "finishDiskReplay" });
                MessageBox.Show(this, "Full HD replay is finishing. Wait for the HD saving indicator to clear, then close Studio again.",
                    "Omega Cast · Replay", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }
            if ((sinks.Count > 0 || hardware.Count > 0 || DisplayActive) && MessageBox.Show("Stop active outputs and exit? Stop recording first to finalize files.", "Omega Cast", MessageBoxButtons.YesNo) != DialogResult.Yes) { e.Cancel = true; return; }
            SystemEvents.DisplaySettingsChanged -= DisplaysChanged;
            foreach (var sink in sinks.Values) sink.Abort();
            StopReplaySlots();
            shuttingDown = true; if (!sampling) load?.Dispose(); StopReceiver(); StopHardware(); StopDisplays();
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
            FormBorderStyle = core.ContainsFullScreenElement ? FormBorderStyle.None : FormBorderStyle.Sizable;
            WindowState = FormWindowState.Maximized;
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
        foreach (var port in new[] { audience, second, stage })
            if (port?.Child != null && Target(port) == null)
                StopOutput(port, "Keep the operator on a separate display.");
    }
    void Send(object data) { if (!recoveringStudio && !IsDisposed && !Disposing && view.CoreWebView2 != null) view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(data)); }
    long FreeSpace() { try { return new DriveInfo(Path.GetPathRoot(media)!).AvailableFreeSpace; } catch (IOException) { return 0; } }
    long diskCheck;
    void Info() => Send(new
    {
        type = "info",
        encoder = encoder != null,
        engine = File.Exists(Path.Combine(AppContext.BaseDirectory, "OmegaRenderer.exe")),
        replayNative = File.Exists(Path.Combine(AppContext.BaseDirectory, "OmegaReplay.dll")),
        folder = media,
        free = FreeSpace(),
        screens = Screen.AllScreens.Where(s => s.DeviceName != Screen.FromControl(this).DeviceName).Select(s => new { id = s.DeviceName, w = s.Bounds.Width, h = s.Bounds.Height })
    });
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
                    try { Send(Credentials.Handle(id, Get("op"), msg)); }
                    catch { Send(new { type = "credential", id, ok = false }); }
                    break;
                case "select": await StartOutput(audience, id); break;
                case "close": StopOutput(audience); break;
                case "selectSecond": await StartOutput(second, id); break;
                case "closeSecond": StopOutput(second); break;
                case "selectStage": await StartOutput(stage, id); break;
                case "closeStage": StopOutput(stage); break;
                case "probe":
                    if (encoder != null && !probing)
                    {
                        probing = true;
                        try
                        {
                            var fps=msg.GetProperty("fps").GetInt32();
                            var rates = await EncoderProfiles.BenchmarkAsync(encoder, fps);
                            if (!shuttingDown) Send(new { type = "profiles", available=rates.Keys, rates, fps });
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
                    if (sinks.Keys.Any(IsRecording)) return;
                    using (var picker = new FolderBrowserDialog { InitialDirectory = media, Description = "Select a local recording folder", UseDescriptionForTitle = true })
                    {
                        if (picker.ShowDialog(this) == DialogResult.OK)
                        {
                            var path = picker.SelectedPath;
                            var drive = new DriveInfo(Path.GetPathRoot(path)!);
                            if (drive.DriveType is not (DriveType.Fixed or DriveType.Removable))
                            {
                                Send(new { type = "notice", text = "Choose a local drive for recordings." });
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
                                var convert = new ProcessStartInfo(encoder) { UseShellExecute = false, CreateNoWindow = true };
                                foreach (var a in new[] { "-nostdin", "-n", "-i", done.FileName, "-c", "copy", Path.ChangeExtension(done.FileName, done.FileName.EndsWith(".mkv", StringComparison.Ordinal) ? "indexed.mkv" : "mkv") }) convert.ArgumentList.Add(a);
                                using var job = Process.Start(convert)!;
                                await job.WaitForExitAsync();
                                if (job.ExitCode != 0) Send(new { type = "remuxFailed" });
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
