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
            throw new ArgumentException();
        this.fps = fps;
        next = new byte[Size];
        pipe = new(name, PipeDirection.Out, 1, PipeTransmissionMode.Byte, PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly,
            0, 1024 * 1024);
        Inputs = ["-filter_threads","1","-threads:v","2","-analyzeduration","100000","-probesize","32768","-f","mjpeg","-framerate",fps.ToString(),"-i",@"\\.\pipe\"+name,
            "-analyzeduration","100000","-probesize","32768",
            "-f","webm","-i","pipe:0","-map","0:v:0","-map","1:a:0"];
    }
    public string[] Inputs { get; }

    public void Publish(ReadOnlySpan<byte> frame)
    {
        if (frame.Length is < 1 or > Size) throw new ArgumentException();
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
            await first.Task.WaitAsync(startup.Token).ConfigureAwait(false);
            var front = new byte[Size];
            int count = 0;
            long n = 0;
            while (!ending || n == 0)
            {
                var wait = n * 1000 / fps - clock.ElapsedMilliseconds;
                if (wait > 0) await Task.Delay((int)wait, token).ConfigureAwait(false);
                // Bound catch-up and fail visibly instead of building endless lag.
                if (wait < -3000) throw new IOException("Encoder fell behind");
                lock (gate)
                {
                    if (clock.ElapsedMilliseconds - lastUpdate > 5000) throw new IOException("Studio pictures stopped");
                    if (pending) { (front, next) = (next, front); pending = false; count = length; }
                    else Interlocked.Increment(ref Repeated);
                }
                using var deadline = CancellationTokenSource.CreateLinkedTokenSource(token);
                deadline.CancelAfter(TimeSpan.FromSeconds(5));
                await pipe.WriteAsync(front.AsMemory(0,count), deadline.Token).ConfigureAwait(false);
                Interlocked.Exchange(ref Sent, ++n);
            }
        }
        finally { pipe.Dispose(); }
    }
    public void Complete() { ending = true; if (!first.Task.IsCompleted) cancel.Cancel(); }
    public void Dispose() { cancel.Cancel(); pipe.Dispose(); cancel.Dispose(); }
}
