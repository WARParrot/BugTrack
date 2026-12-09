using BugTrack.Data;
using BugTrack.Models;
using BugTrack.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace BugTrack.Repositories;

public sealed class NotificationRepository : EfRepository<Notification>, INotificationRepository
{
    public NotificationRepository(BugTrackDbContext db) : base(db) { }

    protected override IQueryable<Notification> Query => Db.Notifications
        .Include(nameof(Notification.Recipient))
        .Include(nameof(Notification.Actor))
        .Include($"{nameof(Notification.Ticket)}.{nameof(Ticket.Assignee)}");

    public async Task<IReadOnlyList<Notification>> FindByRecipientAsync(
        User user, bool unreadOnly, CancellationToken ct = default)
    {
        var userId = user.Id;
        return await Query
            .Where(n => n.Recipient.Id == userId && (!unreadOnly || !n.IsRead))
            .OrderByDescending(n => n.CreatedAt)
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<Notification>> FindByTicketAsync(Ticket ticket, CancellationToken ct = default)
    {
        var ticketId = ticket.Id;
        return await Query.Where(n => n.Ticket != null && n.Ticket.Id == ticketId).ToListAsync(ct);
    }
}
