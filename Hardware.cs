using Microsoft.Web.WebView2.Core;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;

sealed partial class Studio
{
    static readonly string[] ScanFailure = ["Scan failed. Check driver installation."];
    static readonly string[] MissingWorker = ["OmegaHardware.exe is missing from the installation folder."];
    sealed class HardwareRoute(Process child, CoreWebView2SharedBuffer buffer)
    {
        public readonly Process Child = child;
        public readonly CoreWebView2SharedBuffer Buffer = buffer;
    }
    readonly Dictionary<string, HardwareRoute> hardware = new();
    readonly HashSet<string> endpoints = new();
    Process? scanner;
    static readonly string WorkerPath = Path.Combine(AppContext.BaseDirectory, "OmegaHardware.exe");
    static ProcessStartInfo Worker() => new(WorkerPath)
    {
        UseShellExecute = false, CreateNoWindow = true,
        RedirectStandardOutput = true, StandardOutputEncoding = Encoding.UTF8
    };

    async Task ScanHardware()
    {
        if (scanner != null) return;
        if (!File.Exists(WorkerPath))
        {
            Send(new { type = "hardwareList", lines = MissingWorker });
            return;
        }
        var start = Worker();
        start.ArgumentList.Add("scan");
        using var process = new Process { StartInfo = start };
        scanner = process;
        try
        {
            process.Start();
            var read = process.StandardOutput.ReadToEndAsync();
            await process.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(12));
            if (process.ExitCode != 0) throw new IOException();
            var lines = (await read).Split('\n', StringSplitOptions.RemoveEmptyEntries)
                .Select(s => s.TrimEnd('\r')).Where(s => s.Length <= 520).Distinct().ToArray();
            if (scanner != process) return;
            endpoints.Clear();
            foreach (var line in lines) endpoints.Add(line);
            Send(new { type = "hardwareList", lines });
        }
        catch
        {
            try { process.Kill(); } catch { }
            if (scanner == process) Send(new { type = "hardwareList", lines = ScanFailure });
        }
        finally { if (scanner == process) scanner = null; }
    }
    async Task OpenHardware(string id, JsonElement msg)
    {
        if (hardware.ContainsKey(id)) return;
        if (!File.Exists(WorkerPath))
        {
            Send(new { type = "hardwareClosed", id, message = "OmegaHardware.exe is missing from the installation folder." });
            return;
        }
        Process? owner = null;
        try
        {
            var name = msg.GetProperty("name").GetString() ?? "";
            int fps = msg.GetProperty("fps").GetInt32();
            if (id is not ("ndiIn" or "ndiOut" or "sdiIn" or "sdiOut") ||
                fps is not (25 or 29 or 30 or 50 or 59 or 60) ||
                (id == "ndiOut" ? name != "" : !endpoints.Contains((id == "ndiIn" ? "NDI\t" : "SDI\t") + name)))
                throw new ArgumentException("Invalid hardware route, frame rate or device.");
            var core = view.CoreWebView2;
            var buffer = core.Environment.CreateSharedBuffer(64 + 1920 * 1080 * 4 + 32768 * 2 * sizeof(float));
            var child = owner = new Process { StartInfo = Worker() };
            var route = new HardwareRoute(child, buffer);
            hardware.Add(id, route);
            var handle = buffer.FileMappingHandle;
            foreach (var arg in new[] { Environment.ProcessId.ToString(System.Globalization.CultureInfo.InvariantCulture), handle.DangerousGetHandle().ToInt64().ToString(System.Globalization.CultureInfo.InvariantCulture), id, name, fps.ToString(System.Globalization.CultureInfo.InvariantCulture) })
                child.StartInfo.ArgumentList.Add(arg);
            child.Start();
            var line = await child.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(12));
            GC.KeepAlive(handle);
            if (hardware.GetValueOrDefault(id) != route) return;
            if (line != "READY") { CloseHardware(id, line ?? "Hardware failed to start"); return; }
            core.PostSharedBufferToScript(buffer, CoreWebView2SharedBufferAccess.ReadWrite,
                JsonSerializer.Serialize(new { role = "hardware", id }));
            await child.WaitForExitAsync();
            if (hardware.GetValueOrDefault(id) == route)
                CloseHardware(id, await child.StandardOutput.ReadLineAsync() ?? "Hardware disconnected");
        }
        catch
        {
            if (hardware.TryGetValue(id, out var current) && current.Child == owner)
                CloseHardware(id, "Could not open device. Check runtime and driver.");
            else if (owner == null) Send(new { type = "hardwareClosed", id, message = "Scan again and select an available device." });
        }
    }
    void CloseHardware(string id, string? message = null, bool sync = false)
    {
        if (!hardware.Remove(id, out var route)) return;
        Marshal.WriteInt32(route.Buffer.Buffer, 4, 1);
        route.Buffer.Dispose();
        if (sync)
        {
            using var child = route.Child;
            try { if (!child.WaitForExit(1500)) child.Kill(); } catch (InvalidOperationException) { } catch (System.ComponentModel.Win32Exception) { }
        }
        else _ = Task.Run(() =>
        {
            using var child = route.Child;
            try { if (!child.WaitForExit(2000)) child.Kill(); } catch (InvalidOperationException) { }
        });
        if (!shuttingDown) Send(new { type = "hardwareClosed", id, message });
    }
    void StopHardware(bool sync = false)
    {
        try { scanner?.Kill(); } catch (InvalidOperationException) { }
        scanner = null;
        foreach (var id in hardware.Keys.ToArray()) CloseHardware(id, null, sync);
    }
}
