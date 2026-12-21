using System.Buffers.Binary;
using System.Diagnostics;
using System.Runtime.InteropServices;

// IVF is a small, framed transport. All pictures are independent so a manual
// segment cut can land at any time without restarting the device.
sealed class QuickSyncReplay : IDisposable
{
    readonly Process child;
    readonly byte[] frame = new byte[1920 * 1080 * 4];
    readonly byte[] header = new byte[32];
    long next;
    public QuickSyncReplay(string ffmpeg) : this(ffmpeg, ["-pix_fmt","nv12","-c:v","vp9_qsv",
        "-preset","veryfast","-async_depth","1","-low_power","1"]) {}

    internal QuickSyncReplay(string ffmpeg, string[] options)
    {
        var start=new ProcessStartInfo(ffmpeg) {
            UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true
        };
        string[] args=["-nostdin","-v","error","-probesize","32","-analyzeduration","0",
            "-f","rawvideo","-pixel_format","rgba","-video_size","1920x1080","-framerate","30",
            "-i","pipe:0","-an",..options,"-g","1","-b:v","12000k","-flush_packets","1","-f","ivf","pipe:1"];
        foreach (var arg in args) start.ArgumentList.Add(arg);
        child=Process.Start(start) ?? throw new IOException("Encoder unavailable");
        try
        {
            // Reject unavailable devices, delayed output and non-keyframe GOPs.
            Exchange();
            Array.Fill(frame,(byte)128);
            Exchange();
        }
        catch {Dispose();throw;}
    }
    int Exchange()
    {
        using var timeout=new System.Threading.Timer(_=>Stop(),null,next<2?4000:1800,Timeout.Infinite);
        var input=child.StandardInput.BaseStream;
        var output=child.StandardOutput.BaseStream;
        input.Write(frame);
        input.Flush();
        if (next==0)
        {
            output.ReadExactly(header);
            if (!header.AsSpan(0,4).SequenceEqual("DKIF"u8) ||
                BinaryPrimitives.ReadUInt16LittleEndian(header.AsSpan(6))!=32 ||
                !header.AsSpan(8,4).SequenceEqual("VP90"u8) ||
                BinaryPrimitives.ReadUInt16LittleEndian(header.AsSpan(12))!=1920 ||
                BinaryPrimitives.ReadUInt16LittleEndian(header.AsSpan(14))!=1080)
                throw new InvalidDataException("Unexpected replay format");
        }
        output.ReadExactly(header,0,12);
        int size=BinaryPrimitives.ReadInt32LittleEndian(header);
        if (size<10 || size>frame.Length || BinaryPrimitives.ReadInt64LittleEndian(header.AsSpan(4))!=next++)
            throw new InvalidDataException("Invalid frame size or timestamp");
        output.ReadExactly(frame,0,size);
        if ((frame[0]&0xfe)!=0x82 || frame[1]!=0x49 || frame[2]!=0x83 || frame[3]!=0x42)
            throw new InvalidDataException("Expected visible profile 0 VP9 keyframe");
        return size;
    }
    public int Encode(IntPtr memory)
    {
        Marshal.Copy(memory,frame,0,frame.Length);
        int count=Exchange();
        Marshal.Copy(frame,0,memory,count);
        return count;
    }
    void Stop()
    {
        try { if(!child.HasExited) child.Kill(); }
        catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception) {}
    }
    public void Dispose() {Stop();child.Dispose();}
}
