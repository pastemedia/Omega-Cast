using System.Runtime.InteropServices;

// Windows PDH uses English counter names even on localized installations.
// Report whole-machine CPU and busiest GPU engine, not percent of the app.
sealed class SystemLoad : IDisposable
{
    const uint FormatDouble = 0x200;
    const uint MoreData = 0x800007D2;
    [StructLayout(LayoutKind.Sequential)]
    struct Value { public uint Status; public double Number; }
    [StructLayout(LayoutKind.Sequential)]
    struct Item { public IntPtr Name; public Value Data; }
    [DllImport("pdh.dll")] static extern uint PdhOpenQueryW(IntPtr source, nuint data, out IntPtr query);
    [DllImport("pdh.dll", CharSet=CharSet.Unicode, ExactSpelling=true)]
    static extern uint PdhAddEnglishCounterW(IntPtr query, string path, nuint data, out IntPtr counter);
    [DllImport("pdh.dll")] static extern uint PdhCollectQueryData(IntPtr query);
    [DllImport("pdh.dll")] static extern uint PdhGetFormattedCounterValue(IntPtr counter, uint format, IntPtr type, out Value value);
    [DllImport("pdh.dll")] static extern uint PdhGetFormattedCounterArrayW(IntPtr counter, uint format, ref uint size, out uint count, IntPtr items);
    [DllImport("pdh.dll")] static extern uint PdhCloseQuery(IntPtr query);
    IntPtr query, cpu, gpu, memory;
    public SystemLoad()
    {
        if (PdhOpenQueryW(IntPtr.Zero, 0, out query) != 0) { query = IntPtr.Zero; return; }
        if (PdhAddEnglishCounterW(query, @"\Processor(_Total)\% Processor Time", 0, out cpu) != 0) cpu = IntPtr.Zero;
        if (PdhAddEnglishCounterW(query, @"\Memory\Available MBytes", 0, out memory) != 0) memory = IntPtr.Zero;
        if (PdhAddEnglishCounterW(query, @"\GPU Engine(*)\Utilization Percentage", 0, out gpu) != 0) gpu = IntPtr.Zero;
    }
    double? GpuPeak()
    {
        if (gpu == IntPtr.Zero) return null;
        uint size = 0;
        var status = PdhGetFormattedCounterArrayW(gpu, FormatDouble, ref size, out _, IntPtr.Zero);
        if (status != MoreData || size == 0 || size > 16 * 1024 * 1024) return null;
        var stride = Marshal.SizeOf<Item>();
        for (int attempt = 0; attempt < 3; attempt++)
        {
            if (size == 0 || size > 16 * 1024 * 1024) return null;
            var ptr = Marshal.AllocHGlobal((int)size);
            try
            {
                status = PdhGetFormattedCounterArrayW(gpu, FormatDouble, ref size, out var count, ptr);
                if (status == MoreData) continue;
                if (status != 0 || count > size / stride) return null;
                var engines = new Dictionary<string, double>();
                for (int i = 0; i < count; ++i)
                {
                    var item = Marshal.PtrToStructure<Item>(ptr + i * stride);
                    if (item.Data.Status > 1 || !double.IsFinite(item.Data.Number)) continue;
                    var name = Marshal.PtrToStringUni(item.Name) ?? "";
                    var index = name.IndexOf("luid_", StringComparison.OrdinalIgnoreCase);
                    if (index < 0) continue;
                    var engine = name[index..];
                    engines[engine] = engines.GetValueOrDefault(engine) + item.Data.Number;
                }
                return engines.Count == 0 ? null : Math.Round(Math.Clamp(engines.Values.Max(), 0, 100));
            }
            finally { Marshal.FreeHGlobal(ptr); }
        }
        return null;
    }
    public object Read()
    {
        double? processor = null, peak = null, availableMiB = null;
        if (query != IntPtr.Zero && PdhCollectQueryData(query) == 0)
        {
            if (cpu != IntPtr.Zero && PdhGetFormattedCounterValue(cpu,FormatDouble,IntPtr.Zero,out var v)==0 && v.Status<=1 && double.IsFinite(v.Number))
                processor = Math.Round(v.Number);
            if (memory != IntPtr.Zero && PdhGetFormattedCounterValue(memory,FormatDouble,IntPtr.Zero,out var m)==0 &&
                m.Status<=1 && double.IsFinite(m.Number) && m.Number>=0)
                availableMiB = Math.Round(m.Number);
            peak = GpuPeak();
        }
        return new { type="systemLoad", processor, peak, availableMiB };
    }
    public void Dispose()
    {
        var handle = Interlocked.Exchange(ref query, IntPtr.Zero);
        if (handle != IntPtr.Zero && PdhCloseQuery(handle) != 0)
            System.Diagnostics.Trace.TraceWarning("Could not close the performance query.");
    }
}

sealed partial class Studio
{
    SystemLoad? load;
    bool sampling;
    async Task SampleSystem()
    {
        if (sampling || shuttingDown) return;
        sampling = true;
        try
        {
            var sample = await Task.Run(() => (load ??= new SystemLoad()).Read());
            if (!shuttingDown) Send(sample);
        }
        finally
        {
            sampling = false;
            if (shuttingDown) load?.Dispose();
        }
    }
}
