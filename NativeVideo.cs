using System.Buffers.Binary;
using System.Diagnostics;
using System.IO.Pipes;

// One latest-picture slot per output. The writer owns a private front buffer
// while FFmpeg reads it, so a slow encoder cannot block the studio thread.
sealed class NativeVideo : IDisposable
{
    readonly string name = "OmegaVideo-" + Guid.NewGuid().ToString("N");
    readonly NamedPipeServerStream pipe;
    readonly CancellationTokenSource cancel = new();
    readonly object gate = new();
    readonly TaskCompletionSource first = new(TaskCreationOptions.RunContinuationsAsynchronously);
    readonly int fps;
    readonly byte[] header;
    readonly TaskCompletionSource connected = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public Task Connected => connected.Task;
    public long Skipped;

    // A streaming Matroska segment lets FFmpeg see capture timestamps even
    // when its pipe backs up. Each JPEG gets its own timestamped cluster.
    static byte[] Element(string id, params byte[] data)
    {
        if (data.Length >= 127) throw new ArgumentOutOfRangeException(nameof(data));
        return [..Convert.FromHexString(id), (byte)(128 + data.Length), ..data];
    }
    static byte[] Number(string id, int value)
    {
        byte[] data = new byte[4];
        BinaryPrimitives.WriteInt32BigEndian(data, value);
        return Element(id, data);
    }
    static byte[] Header(int width, int height, int fps)
    {
        var ebml = Element("1A45DFA3", [..Element("4282","matroska"u8.ToArray()),
            ..Element("4287",4), ..Element("4285",2)]);
        var info = Element("1549A966", [..Number("2AD7B1",1000000),
            ..Element("4D80","Omega Cast"u8.ToArray()), ..Element("5741","Omega Cast"u8.ToArray())]);
        var track = Element("AE", [..Element("D7",1), ..Element("73C5",1), ..Element("83",1),
            ..Element("86","V_MJPEG"u8.ToArray()), ..Number("23E383",1000000000 / fps),
            ..Element("E0", [..Number("B0",width), ..Number("BA",height)])]);
        return [..ebml, ..Convert.FromHexString("1853806701FFFFFFFFFFFFFF"), ..info, ..Element("1654AE6B",track)];
    }
    static void Stamp(byte[] prefix, long ms, int size)
    {
        // Four-byte EBML sizes exclude their element ID and size field.
        BinaryPrimitives.WriteInt32BigEndian(prefix.AsSpan(4), 0x10000000 | (19 + size));
        BinaryPrimitives.WriteInt64BigEndian(prefix.AsSpan(10), ms);
        BinaryPrimitives.WriteInt32BigEndian(prefix.AsSpan(19), 0x10000000 | (4 + size));
    }
    readonly Stopwatch clock = new();
    byte[] next;
    bool pending;
    volatile bool ending;
    public long Sent, Repeated, Replaced;
    int length;
    long lastUpdate;
    public const int Size = 4 * 1024 * 1024;
    public NativeVideo(int width, int height, int fps)
    {
        if ((width, height) is not ((1920,1080) or (720,1280)) || fps is not (24 or 30 or 60))
            throw new ArgumentException("Unsupported video dimensions or cadence.");
        this.fps = fps;
        next = new byte[Size];
        pipe = new(name, PipeDirection.Out, 1, PipeTransmissionMode.Byte, PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly,
            0, 1024 * 1024);
        header = Header(width,height,fps);
        Inputs = ["-filter_threads","1","-threads:v","2","-analyzeduration","100000","-probesize","32768","-seekable","0","-f","matroska","-i",@"\\.\pipe\"+name,
            "-analyzeduration","100000","-probesize","32768",
            "-f","webm","-i","pipe:0","-map","0:v:0","-map","1:a:0","-fps_mode:v","vfr","-enc_time_base:v","1:"+fps];
    }
    public string[] Inputs { get; }

    public void Publish(ReadOnlySpan<byte> frame)
    {
        if (frame.Length is < 1 or > Size) throw new ArgumentException("Invalid video packet size.");
        lock (gate)
        {
            if (pending) Replaced++;
            frame.CopyTo(next);
            length = frame.Length;
            pending = true;
            if (!clock.IsRunning) clock.Start();
            lastUpdate = clock.ElapsedMilliseconds;
            first.TrySetResult();
        }
    }

    public async Task Run()
    {
        var token = cancel.Token;
        try
        {
            using var startup = CancellationTokenSource.CreateLinkedTokenSource(token);
            startup.CancelAfter(TimeSpan.FromSeconds(10));
            await pipe.WaitForConnectionAsync(startup.Token).ConfigureAwait(false);
            connected.TrySetResult();
            await pipe.WriteAsync(header, startup.Token).ConfigureAwait(false);
            await first.Task.WaitAsync(startup.Token).ConfigureAwait(false);
            var front = new byte[Size];
            int count = 0;
            long n = 0;
            byte[] prefix = Convert.FromHexString("1F43B67510000000E7880000000000000000A31000000081000080");
            while (!ending || n == 0)
            {
                var wait = (n * 1000 + fps - 1) / fps - clock.ElapsedMilliseconds;
                if (wait > 0) await Task.Delay((int)wait, token).ConfigureAwait(false);
                var slot = n == 0 ? 0 : Math.Max(n, clock.ElapsedMilliseconds * fps / 1000);
                Interlocked.Add(ref Skipped, slot - n);
                n = slot;
                lock (gate)
                {
                    if (clock.ElapsedMilliseconds - lastUpdate > 5000) throw new IOException("Studio pictures stopped");
                    if (pending) { (front, next) = (next, front); pending = false; count = length; }
                    else Interlocked.Increment(ref Repeated);
                }
                using var deadline = CancellationTokenSource.CreateLinkedTokenSource(token);
                deadline.CancelAfter(TimeSpan.FromSeconds(5));
                Stamp(prefix, (n * 1000 + fps / 2) / fps, count);
                await pipe.WriteAsync(prefix, deadline.Token).ConfigureAwait(false);
                await pipe.WriteAsync(front.AsMemory(0,count), deadline.Token).ConfigureAwait(false);
                Interlocked.Increment(ref Sent);
                n++;
            }
        }
        finally { connected.TrySetCanceled(); pipe.Dispose(); }
    }
    public void Complete() { ending = true; if (!first.Task.IsCompleted) cancel.Cancel(); }
    public void Dispose() { cancel.Cancel(); pipe.Dispose(); cancel.Dispose(); }
}
