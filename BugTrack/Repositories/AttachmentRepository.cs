using BugTrack.Data;
using BugTrack.Models;
using BugTrack.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace BugTrack.Repositories;

public sealed class AttachmentRepository : EfRepository<Attachment>, IAttachmentRepository
{
    public AttachmentRepository(BugTrackDbContext db) : base(db) { }

    protected override IQueryable<Attachment> Query => Db.Set<Attachment>()
        .Include(a => a.UploadedBy);
}
