using BugTrack.DTO;

namespace BugTrack.DTO.Responses;

public sealed record ErrorResponse(string Error);

public sealed record HealthResponse(bool Ok);

public sealed record UserResponse(UserDto User);

public sealed record ProjectResponse(ProjectDto Project);

public sealed record ProjectsResponse(IReadOnlyList<ProjectDto> Projects);

public sealed record TicketResponse(TicketDto Ticket);

public sealed record TicketsResponse(IReadOnlyList<TicketDto> Tickets);

public sealed record TicketEventsResponse(IReadOnlyList<TicketEventDto> Events);

public sealed record CommentResponse(CommentDto Comment);

public sealed record AttachmentResponse(AttachmentDto Attachment);

public sealed record FileUploadResponse(AttachmentDto Attachment);

public sealed record ReleaseResponse(ReleaseDto Release);

public sealed record ReleasesResponse(IReadOnlyList<ReleaseDto> Releases);

public sealed record NotificationsResponse(IReadOnlyList<NotificationDto> Notifications);

public sealed record UsersResponse(IReadOnlyList<UserDto> Users);
