using BugTrack.DTO;
using BugTrack.DTO.Responses;
using BugTrack.Models;
using BugTrack.Models.Enums;

namespace BugTrack.Services.Interfaces;

public interface ITicketService
{
    Task<TicketDto> CreateTicketAsync(
        Guid projectId, Guid reporterId, string title, string description,
        TicketPriority priority, string? stepsToReproduce, CancellationToken ct = default);

    Task<PagedTicketsDto> ListPagedAsync(
        Guid projectId, Guid actorId, int page, int pageSize,
        string? status = null, bool? assignedToMe = null, bool? fixedOnly = null,
        CancellationToken ct = default);

    Task<IReadOnlyList<TicketDto>> ListAsync(Guid projectId, Guid actorId, CancellationToken ct = default);

    Task<IReadOnlyDictionary<string, int>> CountByStatusAsync(Guid projectId, Guid actorId, CancellationToken ct = default);

    Task<TicketDto> GetAsync(Guid ticketId, Guid actorId, CancellationToken ct = default);

    Task<IReadOnlyList<TicketEventDto>> HistoryAsync(Guid ticketId, Guid actorId, CancellationToken ct = default);

    Task<TicketDto> AssignTicketAsync(Guid ticketId, Guid managerId, Guid developerId, CancellationToken ct = default);

    Task<TicketDto> UnassignTicketAsync(Guid ticketId, Guid managerId, string reason, CancellationToken ct = default);

    Task<TicketDto> UpdateTicketAsync(
        Guid ticketId, Guid actorId, string title, string description, string stepsToReproduce,
        CancellationToken ct = default);

    Task<TicketDto> TakeOnAsync(Guid ticketId, Guid developerId, CancellationToken ct = default);

    Task<TicketDto> ClaimTicketAsync(Guid ticketId, Guid developerId, CancellationToken ct = default);

    Task<TicketDto> DeclineTicketAsync(Guid ticketId, Guid developerId, string reason, CancellationToken ct = default);

    Task<TicketDto> SubmitFixAsync(Guid ticketId, Guid developerId, string mrUrl, CancellationToken ct = default);

    Task<TicketDto> VerifyAndCloseAsync(Guid ticketId, Guid testerId, CancellationToken ct = default);

    Task<TicketDto> StartReviewAsync(Guid ticketId, Guid testerId, CancellationToken ct = default);

    Task<TicketDto> RequestReworkAsync(Guid ticketId, Guid testerId, string reason, CancellationToken ct = default);

    Task<TicketDto> RequestMrChangesAsync(Guid ticketId, Guid testerId, string reason, CancellationToken ct = default);

    Task<TicketDto> ArchiveAsync(Guid ticketId, Guid managerId, CancellationToken ct = default);

    Task<TicketDto> RestoreTicketAsync(Guid ticketId, Guid managerId, CancellationToken ct = default);

    Task DeleteTicketAsync(Guid ticketId, Guid managerId, CancellationToken ct = default);

    Task<TicketDto> SetDeadlineAsync(Guid ticketId, Guid actorId, DateTimeOffset deadline, CancellationToken ct = default);

    Task<TicketDto> SetPriorityAsync(Guid ticketId, Guid actorId, TicketPriority priority, CancellationToken ct = default);

    Task<TicketDto> SetReleaseAsync(Guid ticketId, Guid actorId, string releaseVersion, CancellationToken ct = default);

    Task<CommentDto> AddCommentAsync(Guid ticketId, Guid actorId, string text, Guid? parentCommentId, CancellationToken ct = default);

    Task RemoveCommentAsync(Guid ticketId, Guid actorId, Guid commentId, CancellationToken ct = default);

    Task<TicketDto> AttachMergeRequestAsync(Guid ticketId, Guid developerId, string url, CancellationToken ct = default);

    Task<AttachmentDto> AddAttachmentAsync(Guid ticketId, Guid actorId, AttachmentType type, string url, CancellationToken ct = default);

    // Регистрирует метаданные загруженного файла (байты уже в IFileStorage);
    // вложение пока не привязано к тикету.
    Task<AttachmentDto> RegisterUploadAsync(
        Guid uploaderId, string storageKey, string fileName, string contentType, long sizeBytes,
        CancellationToken ct = default);

    // Прикрепляет к тикету ранее загруженный файл (владелец загрузки — сам актор).
    Task<AttachmentDto> AttachUploadAsync(Guid ticketId, Guid actorId, Guid attachmentId, CancellationToken ct = default);

    // Данные вложения с проверкой доступа: до прикрепления файл видит только
    // загрузивший, после прикрепления — все участники проекта тикета.
    Task<Attachment> FindAttachmentAsync(Guid attachmentId, Guid actorId, CancellationToken ct = default);
}
