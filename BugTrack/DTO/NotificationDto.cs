using BugTrack.Models.Enums;

namespace BugTrack.DTO;

public sealed record NotificationTicketDto(Guid Id, TicketStatus Status, Guid? AssigneeId, bool HasMergeRequest);

public sealed record NotificationDto(
    Guid Id,
    string Message,
    bool IsRead,
    DateTime CreatedAt,
    UserDto? Actor,
    NotificationTicketDto? Ticket);
