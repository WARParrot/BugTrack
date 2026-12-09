namespace BugTrack.Models;

internal static class FileRules
{
    public const long MaxSizeBytes = 10 * 1024 * 1024;

    public const string TextPlain = "text/plain";
    public const string Png = "image/png";
    public const string Jpeg = "image/jpeg";
    public const string Gif = "image/gif";
    public const string Webp = "image/webp";
    public const string Pdf = "application/pdf";
    public const string Zip = "application/zip";

    private static readonly (byte[] Magic, string ContentType)[] BinarySignatures =
    [
        ([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], Png),
        ([0xFF, 0xD8, 0xFF], Jpeg),
        ([(byte)'G', (byte)'I', (byte)'F', (byte)'8'], Gif),
        ([(byte)'%', (byte)'P', (byte)'D', (byte)'F'], Pdf),
        ([0x50, 0x4B, 0x03, 0x04], Zip),
    ];

    private static readonly string[] KnownContentTypes =
    [
        TextPlain, Png, Jpeg, Gif, Webp, Pdf, Zip,
    ];

    public static string? DetectContentType(Stream stream)
    {
        using var buffered = new MemoryStream();
        stream.CopyTo(buffered);
        stream.Position = 0;
        var bytes = buffered.ToArray();

        foreach (var (magic, contentType) in BinarySignatures)
        {
            if (bytes.Length >= magic.Length && bytes[..magic.Length].SequenceEqual(magic))
                return contentType;
        }

        if (bytes.Length >= 12
            && bytes[0] == (byte)'R' && bytes[1] == (byte)'I'
            && bytes[2] == (byte)'F' && bytes[3] == (byte)'F'
            && bytes[8] == (byte)'W' && bytes[9] == (byte)'E'
            && bytes[10] == (byte)'B' && bytes[11] == (byte)'P')
            return Webp;

        if (bytes.Length > 0)
        {
            try
            {
                new System.Text.UTF8Encoding(encoderShouldEmitUTF8Identifier: false, throwOnInvalidBytes: true)
                    .GetString(bytes);
                return TextPlain;
            }
            catch (ArgumentException)
            {
                return null;
            }
        }

        return null;
    }

    public static bool IsKnownContentType(string contentType) => KnownContentTypes.Contains(contentType);

    public static bool IsValidStorageKey(string key)
    {
        if (key.Length is < 32 or > 64) return false;
        var dot = key.IndexOf('.');
        var guidPart = dot < 0 ? key : key[..dot];
        if (guidPart.Length != 32 || !guidPart.All(char.IsAsciiHexDigitLower)) return false;
        if (dot < 0) return true;
        var ext = key[(dot + 1)..];
        return ext.Length is >= 1 and <= 8 && ext.All(c => char.IsAsciiLetterOrDigit(c) && char.IsLower(c));
    }

    public static string SafeExtension(string? fileName)
    {
        var ext = Path.GetExtension(fileName ?? string.Empty).ToLowerInvariant();
        return ext.Length is >= 2 and <= 9 && ext[1..].All(char.IsAsciiLetterOrDigit) ? ext : string.Empty;
    }

    public static bool IsSafeFileName(string fileName) =>
        fileName.Length is >= 1 and <= 255
        && !fileName.Contains('/')
        && !fileName.Contains('\\')
        && !fileName.Contains('\0')
        && !fileName.StartsWith('.')
        && fileName.Trim().Length == fileName.Length;

    public static string SafeFileName(string? fileName)
    {
        var name = string.IsNullOrWhiteSpace(fileName) ? string.Empty : Path.GetFileName(fileName.Trim());
        return IsSafeFileName(name) ? name : "file";
    }
}

file static class CharExtensions
{
    public static bool IsAsciiHexDigitLower(this char c) =>
        char.IsAsciiDigit(c) || (c is >= 'a' and <= 'f');

    public static bool IsAsciiLetterOrDigit(this char c) =>
        char.IsAsciiLetter(c) || char.IsAsciiDigit(c);
}