using Microsoft.Web.WebView2.Core;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;

sealed partial class Studio
{
    const int HeaderBytes = 64;
    const int SharedSize = HeaderBytes + 4096 * 4096 * 4;
    Process? renderer;
    CoreWebView2SharedBuffer? frames;
    int nextSession;
    bool shuttingDown;

    // Only the child process duplicates this handle. No named global mapping
    // or listening socket is accessible to unrelated desktop applications.
    async Task StartOutput(string device)
    {
        if (renderer != null) return;
        monitor = device;
        if (Target() is not Screen screen) { Send(new { type = "selected", ok = false }); return; }
        var session = ++nextSession;
        try
        {
            var core = view.CoreWebView2;
            frames = core.Environment.CreateSharedBuffer(SharedSize);
            Marshal.WriteInt32(frames.Buffer, 12, 1); // start black
            var start = new ProcessStartInfo(Path.Combine(AppContext.BaseDirectory, "OmegaRenderer.exe"))
            {
                CreateNoWindow = true,
                UseShellExecute = false,
                RedirectStandardOutput = true
            };
            start.ArgumentList.Add(Environment.ProcessId.ToString());
            var handle = frames.FileMappingHandle;
            start.ArgumentList.Add(handle.DangerousGetHandle().ToInt64().ToString());
            start.ArgumentList.Add(screen.DeviceName);
            var child = Process.Start(start) ?? throw new IOException();
            renderer = child;
            child.Exited += (_, _) =>
            {
                if (!shuttingDown && IsHandleCreated) BeginInvoke(() =>
                {
                    if (renderer == child) StopOutput("Renderer exited. Check the display and GPU.");
                });
            };
            child.EnableRaisingEvents = true;
            var line = await child.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(12));
            GC.KeepAlive(handle);
            if (session != nextSession || child != renderer) return;
            if (line == null || !line.StartsWith("READY ") || Target() == null) throw new IOException();
            core.PostSharedBufferToScript(frames, CoreWebView2SharedBufferAccess.ReadWrite,
                JsonSerializer.Serialize(new { session, backend = line.Split(' ')[1], hotkey = line.EndsWith(" 1") }));
        }
        catch { if (session == nextSession) StopOutput("Unable to initialize Direct3D output."); }
    }
    void StopOutput(string? message = null)
    {
        nextSession++;
        var child = renderer;
        renderer = null;
        if (frames != null)
        {
            Marshal.WriteInt32(frames.Buffer, 20, 1);
            frames.Dispose();
            frames = null;
        }
        if (child != null) _ = Task.Run(() =>
        {
            try { if (!child.WaitForExit(2000)) child.Kill(); } catch (InvalidOperationException) { } finally { child.Dispose(); }
        });
        if (!shuttingDown) Send(new { type = "closed", message });
    }
}
