using BugTrack.Models.Enums;

namespace BugTrack.Models;

public class Ticket : Entity
{
    private readonly List<Comment> _comments = new();
    private readonly List<Attachment> _attachments = new();

    private Ticket() { }

    public Ticket(
        Project project,
        User reporter,
        string title,
        string description,
        TicketPriority priority,
        string stepsToReproduce = "")
    {
        Project = project ?? throw new ArgumentNullException(nameof(project));
        Reporter = reporter ?? throw new ArgumentNullException(nameof(reporter));
        Title = Guard.Text(title, "Название", 200);
        Description = Guard.Text(description, "Описание");
        Guard.DefinedEnum(priority, "Неизвестный приоритет");
        Priority = priority;
        StepsToReproduce = Guard.Text(stepsToReproduce, "Шаги", 10000, allowEmpty: true);
        Status = TicketStatus.OPEN;
        CreatedAt = DateTime.UtcNow;
        UpdatedAt = CreatedAt;
    }

    public int Number { get; private set; }
    public Project Project { get; private set; } = null!;
    public User Reporter { get; private set; } = null!;
    public User? Assignee { get; private set; }
    public User? Reviewer { get; private set; }
    public string Title { get; private set; } = null!;
    public string Description { get; private set; } = null!;
    public string StepsToReproduce { get; private set; } = "";
    public TicketStatus Status { get; private set; }
    public TicketPriority Priority { get; private set; }
    public Deadline? Deadline { get; private set; }
    public Release? Release { get; private set; }
    public string? MergeRequestUrl { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime UpdatedAt { get; private set; }

    public int Revision { get; private set; }

    public IReadOnlyCollection<Comment> Comments => _comments;

    public IReadOnlyCollection<Attachment> Attachments => _attachments;

    public void Assign(User manager, User developer)
    {
        RequireRole(manager, Role.PROJECT_MANAGER);
        RequireRole(developer, Role.DEVELOPER);
        Guard.Ensure(
            Status is TicketStatus.OPEN or TicketStatus.REOPENED,
            "Назначение доступно до начала работы",
            DomainErrorKind.Conflict);
        Assignee = developer;
        Touch();
    }

    public void TakeOn(User developer)
    {
        RequireAssignedDeveloper(developer);
        Guard.Ensure(
            Status is TicketStatus.OPEN or TicketStatus.REOPENED,
            "Тикет нельзя взять в работу",
            DomainErrorKind.Conflict);
        Status = TicketStatus.IN_PROGRESS;
        Touch();
    }

    public void Claim(User developer)
    {
        RequireRole(developer, Role.DEVELOPER);
        Guard.Ensure(
            Status == TicketStatus.OPEN,
            "Захватить можно только нераспределённый тикет",
            DomainErrorKind.Conflict);
        Guard.Ensure(Assignee is null, "У тикета уже есть исполнитель", DomainErrorKind.Conflict);
        Assignee = developer;
        Touch();
    }

    public void Unassign(User manager, string reason)
    {
        RequireRole(manager, Role.PROJECT_MANAGER);
        Guard.Text(reason, "Причина снятия", 2000);
        Guard.Ensure(
            Status is TicketStatus.OPEN or TicketStatus.REOPENED or TicketStatus.IN_PROGRESS,
            "Снять исполнителя можно до отправки исправления",
            DomainErrorKind.Conflict);
        Guard.Ensure(Assignee is not null, "У тикета нет исполнителя", DomainErrorKind.Conflict);
        Assignee = null;
        Touch();
    }

    public void Decline(User developer, string reason)
    {
        RequireAssignedDeveloper(developer);
        Guard.Text(reason, "Причина отказа", 2000);
        Guard.Ensure(
            Status is TicketStatus.OPEN or TicketStatus.REOPENED or TicketStatus.IN_PROGRESS,
            "Нельзя отказаться от этого тикета",
            DomainErrorKind.Conflict);
        Status = TicketStatus.OPEN;
        Assignee = null;
        Touch();
    }

    public void SubmitFix(User developer, string mrUrl)
    {
        RequireAssignedDeveloper(developer);
        Guard.Ensure(
            Status == TicketStatus.IN_PROGRESS,
            "Сначала возьмите тикет в работу",
            DomainErrorKind.Conflict);
        var url = (mrUrl ?? string.Empty).Trim();
        Guard.Ensure(UrlRules.IsPlainHttp(url), "Укажите HTTP(S) URL Merge Request");
        MergeRequestUrl = url;
        Status = TicketStatus.READY_FOR_REVIEW;
        Touch();
    }

    public void SetMergeRequestUrl(User developer, string url)
    {
        RequireAssignedDeveloper(developer);
        Guard.Ensure(
            Status == TicketStatus.IN_PROGRESS,
            "Прикрепить MR можно только к тикету в работе",
            DomainErrorKind.Conflict);
        var clean = (url ?? string.Empty).Trim();
        Guard.Ensure(UrlRules.IsPlainHttp(clean), "Укажите HTTP(S) URL Merge Request");
        MergeRequestUrl = clean;
        Touch();
    }

    public void StartReview(User tester)
    {
        RequireRole(tester, Role.TESTER);
        Guard.Ensure(
            Status == TicketStatus.READY_FOR_REVIEW,
            "Проверка доступна для тикетов на проверке",
            DomainErrorKind.Conflict);
        Reviewer = tester;
        Touch();
    }

    public void Close(User tester)
    {
        RequireRole(tester, Role.TESTER);
        Guard.Ensure(
            Status == TicketStatus.READY_FOR_REVIEW,
            "Тикет не ожидает проверки",
            DomainErrorKind.Conflict);
        Status = TicketStatus.CLOSED;
        Touch();
    }

    public void Reopen(User tester, string reason)
    {
        RequireRole(tester, Role.TESTER);
        Guard.Text(reason, "Причина доработки", 2000);
        Guard.Ensure(
            Status == TicketStatus.READY_FOR_REVIEW,
            "Возврат доступен на проверке",
            DomainErrorKind.Conflict);
        Status = TicketStatus.REOPENED;
        Reviewer = null;
        Touch();
    }

    public void Archive(User manager)
    {
        RequireRole(manager, Role.PROJECT_MANAGER);
        Guard.Ensure(
            Status == TicketStatus.CLOSED,
            "Архивировать можно закрытый тикет",
            DomainErrorKind.Conflict);
        Status = TicketStatus.ARCHIVED;
        Touch();
    }

    public void Restore(User manager)
    {
        RequireRole(manager, Role.PROJECT_MANAGER);
        Guard.Ensure(
            Status == TicketStatus.ARCHIVED,
            "Восстановить можно архивный тикет",
            DomainErrorKind.Conflict);
        Status = TicketStatus.CLOSED;
        Touch();
    }

    public void SetRelease(Release release)
    {
        RequireNotArchived();
        Release = release ?? throw new ArgumentNullException(nameof(release));
        Touch();
    }

    public void SetDeadline(Deadline deadline)
    {
        RequireNotArchived();
        Deadline = deadline ?? throw new ArgumentNullException(nameof(deadline));
        Touch();
    }

    public void SetPriority(TicketPriority priority)
    {
        RequireNotArchived();
        Guard.DefinedEnum(priority, "Неизвестный приоритет");
        Priority = priority;
        Touch();
    }

    public void UpdateDetails(User actor, string title, string description, string stepsToReproduce)
    {
        Guard.Ensure(
            Status is not (TicketStatus.CLOSED or TicketStatus.ARCHIVED),
            "Данные закрытого или архивного тикета неизменяемы",
            DomainErrorKind.Conflict);
        Guard.Ensure(
            Reporter.Id == actor.Id || CanModerate(actor),
            "Обновлять данные тикета может автор или менеджер",
            DomainErrorKind.Forbidden);
        Title = Guard.Text(title, "Название", 200);
        Description = Guard.Text(description, "Описание");
        StepsToReproduce = Guard.Text(stepsToReproduce, "Шаги", 10000, allowEmpty: true);
        Touch();
    }

    public void RequestMrChanges(User tester, string reason)
    {
        RequireRole(tester, Role.TESTER);
        Guard.Text(reason, "Комментарий к MR", 2000);
        Guard.Ensure(
            Status == TicketStatus.READY_FOR_REVIEW,
            "Запросить изменения можно для тикета на проверке",
            DomainErrorKind.Conflict);
        Guard.Ensure(MergeRequestUrl is not null, "К тикету не прикреплён Merge Request", DomainErrorKind.Conflict);
        Status = TicketStatus.REOPENED;
        Reviewer = null;
        Touch();
    }

    public Comment AddComment(User author, string text)
    {
        RequireNotArchived();
        RequireMember(author, "Нет доступа к обсуждению");
        var comment = new Comment(author, text);
        _comments.Add(comment);
        Touch();
        return comment;
    }

    public Comment AddReply(Guid parentId, User author, string text)
    {
        RequireNotArchived();
        RequireMember(author, "Нет доступа к обсуждению");
        var parent = _comments.FirstOrDefault(c => c.Id == parentId);
        Guard.Ensure(parent is not null, "Родительский комментарий не найден в тикете");
        var reply = parent.AddReply(author, text);
        _comments.Add(reply);
        Touch();
        return reply;
    }

    public Comment RemoveComment(Guid commentId, User actor)
    {
        RequireNotArchived();
        RequireMember(actor, "Нет доступа к обсуждению");
        var comment = _comments.FirstOrDefault(c => c.Id == commentId);
        Guard.Found(comment, "Комментарий не найден в тикете");
        Guard.Ensure(
            comment.Author.Id == actor.Id || CanModerate(actor),
            "Удалять можно только свои комментарии",
            DomainErrorKind.Forbidden);
        var parent = comment.Parent;
        if (parent is null)
        {
            Guard.Ensure(
                comment.Replies.Count == 0,
                "Сначала удалите ответы на комментарий",
                DomainErrorKind.Conflict);
            _comments.Remove(comment);
        }
        else
        {
            parent.RemoveReply(comment);
        }
        Touch();
        return comment;
    }

    private bool CanModerate(User actor) =>
        actor.IsAdmin
        || Project.Members.Any(m => m.User.Id == actor.Id && m.HasRole(Role.PROJECT_MANAGER));

    public Attachment AddAttachment(User uploader, AttachmentType type, string url)
    {
        RequireNotArchived();
        RequireMember(uploader, "Нет доступа к вложениям");
        var attachment = Attachment.CreateLink(uploader, type, url);
        _attachments.Add(attachment);
        Touch();
        return attachment;
    }

    public Attachment AddUploadedAttachment(Attachment uploaded)
    {
        RequireNotArchived();
        Guard.Ensure(uploaded.IsUploadedFile, "Вложение не является загруженным файлом", DomainErrorKind.Validation);
        uploaded.MarkAttached(Id);
        _attachments.Add(uploaded);
        Touch();
        return uploaded;
    }

    private void Touch()
    {
        UpdatedAt = DateTime.UtcNow;
        Revision++;
    }

    public void AssignNumber(int number)
    {
        Guard.Ensure(Number == 0, "Номер тикета уже назначен", DomainErrorKind.Conflict);
        Guard.Ensure(number > 0, "Некорректный номер тикета");
        Number = number;
    }

    private void RequireNotArchived() =>
        Guard.Ensure(Status != TicketStatus.ARCHIVED, "Архивный тикет неизменяем", DomainErrorKind.Conflict);

    private void RequireMember(User user, string message) =>
        Guard.Ensure(Project.Members.Any(m => m.User.Id == user.Id), message, DomainErrorKind.Forbidden);

    private void RequireRole(User user, Role role) =>
        Guard.Ensure(
            Project.Members.Any(m => m.User.Id == user.Id && m.HasRole(role)),
            "Недостаточно прав для действия",
            DomainErrorKind.Forbidden);

    private void RequireAssignedDeveloper(User developer)
    {
        RequireRole(developer, Role.DEVELOPER);
        Guard.Ensure(
            Assignee?.Id == developer.Id,
            "Действие доступно назначенному разработчику",
            DomainErrorKind.Forbidden);
    }
}
