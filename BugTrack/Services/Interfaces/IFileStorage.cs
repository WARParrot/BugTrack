namespace BugTrack.Services.Interfaces;

public interface IFileStorage
{
    Task<string> SaveAsync(Stream content, string preferredExtension, CancellationToken ct = default);

    Task<Stream?> OpenAsync(string storageKey, CancellationToken ct = default);

    Task DeleteAsync(string storageKey, CancellationToken ct = default);
}
