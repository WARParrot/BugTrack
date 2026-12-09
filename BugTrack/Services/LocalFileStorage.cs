using BugTrack.Models;
using BugTrack.Services.Interfaces;

namespace BugTrack.Services;

public sealed class LocalFileStorage : IFileStorage
{
    private readonly string _root;

    public LocalFileStorage(string rootDirectory)
    {
        _root = Path.GetFullPath(rootDirectory);
        Directory.CreateDirectory(_root);
    }

    public async Task<string> SaveAsync(Stream content, string preferredExtension, CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(preferredExtension);
        var ext = preferredExtension.StartsWith('.') ? preferredExtension : $".{preferredExtension}";
        var key = Guid.NewGuid().ToString("N") + ext;
        var path = PathFor(key);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);

        await using var target = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None);
        await content.CopyToAsync(target, ct);
        return key;
    }

    public Task<Stream?> OpenAsync(string storageKey, CancellationToken ct = default)
    {
        if (!FileRules.IsValidStorageKey(storageKey))
            throw new DomainException(DomainErrorKind.Validation, "Некорректный ключ файла");

        var path = PathFor(storageKey);
        if (!File.Exists(path)) return Task.FromResult<Stream?>(null);

        Stream stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read,
            bufferSize: 64 * 1024, FileOptions.Asynchronous | FileOptions.SequentialScan);
        return Task.FromResult<Stream?>(stream);
    }

    public Task DeleteAsync(string storageKey, CancellationToken ct = default)
    {
        if (!FileRules.IsValidStorageKey(storageKey))
            throw new DomainException(DomainErrorKind.Validation, "Некорректный ключ файла");

        var path = PathFor(storageKey);
        if (File.Exists(path)) File.Delete(path);
        return Task.CompletedTask;
    }

    private string PathFor(string storageKey)
    {
        var path = Path.GetFullPath(Path.Combine(_root, storageKey[..2], storageKey));
        if (!path.StartsWith(_root + Path.DirectorySeparatorChar, StringComparison.Ordinal))
            throw new DomainException(DomainErrorKind.Validation, "Некорректный ключ файла");
        return path;
    }
}
