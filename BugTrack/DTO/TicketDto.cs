using BugTrack.Models;
using BugTrack.Models.Enums;

namespace BugTrack.DTO;

public sealed record AttachmentDto(
    Guid Id,
    AttachmentType Type,
    string? Url,
    string? FileName,
    string? ContentType,
    long? SizeBytes,
    bool IsUploadedFile,
    UserDto Uploader,
    DateTime UploadedAt);

public sealed record CommentDto(
    Guid Id,
    Guid? ParentId,
    UserDto Author,
    string Text,
    DateTime CreatedAt,
    IReadOnlyList<CommentDto> Replies);

public sealed record TicketDto(
    Guid Id,
    Guid ProjectId,
    int Number,
    string Title,
    string Description,
    string StepsToReproduce,
    TicketStatus Status,
    TicketPriority Priority,
    UserDto Reporter,
    UserDto? Assignee,
    UserDto? Reviewer,
    DateTime? Deadline,
    ReleaseDto? Release,
    string? MergeRequestUrl,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    IReadOnlyList<CommentDto> Comments,
    IReadOnlyList<AttachmentDto> Attachments);

public sealed record TicketEventDto(Guid Id, TicketEventType Type, UserDto Actor, string? Note, DateTime OccurredAt);
