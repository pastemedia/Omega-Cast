using System.Buffers.Binary;
using System.Diagnostics;
using System.Runtime.InteropServices;

// IVF is a small, framed transport. All pictures are independent so a manual
// segment cut can land at any time without restarting the device.
sealed class GpuReplay : IDisposable
{
    readonly Process child;
    string? lastError;
    const int FrameBytes = 1920 * 1080 * 4;
    readonly byte[] header = new byte[32];
    long next;
    readonly bool av1;
    public byte[]? Configuration {get; private set;}
    public GpuReplay(string ffmpeg,string backend) : this(ffmpeg,backend switch {
        "qsv" => ["-pix_fmt","nv12","-c:v","vp9_qsv","-preset","veryfast","-async_depth","1","-low_power","1"],
        "nvenc" => ["-pix_fmt","nv12","-c:v","av1_nvenc","-preset","p3","-tune","ull","-delay","0",
                    "-rc-lookahead","0","-zerolatency","1","-bf","0"],
        "amf" => ["-pix_fmt","nv12","-c:v","av1_amf","-usage","ultralowlatency","-quality","speed",
                  "-async_depth","1","-header_insertion_mode","frame","-bf","0"],
        _ => throw new ArgumentException("Unknown replay device")
    },backend!="qsv") {}

    internal GpuReplay(string ffmpeg,string[] options,bool av1=false)
    {
        this.av1=av1;
        var start=new ProcessStartInfo(ffmpeg) {
            UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true
        };
        string[] args=["-nostdin","-v","error","-probesize","32","-analyzeduration","0",
            "-f","rawvideo","-pixel_format","rgba","-video_size","1920x1080","-framerate","30",
            "-i","pipe:0","-an",..options,"-g","1","-b:v","12000k","-flush_packets","1","-f","ivf","pipe:1"];
        foreach (var arg in args) start.ArgumentList.Add(arg);
        child=Process.Start(start) ?? throw new IOException("Encoder unavailable");
        child.ErrorDataReceived += (_, e) => { if (!string.IsNullOrWhiteSpace(e.Data)) lastError = e.Data.Trim(); };
        child.BeginErrorReadLine();
        try
        {
            // Reject unavailable devices, delayed output and non-keyframe GOPs.
            var probe=new byte[FrameBytes];
            Exchange(probe);
            Array.Fill(probe,(byte)128);
            Exchange(probe);
        }
        catch (Exception ex)
        {
            Dispose();
            if (!string.IsNullOrWhiteSpace(lastError) && ex is not InvalidDataException)
                throw new IOException(lastError.Length > 180 ? lastError[..180] : lastError, ex);
            throw;
        }
    }
    int Exchange(Span<byte> frame)
    {
        using var timeout=new System.Threading.Timer(_=>Stop(),null,next<2?8000:1800,Timeout.Infinite);
        var input=child.StandardInput.BaseStream;
        var output=child.StandardOutput.BaseStream;
        input.Write(frame);
        input.Flush();
        if (next==0)
        {
            output.ReadExactly(header);
            if (!header.AsSpan(0,4).SequenceEqual("DKIF"u8) ||
                BinaryPrimitives.ReadUInt16LittleEndian(header.AsSpan(6))!=32 ||
                !header.AsSpan(8,4).SequenceEqual(av1?"AV01"u8:"VP90"u8) ||
                BinaryPrimitives.ReadUInt16LittleEndian(header.AsSpan(12))!=1920 ||
                BinaryPrimitives.ReadUInt16LittleEndian(header.AsSpan(14))!=1080)
                throw new InvalidDataException("Unexpected replay format");
        }
        output.ReadExactly(header,0,12);
        int size=BinaryPrimitives.ReadInt32LittleEndian(header);
        if (size<10 || size>frame.Length || BinaryPrimitives.ReadInt64LittleEndian(header.AsSpan(4))!=next++)
            throw new InvalidDataException("Invalid frame size or timestamp");
        output.ReadExactly(frame[..size]);
        if (av1)
        {
            var config=CheckAv1(frame[..size]);
            Configuration ??= config;
            if (!Configuration.AsSpan().SequenceEqual(config)) throw new InvalidDataException("AV1 format changed");
        }
        else if ((frame[0]&0xfe)!=0x82 || frame[1]!=0x49 || frame[2]!=0x83 || frame[3]!=0x42)
            throw new InvalidDataException("Expected visible profile 0 VP9 keyframe");
        return size;
    }
    // Accept only low-overhead, self-contained, visible AV1 keyframes.
    // Input to both encoders is 8-bit NV12. Restrict sequence headers to
    // profile 0 with no timing_info, so level and tier have fixed offsets.
    internal static byte[] CheckAv1(ReadOnlySpan<byte> packet)
    {
        byte[]? config=null;
        bool picture=false;
        while (!packet.IsEmpty)
        {
            int flags=packet[0],type=(flags>>3)&15;
            int pos=(flags&4)!=0?2:1;
            if ((flags&0x83)!=2) throw new InvalidDataException("Invalid AV1 OBU");
            int size=0;
            for(int shift=0;;shift+=7)
            {
                if(shift>21 || pos>=packet.Length) throw new InvalidDataException("Invalid AV1 length");
                int b=packet[pos++];
                size|=(b&127)<<shift;
                if((b&128)==0) break;
            }
            if(size>packet.Length-pos) throw new InvalidDataException("Truncated AV1 payload");
            var body=packet.Slice(pos,size);
            if(type==1)
            {
                if(size<5 || (body[0]&0xfc)!=0 || config!=null)
                    throw new InvalidDataException("Unsupported AV1 sequence");
                int level=body[3]>>3;
                int tier=level>7?(body[3]>>2)&1:0;
                config=[0x81,(byte)level,(byte)(12|(tier<<7)),0];
            }
            if(type is 3 or 6)
            {
                if(config==null || size==0 || (body[0]&0xf0)!=0x10 || picture)
                    throw new InvalidDataException("Expected one visible AV1 keyframe");
                picture=true;
            }
            packet=packet[(pos+size)..];
        }
        if(!picture || config==null) throw new InvalidDataException("Incomplete AV1 frame");
        return config;
    }
    // The host pins ownership of this exact-sized WebView mapping until
    // Exchange returns. Read the reply only after the input write completes.
    public unsafe int Encode(IntPtr memory)
    {
        if (memory==IntPtr.Zero) throw new ArgumentNullException(nameof(memory));
        return Exchange(new Span<byte>(memory.ToPointer(),FrameBytes));
    }
    internal void Stop()
    {
        try { if(!child.HasExited) child.Kill(); }
        catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception) {}
    }
    public void Dispose() {Stop();child.Dispose();}
}
