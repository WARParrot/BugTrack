using BugTrack.DTO.Responses;
using BugTrack.Infrastructure;
using BugTrack.Models;
using BugTrack.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace BugTrack.Controllers;

[Route("api/files")]
public sealed class FilesController : ApiControllerBase
{
    private readonly IFileStorage _storage;
    private readonly ITicketService _tickets;

    public FilesController(IFileStorage storage, ITicketService tickets)
    {
        _storage = storage;
        _tickets = tickets;
    }

    [HttpPost]
    [RequestSizeLimit(FileRules.MaxSizeBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = FileRules.MaxSizeBytes)]
    public async Task<IActionResult> Upload(IFormFile file, CancellationToken ct)
    {
        if (file is null || file.Length == 0)
            return BadRequest(new ErrorResponse("Файл не выбран"));
        if (file.Length > FileRules.MaxSizeBytes)
            return BadRequest(new ErrorResponse($"Файл больше {FileRules.MaxSizeBytes / (1024 * 1024)} МБ"));

        await using var content = file.OpenReadStream();
        var contentType = FileRules.DetectContentType(content);
        if (contentType is null)
            return BadRequest(new ErrorResponse(
                "Формат не поддерживается — загрузите изображение (PNG, JPEG, GIF, WebP), PDF, zip или текст"));

        var storageKey = await _storage.SaveAsync(content, FileRules.SafeExtension(file.FileName), ct);
        try
        {
            var attachment = await _tickets.RegisterUploadAsync(
                CurrentUserId,
                storageKey,
                FileRules.SafeFileName(file.FileName),
                contentType,
                file.Length,
                ct);
            return StatusCode(StatusCodes.Status201Created, new FileUploadResponse(attachment));
        }
        catch
        {
            try { await _storage.DeleteAsync(storageKey, ct); } catch {}
            throw;
        }
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Download(Guid id, CancellationToken ct)
    {
        var attachment = await _tickets.FindAttachmentAsync(id, CurrentUserId, ct);

        if (attachment.StorageKey is not { } key)
            return BadRequest(new ErrorResponse("Вложение является внешней ссылкой"));

        var stream = await _storage.OpenAsync(key, ct);
        if (stream is null)
            return NotFound(new ErrorResponse("Файл не найден в хранилище"));

        var inline = attachment.ContentType is FileRules.Png or FileRules.Jpeg
            or FileRules.Gif or FileRules.Webp or FileRules.Pdf;
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        Response.Headers.ContentDisposition =
            $"{(inline ? "inline" : "attachment")}; filename=\"{SanitizeHeader(attachment.DisplayName)}\""
            + $"; filename*=UTF-8''{Uri.EscapeDataString(attachment.DisplayName)}";

        return File(stream, attachment.ContentType ?? "application/octet-stream");
    }

    private static string SanitizeHeader(string fileName) =>
        new(fileName.Select(c => char.IsAscii(c) && c is not '"' and not '\\' ? c : '_').ToArray());
}
