using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;

// Windows generic credentials are scoped to the signed-in user on this PC.
// Store server and key together so a changed endpoint cannot silently reuse a key.
static class Credentials
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct Credential
    {
        public uint Flags, Type;
        public string TargetName;
        public string? Comment;
        public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten;
        public uint CredentialBlobSize;
        public IntPtr CredentialBlob;
        public uint Persist, AttributeCount;
        public IntPtr Attributes, TargetAlias;
        public string UserName;
    }
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CredWriteW(ref Credential value, uint flags);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CredReadW(string target, uint type, uint flags, out IntPtr value);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CredDeleteW(string target, uint type, uint flags);
    [DllImport("advapi32.dll")]
    static extern void CredFree(IntPtr value);

    static string SlotUserName(string id) => id switch
    {
        "0" => "Omega Cast · YouTube",
        "1" => "Omega Cast · Facebook",
        "2" => "Omega Cast · Instagram",
        "3" => "Omega Cast · Custom RTMP",
        _ => "Omega Cast"
    };

    public static object Handle(string id, string op, JsonElement message)
    {
        if (id is not ("0" or "1" or "2" or "3")) throw new ArgumentException("Unknown credential slot.");
        string target = "OmegaCast/Live/" + id;
        bool ok = false;
        bool? existed = null;
        string? server = null, key = null, reason = null;
        if (op == "forget")
        {
            var deleted = CredDeleteW(target, 1, 0);
            var err = deleted ? 0 : Marshal.GetLastWin32Error();
            existed = deleted;
            ok = deleted || err == 1168;
            if (!ok) reason = "failed";
        }
        else if (op == "save")
        {
            var value = JsonSerializer.Serialize(new[] { message.GetProperty("server").GetString(), message.GetProperty("key").GetString() });
            var length = Encoding.Unicode.GetByteCount(value);
            if (length > 2560)
            {
                reason = "tooLarge";
            }
            else
            {
                var cred = new Credential
                {
                    Type = 1,
                    TargetName = target,
                    UserName = SlotUserName(id),
                    Persist = 2,
                    CredentialBlobSize = (uint)length,
                    CredentialBlob = Marshal.StringToCoTaskMemUni(value)
                };
                try { ok = CredWriteW(ref cred, 0); }
                finally { Marshal.ZeroFreeCoTaskMemUnicode(cred.CredentialBlob); }
                if (!ok) reason = "failed";
            }
        }
        else if (op == "read")
        {
            if (CredReadW(target, 1, 0, out var pointer))
            {
                try
                {
                    var item = Marshal.PtrToStructure<Credential>(pointer);
                    var raw = Marshal.PtrToStringUni(item.CredentialBlob, (int)item.CredentialBlobSize / 2);
                    var pair = JsonSerializer.Deserialize<string[]>(raw);
                    if (pair is { Length: 2 }) { server = pair[0]; key = pair[1]; ok = true; }
                    else reason = "failed";
                }
                finally { CredFree(pointer); }
            }
            else
            {
                reason = Marshal.GetLastWin32Error() == 1168 ? "notFound" : "failed";
            }
        }
        else
        {
            reason = "failed";
        }
        return new { type = "credential", id, op, ok, server, key, reason, existed };
    }
}
