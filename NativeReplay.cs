using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;

sealed partial class Studio
{
    const int ReplayBytes = 1920 * 1080 * 4;
    [DefaultDllImportSearchPaths(DllImportSearchPath.ApplicationDirectory | DllImportSearchPath.System32)]
    [DllImport("OmegaReplay.dll", ExactSpelling = true)]
    static extern IntPtr ReplayCreate();
    [DefaultDllImportSearchPaths(DllImportSearchPath.ApplicationDirectory | DllImportSearchPath.System32)]
    [DllImport("OmegaReplay.dll", ExactSpelling = true)]
    static extern void ReplayClose(IntPtr handle);
    [DefaultDllImportSearchPaths(DllImportSearchPath.ApplicationDirectory | DllImportSearchPath.System32)]
    [DllImport("OmegaReplay.dll", ExactSpelling = true)]
    static extern int ReplayPicture(IntPtr handle, IntPtr pixels, int capacity, int key);

    // One in-flight frame per angle. Keep the mapping and codec alive until
    // the last worker returns, including during WebView process recovery.
    sealed class ReplaySlot(CoreWebView2SharedBuffer buffer, IntPtr codec) : IDisposable
    {
        public readonly CoreWebView2SharedBuffer Buffer = buffer;
        public readonly IntPtr Codec = codec;
        public GpuReplay? GPU;
        public bool Busy, Closing;
        public void Dispose() { GPU?.Dispose(); if (Codec!=IntPtr.Zero) ReplayClose(Codec); Buffer.Dispose(); }
    }
    readonly Dictionary<string, ReplaySlot> replaySlots = new();
    void StopReplaySlot(string id, bool force = false)
    {
        if (!replaySlots.Remove(id, out var slot)) return;
        slot.Closing = true;
        if (force && slot.GPU != null) slot.GPU.Stop();
        if (!slot.Busy) slot.Dispose();
    }
    void StopReplaySlots(bool force = false)
    {
        foreach (var id in replaySlots.Keys.ToArray()) StopReplaySlot(id, force);
    }
    async Task OpenReplaySlot(string id, string backend)
    {
        bool gpu = backend != "cpu";
        try
        {
            if (!Guid.TryParseExact(id, "D", out _) || replaySlots.ContainsKey(id) || replaySlots.Count >= 3)
                throw new InvalidOperationException("Replay slot unavailable");
            if (!gpu && !File.Exists(Path.Combine(AppContext.BaseDirectory, "OmegaReplay.dll")))
                throw new FileNotFoundException("OmegaReplay.dll is missing from the installation folder.");
            if (gpu && encoder == null)
                throw new FileNotFoundException("ffmpeg.exe is missing from the installation folder.");
            var core = view.CoreWebView2;
            var buffer = core.Environment.CreateSharedBuffer(ReplayBytes);
            try
            {
                var codec = gpu ? IntPtr.Zero : ReplayCreate();
                if (!gpu && codec == IntPtr.Zero) throw new InvalidOperationException("Could not initialize software replay codec.");
                replaySlots.Add(id, new ReplaySlot(buffer, codec));
            }
            catch { buffer.Dispose(); throw; }
            if (gpu)
            {
                var slot = replaySlots[id];
                slot.Busy = true;
                try
                {
                    var path = encoder!;
                    slot.GPU = await Task.Run(() => new GpuReplay(path, backend));
                }
                finally
                {
                    slot.Busy = false;
                    if (slot.Closing) slot.Dispose();
                }
                if (slot.Closing) return;
            }
            core.PostSharedBufferToScript(buffer, CoreWebView2SharedBufferAccess.ReadWrite,
                System.Text.Json.JsonSerializer.Serialize(new { role = "replay", id, config = replaySlots[id].GPU?.Configuration }));
        }
        catch (Exception ex)
        {
            StopReplaySlot(id);
            string reason = ex switch
            {
                FileNotFoundException fnf => fnf.Message,
                DllNotFoundException => "OmegaReplay.dll could not be loaded.",
                InvalidDataException => "Unsupported encoder output",
                _ => string.IsNullOrWhiteSpace(ex.Message) ? "Device startup failed" : ex.Message
            };
            Send(new { type = "replayPacket", id, bytes = 0, reason });
        }
    }
    async Task EncodeReplayBatch(string[] ids,bool key)
    {
        // Validate the whole group on the UI thread before starting workers.
        if (ids.Distinct().Count()!=ids.Length ||
            ids.Any(id=>!replaySlots.TryGetValue(id,out var slot) || slot.Busy || slot.Closing))
        {
            foreach (var id in ids.Distinct())
                Send(new {type="replayPacket",id,bytes=0,reason="Replay group unavailable"});
            return;
        }
        await Task.WhenAll(ids.Select(id=>EncodeReplayFrame(id,key)));
    }
    async Task EncodeReplayFrame(string id, bool key)
    {
        if (!replaySlots.TryGetValue(id,out var slot) || slot.Busy) return;
        slot.Busy=true;
        int bytes=0;
        try
        {
            var memory=slot.Buffer.Buffer;
            bytes=await Task.Run(()=>slot.GPU?.Encode(memory) ?? ReplayPicture(slot.Codec,memory,ReplayBytes,key?1:0));
        }
        catch { bytes=0; }
        finally
        {
            slot.Busy=false;
            if (slot.Closing) slot.Dispose();
        }
        if (!slot.Closing) Send(new {type="replayPacket",id,bytes});
    }
}
