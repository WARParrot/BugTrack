using BugTrack.Data;
using BugTrack.Models;
using BugTrack.Models.Enums;
using BugTrack.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace BugTrack.Repositories;

public sealed class TicketRepository : EfRepository<Ticket>, ITicketRepository
{
    public TicketRepository(BugTrackDbContext db) : base(db) { }

    protected override IQueryable<Ticket> Query => Db.Tickets
        .Include($"{nameof(Ticket.Project)}.{nameof(Project.Members)}.{nameof(Membership.User)}")
        .Include(nameof(Ticket.Reporter))
        .Include(nameof(Ticket.Assignee))
        .Include(nameof(Ticket.Reviewer))
        .Include(nameof(Ticket.Release))
        .Include($"{nameof(Ticket.Comments)}.{nameof(Comment.Author)}")
        .Include($"{nameof(Ticket.Attachments)}.{nameof(Attachment.UploadedBy)}");

    private IQueryable<Ticket> ProjectTickets(Guid projectId) =>
        Query.Where(t => t.Project.Id == projectId);

    private static IQueryable<Ticket> ApplyFilters(
        IQueryable<Ticket> query, TicketStatus? status, Guid? assignedTo, bool fixedOnly)
    {
        if (status.HasValue) query = query.Where(t => t.Status == status.Value);
        if (assignedTo.HasValue)
        {
            var userId = assignedTo.Value;
            query = query.Where(t => t.Assignee != null && t.Assignee.Id == userId);
        }
        if (fixedOnly) query = query.Where(t => t.MergeRequestUrl != null && t.MergeRequestUrl != "");
        return query;
    }

    public async Task<IReadOnlyList<Ticket>> FindByProjectPagedAsync(
        Project project, int page, int pageSize,
        TicketStatus? status = null, Guid? assignedTo = null, bool fixedOnly = false,
        CancellationToken ct = default)
    {
        return await ApplyFilters(ProjectTickets(project.Id), status, assignedTo, fixedOnly)
            .OrderBy(t => t.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);
    }

    public async Task<int> CountByProjectFilteredAsync(
        Project project, TicketStatus? status = null, Guid? assignedTo = null, bool fixedOnly = false,
        CancellationToken ct = default)
    {
        return await ApplyFilters(ProjectTickets(project.Id), status, assignedTo, fixedOnly).CountAsync(ct);
    }

    public async Task<IReadOnlyList<Ticket>> FindByProjectAsync(Project project, CancellationToken ct = default)
    {
        var projectId = project.Id;
        return await Query.Where(t => t.Project.Id == projectId).OrderBy(t => t.CreatedAt).ToListAsync(ct);
    }

    public async Task<IReadOnlyList<Ticket>> FindByAssigneeAsync(User user, CancellationToken ct = default)
    {
        var userId = user.Id;
        return await Query
            .Where(t => t.Assignee != null && t.Assignee.Id == userId)
            .OrderBy(t => t.CreatedAt)
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<Ticket>> FindByStatusAsync(TicketStatus status, CancellationToken ct = default) =>
        await Query.Where(t => t.Status == status).OrderBy(t => t.CreatedAt).ToListAsync(ct);

    public async Task<int> CountByProjectAsync(Project project, CancellationToken ct = default)
    {
        var projectId = project.Id;
        return await Db.Tickets.CountAsync(t => t.Project.Id == projectId, ct);
    }

    public async Task<IReadOnlyDictionary<string, int>> CountByStatusAsync(Project project, CancellationToken ct = default)
    {
        var projectId = project.Id;
        var counts = await Db.Tickets
            .Where(t => t.Project.Id == projectId)
            .GroupBy(t => t.Status)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToListAsync(ct);
        return counts.ToDictionary(c => c.Key.ToString(), c => c.Count);
    }

    public async Task<int> CountByStatusWithMrAsync(
        Project project, TicketStatus status, CancellationToken ct = default)
    {
        var projectId = project.Id;
        return await Db.Tickets
            .Where(t => t.Project.Id == projectId && t.Status == status
                && t.MergeRequestUrl != null && t.MergeRequestUrl != "")
            .CountAsync(ct);
    }

    public async Task<int> NextNumberAsync(Guid projectId, CancellationToken ct = default)
    {
        var max = await Db.Tickets
            .Where(t => t.Project.Id == projectId)
            .MaxAsync(t => (int?)t.Number, ct);
        return (max ?? 0) + 1;
    }

    public async Task<(Attachment? Attachment, Guid? TicketId, Ticket? Ticket)> FindAttachmentAsync(
        Guid attachmentId, CancellationToken ct = default)
    {
        var attachment = await Db.Set<Attachment>()
            .Include(a => a.UploadedBy)
            .FirstOrDefaultAsync(a => a.Id == attachmentId, ct);
        if (attachment is null) return (null, null, null);

        var ticket = attachment.TicketId is { } id
            ? await FindByIdAsync(id, ct)
            : null;
        return (attachment, attachment.TicketId, ticket);
    }
}
