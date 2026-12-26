using Microsoft.Web.WebView2.Core;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;

sealed partial class Studio
{
    const int HeaderBytes = 64;
    const int SharedSize = HeaderBytes + 4096 * 4096 * 4;
    sealed class DisplayPort(string role)
    {
        public readonly string Role = role;
        public Process? Child;
        public CoreWebView2SharedBuffer? Frames;
        public int Session;
        public string? Device;
    }
    readonly DisplayPort audience = new("audience"), second = new("second"), stage = new("stage");
    bool DisplayActive => audience.Child != null || second.Child != null || stage.Child != null;
    Screen? Target(DisplayPort port) => Screen.AllScreens.FirstOrDefault(s =>
        s.DeviceName == port.Device && s.DeviceName != Screen.FromControl(this).DeviceName);
    void StopDisplays(string? message = null, bool sync = false)
    {
        if (audience.Child != null) StopOutput(audience, message, sync);
        if (second.Child != null) StopOutput(second, message, sync);
        if (stage.Child != null) StopOutput(stage, message, sync);
    }
    bool shuttingDown;

    // Only the child process duplicates this handle. No named global mapping
    // or listening socket is accessible to unrelated desktop applications.
    async Task StartOutput(DisplayPort port, string device)
    {
        if (port.Child != null) return;
        var occupied = new[] { audience, second, stage }.Any(p => p != port && p.Device == device);
        port.Device = device;
        if (occupied || Target(port) is not Screen screen) { port.Device = null; Send(new { type = "selected", role = port.Role, ok = false }); return; }
        foreach (var panel in toolPanels.Values) KeepPanelOffOutputs(panel);
        var session = ++port.Session;
        try
        {
            var core = view.CoreWebView2;
            port.Frames = core.Environment.CreateSharedBuffer(SharedSize);
            Marshal.WriteInt32(port.Frames.Buffer, 12, 1); // start black
            var start = new ProcessStartInfo(Path.Combine(AppContext.BaseDirectory, "OmegaRenderer.exe"))
            {
                CreateNoWindow = true,
                UseShellExecute = false,
                RedirectStandardOutput = true
            };
            start.ArgumentList.Add(Environment.ProcessId.ToString(System.Globalization.CultureInfo.InvariantCulture));
            var handle = port.Frames.FileMappingHandle;
            start.ArgumentList.Add(handle.DangerousGetHandle().ToInt64().ToString(System.Globalization.CultureInfo.InvariantCulture));
            start.ArgumentList.Add(screen.DeviceName);
            if (port == stage) start.ArgumentList.Add("--stage");
            if (port == second) start.ArgumentList.Add("--second");
            var child = Process.Start(start) ?? throw new IOException();
            port.Child = child;
            child.Exited += (_, _) =>
            {
                if (!shuttingDown && IsHandleCreated) BeginInvoke(() =>
                {
                    if (port.Child == child) StopOutput(port, "Renderer exited. Check the display and GPU.");
                });
            };
            child.EnableRaisingEvents = true;
            var line = await child.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(12));
            GC.KeepAlive(handle);
            if (session != port.Session || child != port.Child) return;
            if (line == null || !line.StartsWith("READY ", StringComparison.Ordinal) || Target(port) == null) throw new IOException();
            core.PostSharedBufferToScript(port.Frames, CoreWebView2SharedBufferAccess.ReadWrite,
                JsonSerializer.Serialize(new { role = port.Role, session, backend = line.Split(' ')[1], hotkey = line.EndsWith(" 1", StringComparison.Ordinal) }));
        }
        catch { if (session == port.Session) StopOutput(port, "Unable to initialize Direct3D output."); }
    }
    void StopOutput(DisplayPort port, string? message = null, bool sync = false)
    {
        port.Session++;
        var child = port.Child;
        port.Child = null;
        port.Device = null;
        if (port.Frames != null)
        {
            Marshal.WriteInt32(port.Frames.Buffer, 20, 1);
            port.Frames.Dispose();
            port.Frames = null;
        }
        if (child != null)
        {
            if (sync)
            {
                try { if (!child.WaitForExit(1500)) child.Kill(); } catch (InvalidOperationException) { } catch (System.ComponentModel.Win32Exception) { }
                finally { child.Dispose(); }
            }
            else _ = Task.Run(() =>
            {
                try { if (!child.WaitForExit(2000)) child.Kill(); } catch (InvalidOperationException) { } finally { child.Dispose(); }
            });
        }
        if (!shuttingDown) Send(new { type = "closed", role = port.Role, message });
    }
}
