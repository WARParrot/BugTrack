using BugTrack.Models.Enums;

namespace BugTrack.Models;

public class Attachment : Entity
{
    public const int MaxFileBytes = 10 * 1024 * 1024;

    private Attachment() { }

    private Attachment(User uploader, AttachmentType type)
    {
        UploadedBy = uploader ?? throw new ArgumentNullException(nameof(uploader));
        Guard.DefinedEnum(type, "Неизвестный тип вложения");
        Type = type;
        UploadedAt = DateTime.UtcNow;
    }

    public static Attachment CreateLink(User uploader, AttachmentType type, string url)
    {
        var attachment = new Attachment(uploader, type);
        attachment.Url = (url ?? string.Empty).Trim();
        Guard.Ensure(UrlRules.IsPlainHttp(attachment.Url), "Укажите HTTP(S) URL вложения без пароля");
        return attachment;
    }

    public static Attachment CreateUploaded(
        User uploader, AttachmentType type, string storageKey, string fileName, string contentType, long sizeBytes)
    {
        var attachment = new Attachment(uploader, type)
        {
            SizeBytes = sizeBytes,
        };
        attachment.StorageKey = Guard.Text(storageKey, "Ключ файла", 200);
        attachment.FileName = Guard.Text(fileName, "Имя файла", 255);
        attachment.ContentType = Guard.Text(contentType, "Тип содержимого", 100);
        Guard.Ensure(sizeBytes > 0, "Файл пуст");
        Guard.Ensure(sizeBytes <= MaxFileBytes, $"Файл больше {MaxFileBytes / (1024 * 1024)} МБ");
        return attachment;
    }

    public AttachmentType Type { get; private set; }
    public string? Url { get; private set; }
    public string? StorageKey { get; private set; }
    public string? FileName { get; private set; }
    public string? ContentType { get; private set; }
    public long? SizeBytes { get; private set; }

    public Guid? TicketId { get; private set; }

    public User UploadedBy { get; private set; } = null!;
    public DateTime UploadedAt { get; private set; }

    public bool IsUploadedFile => StorageKey is not null;

    public string DisplayName => FileName ?? Url ?? string.Empty;

    internal void MarkAttached(Guid ticketId)
    {
        Guard.Ensure(TicketId is null, "Файл уже прикреплён к тикету", DomainErrorKind.Conflict);
        TicketId = ticketId;
    }
}
