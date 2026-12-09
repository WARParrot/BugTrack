using BugTrack.Models;
using BugTrack.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace BugTrack.Data;

public sealed class DatabaseInitializer : IDatabaseInitializer
{
    private readonly BugTrackDbContext _db;
    private readonly IFileStorage _files;

    public DatabaseInitializer(BugTrackDbContext db, IFileStorage files)
    {
        _db = db;
        _files = files;
    }

    public async Task InitializeAsync(CancellationToken ct = default)
    {
        await _db.Database.MigrateAsync(ct);
        await DeleteOrphanUploadsAsync(ct);
    }

    private async Task DeleteOrphanUploadsAsync(CancellationToken ct)
    {
        var cutoff = DateTime.UtcNow.AddHours(-24);
        var orphans = await _db.Set<Attachment>()
            .Where(a => a.TicketId == null && a.UploadedAt < cutoff)
            .ToListAsync(ct);
        if (orphans.Count == 0) return;

        foreach (var orphan in orphans)
        {
            if (orphan.StorageKey is { } key)
            {
                try { await _files.DeleteAsync(key, ct); }
                catch { }
            }
            _db.Remove(orphan);
        }
        await _db.SaveChangesAsync(ct);
    }
}
