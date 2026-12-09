using BugTrack.DTO;
using BugTrack.Models;

namespace BugTrack.Services.Interfaces;

public interface INotificationService
{
    Task NotifyAsync(
        Guid recipientId,
        string message,
        User? actor = null,
        Ticket? ticket = null,
        CancellationToken ct = default);

    Task NotifyProjectMembersAsync(
        Guid projectId,
        Func<User, string> message,
        User? actor = null,
        Ticket? ticket = null,
        CancellationToken ct = default);

    Task<IReadOnlyList<NotificationDto>> ListAsync(Guid userId, bool unreadOnly = false, CancellationToken ct = default);

    Task MarkAsReadAsync(Guid notificationId, Guid userId, CancellationToken ct = default);

    Task DeleteAsync(Guid notificationId, Guid userId, CancellationToken ct = default);
}
