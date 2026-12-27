using BugTrack.DTO;
using BugTrack.DTO.Responses;
using BugTrack.Data;
using BugTrack.Models;
using BugTrack.Models.Enums;
using BugTrack.Repositories.Interfaces;
using BugTrack.Services.Interfaces;

namespace BugTrack.Services;

public sealed class TicketService : ITicketService
{
    private readonly ITicketRepository _tickets;
    private readonly ITicketEventRepository _events;
    private readonly IReleaseRepository _releases;
    private readonly INotificationService _notifications;
    private readonly INotificationRepository _notificationRepo;
    private readonly IAttachmentRepository _attachments;
    private readonly IFileStorage _files;

    private readonly IProjectRepository _projects;
    private readonly IUserRepository _users;
    private readonly ITransactions _transactions;

    public TicketService(
        ITicketRepository tickets,
        ITicketEventRepository events,
        IReleaseRepository releases,
        INotificationService notifications,
        INotificationRepository notificationRepo,
        IAttachmentRepository attachments,
        IFileStorage files,
        IProjectRepository projects,
        IUserRepository users,
        ITransactions transactions)
    {
        _tickets = tickets;
        _events = events;
        _releases = releases;
        _notifications = notifications;
        _notificationRepo = notificationRepo;
        _attachments = attachments;
        _files = files;
        _projects = projects;
        _users = users;
        _transactions = transactions;
    }

    public async Task<TicketDto> CreateTicketAsync(
        Guid projectId, Guid reporterId, string title, string description,
        TicketPriority priority, string? stepsToReproduce, CancellationToken ct = default)
    {
        var reporter = await RequireUserAsync(reporterId, ct);
        var project = await RequireProjectAccessAsync(projectId, reporter, ct);
        var ticket = new Ticket(project, reporter, title, description, priority, stepsToReproduce ?? "");
        ticket.AssignNumber(await _tickets.NextNumberAsync(project.Id, ct));

        await _transactions.RunAsync(async () =>
        {
            await _tickets.SaveAsync(ticket, ct);
            await _events.SaveAsync(new TicketEvent(ticket, reporter, TicketEventType.CREATED, null), ct);
            await _notifications.NotifyProjectMembersAsync(
                project.Id, _ => $"Создан тикет {Code(ticket)} «{ticket.Title}»", reporter, ticket, ct);
        }, ct);

        return ticket.ToDto();
    }

    public async Task<IReadOnlyList<TicketDto>> ListAsync(Guid projectId, Guid actorId, CancellationToken ct = default)
    {
        var actor = await RequireUserAsync(actorId, ct);
        var project = await RequireProjectAccessAsync(projectId, actor, ct);
        return (await _tickets.FindByProjectAsync(project, ct)).Select(t => t.ToDto()).ToList();
    }

    public async Task<PagedTicketsDto> ListPagedAsync(
        Guid projectId, Guid actorId, int page, int pageSize,
        string? status = null, bool? assignedToMe = null, bool? fixedOnly = null,
        CancellationToken ct = default)
    {
        if (page < 1) page = 1;
        if (pageSize < 1) pageSize = 25;
        if (pageSize > 100) pageSize = 100;

        var actor = await RequireUserAsync(actorId, ct);
        var project = await RequireProjectAccessAsync(projectId, actor, ct);

        TicketStatus? statusFilter = null;
        if (!string.IsNullOrEmpty(status) && Enum.TryParse<TicketStatus>(status, ignoreCase: true, out var parsed))
        {
            statusFilter = parsed;
        }

        var tickets = await _tickets.FindByProjectPagedAsync(
            project, page, pageSize, statusFilter, assignedToMe == true ? actorId : null, fixedOnly == true, ct);
        var total = await _tickets.CountByProjectFilteredAsync(
            project, statusFilter, assignedToMe == true ? actorId : null, fixedOnly == true, ct);
        return new PagedTicketsDto(page, pageSize, total, tickets.Select(t => t.ToDto()).ToList());
    }

    public async Task<IReadOnlyDictionary<string, int>> CountByStatusAsync(
        Guid projectId, Guid actorId, CancellationToken ct = default)
    {
        var actor = await RequireUserAsync(actorId, ct);
        var project = await RequireProjectAccessAsync(projectId, actor, ct);
        var counts = new Dictionary<string, int>(await _tickets.CountByStatusAsync(project, ct));
        counts["assignedToMe"] = (await _tickets.FindByAssigneeAsync(actor, ct)).Count(t => t.Project.Id == project.Id);
        counts["readyForReviewWithMr"] = await _tickets.CountByStatusWithMrAsync(project, TicketStatus.READY_FOR_REVIEW, ct);
        return counts;
    }

    public async Task<TicketDto> GetAsync(Guid ticketId, Guid actorId, CancellationToken ct = default)
    {
        var (ticket, _) = await LoadAsync(ticketId, actorId, ct);
        return ticket.ToDto();
    }

    public async Task<IReadOnlyList<TicketEventDto>> HistoryAsync(Guid ticketId, Guid actorId, CancellationToken ct = default)
    {
        var (ticket, _) = await LoadAsync(ticketId, actorId, ct);
        return (await _events.FindByTicketAsync(ticket, ct)).Select(e => e.ToDto()).ToList();
    }

    public async Task<TicketDto> AssignTicketAsync(Guid ticketId, Guid managerId, Guid developerId, CancellationToken ct = default)
    {
        var (ticket, manager) = await LoadAsync(ticketId, managerId, ct);
        var developer = Guard.Found(await _users.FindByIdAsync(developerId, ct), "Разработчик не найден");
        ticket.Assign(manager, developer);
        return await PersistTransitionAsync(ticket, manager, TicketEventType.ASSIGNED, developer.FullName, ct, developer.Id);
    }

    public async Task<TicketDto> UnassignTicketAsync(Guid ticketId, Guid managerId, string reason, CancellationToken ct = default)
    {
        var (ticket, manager) = await LoadAsync(ticketId, managerId, ct);
        var formerAssignee = ticket.Assignee;
        ticket.Unassign(manager, reason);
        return await PersistTransitionAsync(
            ticket, manager, TicketEventType.UNASSIGNED, reason.Trim(), ct, formerAssignee?.Id);
    }

    public async Task<TicketDto> UpdateTicketAsync(
        Guid ticketId, Guid actorId, string title, string description, string stepsToReproduce,
        CancellationToken ct = default)
    {
        var (ticket, actor) = await LoadAsync(ticketId, actorId, ct);
        ticket.UpdateDetails(actor, title, description, stepsToReproduce ?? "");
        return await PersistTransitionAsync(ticket, actor, TicketEventType.UPDATED, null, ct);
    }

    public async Task<TicketDto> TakeOnAsync(Guid ticketId, Guid developerId, CancellationToken ct = default)
    {
        var (ticket, developer) = await LoadAsync(ticketId, developerId, ct);
        ticket.TakeOn(developer);
        return await PersistTransitionAsync(ticket, developer, TicketEventType.TAKEN, null, ct);
    }

    public async Task<TicketDto> ClaimTicketAsync(Guid ticketId, Guid developerId, CancellationToken ct = default)
    {
        var (ticket, developer) = await LoadAsync(ticketId, developerId, ct);
        ticket.Claim(developer);
        return await PersistTransitionAsync(
            ticket, developer, TicketEventType.CLAIMED, developer.FullName, ct, developer.Id);
    }

    public async Task<TicketDto> DeclineTicketAsync(Guid ticketId, Guid developerId, string reason, CancellationToken ct = default)
    {
        var (ticket, developer) = await LoadAsync(ticketId, developerId, ct);
        ticket.Decline(developer, reason);
        return await PersistTransitionAsync(ticket, developer, TicketEventType.DECLINED, reason.Trim(), ct);
    }

    public async Task<TicketDto> SubmitFixAsync(Guid ticketId, Guid developerId, string mrUrl, CancellationToken ct = default)
    {
        var (ticket, developer) = await LoadAsync(ticketId, developerId, ct);
        ticket.SubmitFix(developer, mrUrl);
        return await PersistTransitionAsync(ticket, developer, TicketEventType.FIX_SUBMITTED, mrUrl.Trim(), ct);
    }

    public async Task<TicketDto> VerifyAndCloseAsync(Guid ticketId, Guid testerId, CancellationToken ct = default)
    {
        var (ticket, tester) = await LoadAsync(ticketId, testerId, ct);
        ticket.Close(tester);
        return await PersistTransitionAsync(ticket, tester, TicketEventType.CLOSED, null, ct);
    }

    public async Task<TicketDto> StartReviewAsync(Guid ticketId, Guid testerId, CancellationToken ct = default)
    {
        var (ticket, tester) = await LoadAsync(ticketId, testerId, ct);
        ticket.StartReview(tester);
        return await PersistTransitionAsync(ticket, tester, TicketEventType.REVIEW_STARTED, null, ct);
    }

    public async Task<TicketDto> RequestReworkAsync(Guid ticketId, Guid testerId, string reason, CancellationToken ct = default)
    {
        var (ticket, tester) = await LoadAsync(ticketId, testerId, ct);
        ticket.Reopen(tester, reason);
        return await PersistTransitionAsync(ticket, tester, TicketEventType.REOPENED, reason.Trim(), ct);
    }

    public async Task<TicketDto> RequestMrChangesAsync(Guid ticketId, Guid testerId, string reason, CancellationToken ct = default)
    {
        var (ticket, tester) = await LoadAsync(ticketId, testerId, ct);
        ticket.RequestMrChanges(tester, reason);
        return await PersistTransitionAsync(ticket, tester, TicketEventType.MR_CHANGES_REQUESTED, reason.Trim(), ct);
    }

    public async Task<TicketDto> ArchiveAsync(Guid ticketId, Guid managerId, CancellationToken ct = default)
    {
        var (ticket, manager) = await LoadAsync(ticketId, managerId, ct);
        ticket.Archive(manager);
        return await PersistTransitionAsync(ticket, manager, TicketEventType.ARCHIVED, null, ct);
    }

    public async Task<TicketDto> RestoreTicketAsync(Guid ticketId, Guid managerId, CancellationToken ct = default)
    {
        var (ticket, manager) = await LoadAsync(ticketId, managerId, ct);
        ticket.Restore(manager);
        return await PersistTransitionAsync(ticket, manager, TicketEventType.RESTORED, null, ct);
    }

    public async Task DeleteTicketAsync(Guid ticketId, Guid managerId, CancellationToken ct = default)
    {
        var (ticket, actor) = await LoadAsync(ticketId, managerId, ct);
        Guard.Ensure(
            ticket.Project.Members.Any(m => m.User.Id == actor.Id && m.HasRole(Role.PROJECT_MANAGER)),
            "Требуется менеджер",
            DomainErrorKind.Forbidden);
        Guard.Ensure(
            ticket.Status is TicketStatus.CLOSED or TicketStatus.ARCHIVED,
            "Удалить можно закрытый или архивный тикет",
            DomainErrorKind.Conflict);

        var events = await _events.FindByTicketAsync(ticket, ct);
        var uploadedKeys = ticket.Attachments
            .Where(a => a.StorageKey is not null)
            .Select(a => a.StorageKey!)
            .ToList();

        await _transactions.RunAsync(async () =>
        {
            foreach (var notification in await _notificationRepo.FindByTicketAsync(ticket, ct))
                await _notificationRepo.DeleteAsync(notification, ct);
            foreach (var e in events)
                await _events.DeleteAsync(e, ct);
            await _tickets.DeleteAsync(ticket, ct);
        }, ct);

        foreach (var key in uploadedKeys)
        {
            try { await _files.DeleteAsync(key, ct); }
            catch {}
        }
    }

    public async Task<TicketDto> SetDeadlineAsync(Guid ticketId, Guid actorId, DateTimeOffset deadline, CancellationToken ct = default)
    {
        var (ticket, _) = await LoadManagedAsync(ticketId, actorId, ct);
        ticket.SetDeadline(new Deadline(deadline.UtcDateTime));
        await _tickets.SaveAsync(ticket, ct);
        return ticket.ToDto();
    }

    public async Task<TicketDto> SetPriorityAsync(Guid ticketId, Guid actorId, TicketPriority priority, CancellationToken ct = default)
    {
        var (ticket, _) = await LoadManagedAsync(ticketId, actorId, ct);
        ticket.SetPriority(priority);
        await _tickets.SaveAsync(ticket, ct);
        return ticket.ToDto();
    }

    public async Task<TicketDto> SetReleaseAsync(Guid ticketId, Guid actorId, string releaseVersion, CancellationToken ct = default)
    {
        var (ticket, actor) = await LoadReleaseEditorAsync(ticketId, actorId, ct);
        var release = Guard.Found(await _releases.FindByVersionAsync(releaseVersion.Trim(), ct), "Релиз не найден");
        ticket.SetRelease(release);
        await _tickets.SaveAsync(ticket, ct);
        return ticket.ToDto();
    }

    public async Task<CommentDto> AddCommentAsync(
        Guid ticketId, Guid actorId, string text, Guid? parentCommentId, CancellationToken ct = default)
    {
        var (ticket, actor) = await LoadAsync(ticketId, actorId, ct);
        var comment = parentCommentId is { } parentId
            ? ticket.AddReply(parentId, actor, text)
            : ticket.AddComment(actor, text);
        await _tickets.SaveAsync(ticket, ct);
        await _notifications.NotifyProjectMembersAsync(
            ticket.Project.Id, _ => $"Новый комментарий к тикету {Code(ticket)}", actor, ticket, ct);
        return comment.ToDto();
    }

    public async Task<AttachmentDto> AddAttachmentAsync(
        Guid ticketId, Guid actorId, AttachmentType type, string url, CancellationToken ct = default)
    {
        var (ticket, actor) = await LoadAsync(ticketId, actorId, ct);
        var attachment = ticket.AddAttachment(actor, type, url);
        await _tickets.SaveAsync(ticket, ct);
        return attachment.ToDto();
    }

    public async Task<AttachmentDto> RegisterUploadAsync(
        Guid uploaderId, string storageKey, string fileName, string contentType, long sizeBytes,
        CancellationToken ct = default)
    {
        var uploader = await RequireUserAsync(uploaderId, ct);
        Guard.Ensure(FileRules.IsValidStorageKey(storageKey), "Некорректный ключ файла");
        Guard.Ensure(
            FileRules.IsKnownContentType(contentType),
            "Неподдерживаемый тип содержимого");
        var type = contentType.StartsWith("image/") ? AttachmentType.SCREENSHOT
            : contentType == FileRules.TextPlain ? AttachmentType.LOG
            : AttachmentType.DOCUMENT;
        var attachment = Attachment.CreateUploaded(
            uploader, type, storageKey, fileName, contentType, sizeBytes);
        await _attachments.SaveAsync(attachment, ct);
        return attachment.ToDto();
    }

    public async Task<AttachmentDto> AttachUploadAsync(
        Guid ticketId, Guid actorId, Guid attachmentId, CancellationToken ct = default)
    {
        var (ticket, actor) = await LoadAsync(ticketId, actorId, ct);
        var (foundUpload, uploadedTicketId, _) = await _tickets.FindAttachmentAsync(attachmentId, ct);
        var uploaded = Guard.Found(foundUpload, "Загрузка не найдена");
        Guard.Ensure(uploadedTicketId is null, "Файл уже прикреплён к тикету", DomainErrorKind.Conflict);
        Guard.Ensure(
            uploaded.UploadedBy.Id == actor.Id,
            "Прикреплять можно только свои загрузки",
            DomainErrorKind.Forbidden);
        ticket.AddUploadedAttachment(uploaded);
        await _tickets.SaveAsync(ticket, ct);
        return uploaded.ToDto();
    }

    public async Task<Attachment> FindAttachmentAsync(Guid attachmentId, Guid actorId, CancellationToken ct = default)
    {
        var actor = await RequireUserAsync(actorId, ct);
        var (foundAttachment, _, foundTicket) = await _tickets.FindAttachmentAsync(attachmentId, ct);
        var attachment = Guard.Found(foundAttachment, "Вложение не найдено");

        if (attachment.TicketId is null)
        {
            Guard.Ensure(
                attachment.UploadedBy.Id == actor.Id,
                "Файл доступен только загрузившему",
                DomainErrorKind.Forbidden);
            return attachment;
        }

        var ticket = Guard.Found(foundTicket, "Тикет вложения не найден");
        Guard.Ensure(
            ticket.Project.Members.Any(m => m.User.Id == actor.Id),
            "Нет доступа к тикету",
            DomainErrorKind.Forbidden);
        return attachment;
    }

    public async Task RemoveCommentAsync(Guid ticketId, Guid actorId, Guid commentId, CancellationToken ct = default)
    {
        var (ticket, actor) = await LoadAsync(ticketId, actorId, ct);
        ticket.RemoveComment(commentId, actor);
        await _tickets.SaveAsync(ticket, ct);
    }

    public async Task<TicketDto> AttachMergeRequestAsync(Guid ticketId, Guid developerId, string url, CancellationToken ct = default)
    {
        var (ticket, developer) = await LoadAsync(ticketId, developerId, ct);
        ticket.SetMergeRequestUrl(developer, url);
        await _tickets.SaveAsync(ticket, ct);
        return ticket.ToDto();
    }

    private async Task<TicketDto> PersistTransitionAsync(
        Ticket ticket,
        User actor,
        TicketEventType type,
        string? note,
        CancellationToken ct = default,
        Guid? targetUserId = null)
    {
        var code = Code(ticket);
        string Message(User recipient) => type switch
        {
            TicketEventType.ASSIGNED => recipient.Id == targetUserId
                ? $"Вас назначили исполнителем тикета {code}"
                : $"Назначен исполнитель тикета {code}",
            TicketEventType.CLAIMED => recipient.Id == targetUserId
                ? $"Вы взяли тикет {code} себе"
                : $"Тикет {code} взят исполнителем из очереди",
            TicketEventType.UNASSIGNED => recipient.Id == targetUserId
                ? $"Вас сняли с тикета {code}"
                : $"Исполнитель снят с тикета {code}",
            TicketEventType.UPDATED => $"Обновлены данные тикета {code}",
            TicketEventType.TAKEN => $"Тикет {code} взят в работу",
            TicketEventType.DECLINED => $"Тикет {code} отклонён исполнителем",
            TicketEventType.FIX_SUBMITTED => $"Тикет {code} отправлен на проверку",
            TicketEventType.MR_CHANGES_REQUESTED => $"Запрошены изменения в MR тикета {code}",
            TicketEventType.REVIEW_STARTED => $"Начата проверка тикета {code}",
            TicketEventType.REOPENED => $"Тикет {code} возвращён на доработку",
            TicketEventType.CLOSED => $"Тикет {code} закрыт",
            TicketEventType.ARCHIVED => $"Тикет {code} перемещён в архив",
            TicketEventType.RESTORED => $"Тикет {code} восстановлен из архива",
            _ => $"Обновление тикета {code}",
        };

        await _transactions.RunAsync(async () =>
        {
            await _tickets.SaveAsync(ticket, ct);
            await _events.SaveAsync(new TicketEvent(ticket, actor, type, note), ct);
            await _notifications.NotifyProjectMembersAsync(ticket.Project.Id, Message, actor, ticket, ct);
        }, ct);
        return ticket.ToDto();
    }

    private static string Code(Ticket ticket) =>
        ticket.Id.ToString().Split('-')[0].ToUpperInvariant();

    private async Task<User> RequireUserAsync(Guid userId, CancellationToken ct) =>
        Guard.Found(await _users.FindByIdAsync(userId, ct), "Требуется вход", DomainErrorKind.Unauthenticated);

    private async Task<Project> RequireProjectAccessAsync(Guid projectId, User user, CancellationToken ct)
    {
        var project = Guard.Found(await _projects.FindByIdAsync(projectId, ct), "Проект не найден");
        Guard.Ensure(
            project.Members.Any(m => m.User.Id == user.Id),
            "Нет доступа к проекту",
            DomainErrorKind.Forbidden);
        return project;
    }

    private async Task<(Ticket Ticket, User Actor)> LoadAsync(Guid ticketId, Guid actorId, CancellationToken ct)
    {
        var actor = await RequireUserAsync(actorId, ct);
        var ticket = Guard.Found(await _tickets.FindByIdAsync(ticketId, ct), "Тикет не найден");
        Guard.Ensure(
            ticket.Project.Members.Any(m => m.User.Id == actor.Id),
            "Нет доступа к тикету",
            DomainErrorKind.Forbidden);
        return (ticket, actor);
    }

    private async Task<(Ticket Ticket, User Actor)> LoadManagedAsync(Guid ticketId, Guid actorId, CancellationToken ct)
    {
        var (ticket, actor) = await LoadAsync(ticketId, actorId, ct);
        Guard.Ensure(
            ticket.Project.Members.Any(m => m.User.Id == actor.Id && m.HasRole(Role.PROJECT_MANAGER)),
            "Требуется менеджер",
            DomainErrorKind.Forbidden);
        Guard.Ensure(ticket.Status != TicketStatus.ARCHIVED, "Архивный тикет неизменяем", DomainErrorKind.Conflict);
        return (ticket, actor);
    }

    private async Task<(Ticket Ticket, User Actor)> LoadReleaseEditorAsync(Guid ticketId, Guid actorId, CancellationToken ct)
    {
        var (ticket, actor) = await LoadAsync(ticketId, actorId, ct);
        var isManager = ticket.Project.Members.Any(m => m.User.Id == actor.Id && m.HasRole(Role.PROJECT_MANAGER));
        var isTesterOnReview = ticket.Project.Members.Any(m => m.User.Id == actor.Id && m.HasRole(Role.TESTER))
            && ticket.Status == TicketStatus.READY_FOR_REVIEW;
        Guard.Ensure(
            isManager || isTesterOnReview,
            "Выбрать релиз может менеджер или проверяющий тестировщик",
            DomainErrorKind.Forbidden);
        Guard.Ensure(ticket.Status != TicketStatus.ARCHIVED, "Архивный тикет неизменяем", DomainErrorKind.Conflict);
        return (ticket, actor);
    }
}
