using BugTrack.DTO.Requests;
using BugTrack.DTO.Responses;
using BugTrack.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace BugTrack.Controllers;

[Route("api")]
public sealed class TicketsController : ApiControllerBase
{
    private readonly ITicketService _tickets;

    public TicketsController(ITicketService tickets) => _tickets = tickets;

    [HttpGet("projects/{projectId}/tickets")]
    public async Task<ActionResult<TicketsResponse>> List(Guid projectId, CancellationToken ct) =>
        new TicketsResponse(await _tickets.ListAsync(projectId, CurrentUserId, ct));

    [HttpGet("projects/{projectId}/tickets/page/{page:int}")]
    public async Task<ActionResult<PagedTicketsResponse>> ListPaged(
        Guid projectId, int page, [FromQuery] int? pageSize, [FromQuery] string? status,
        [FromQuery] bool? assigned, [FromQuery] bool? fixedOnly, CancellationToken ct) =>
        new PagedTicketsResponse(await _tickets.ListPagedAsync(
            projectId, CurrentUserId, page, pageSize ?? 25, status, assigned, fixedOnly, ct));

    [HttpGet("projects/{projectId}/tickets/counts")]
    public async Task<ActionResult<TicketCountsResponse>> Counts(Guid projectId, CancellationToken ct) =>
        new TicketCountsResponse(await _tickets.CountByStatusAsync(projectId, CurrentUserId, ct));

    [HttpPost("projects/{projectId}/tickets")]
    public async Task<ActionResult<TicketResponse>> Create(Guid projectId, CreateTicketRequest request, CancellationToken ct)
    {
        var ticket = await _tickets.CreateTicketAsync(
            projectId, CurrentUserId, request.Title, request.Description,
            request.Priority!.Value, request.StepsToReproduce, ct);
        return StatusCode(StatusCodes.Status201Created, new TicketResponse(ticket));
    }

    [HttpGet("tickets/{id}")]
    public async Task<ActionResult<TicketResponse>> Get(Guid id, CancellationToken ct) =>
        new TicketResponse(await _tickets.GetAsync(id, CurrentUserId, ct));

    [HttpGet("tickets/{id}/events")]
    public async Task<ActionResult<TicketEventsResponse>> History(Guid id, CancellationToken ct) =>
        new TicketEventsResponse(await _tickets.HistoryAsync(id, CurrentUserId, ct));

    [HttpPost("tickets/{id}/assign")]
    public async Task<ActionResult<TicketResponse>> Assign(Guid id, AssignTicketRequest request, CancellationToken ct) =>
        new TicketResponse(await _tickets.AssignTicketAsync(id, CurrentUserId, request.UserId!.Value, ct));

    // «Снять назначение разработчика на тикет» (диаграмма use cases).
    [HttpPost("tickets/{id}/unassign")]
    public async Task<ActionResult<TicketResponse>> Unassign(Guid id, ReasonRequest request, CancellationToken ct) =>
        new TicketResponse(await _tickets.UnassignTicketAsync(id, CurrentUserId, request.Reason, ct));

    // «Обновить данные тикета» (BugFixActivity: тестировщик решил обновить данные тикета).
    [HttpPut("tickets/{id}")]
    public async Task<ActionResult<TicketResponse>> UpdateDetails(Guid id, UpdateTicketRequest request, CancellationToken ct) =>
        new TicketResponse(await _tickets.UpdateTicketAsync(
            id, CurrentUserId, request.Title, request.Description, request.StepsToReproduce, ct));

    [HttpPost("tickets/{id}/take")]
    public async Task<ActionResult<TicketResponse>> Take(Guid id, CancellationToken ct) =>
        new TicketResponse(await _tickets.TakeOnAsync(id, CurrentUserId, ct));

    // Самостоятельный захват нераспределённого тикета разработчиком.
    [HttpPost("tickets/{id}/claim")]
    public async Task<ActionResult<TicketResponse>> Claim(Guid id, CancellationToken ct) =>
        new TicketResponse(await _tickets.ClaimTicketAsync(id, CurrentUserId, ct));

    [HttpPost("tickets/{id}/decline")]
    public async Task<ActionResult<TicketResponse>> Decline(Guid id, ReasonRequest request, CancellationToken ct) =>
        new TicketResponse(await _tickets.DeclineTicketAsync(id, CurrentUserId, request.Reason, ct));

    [HttpPost("tickets/{id}/submit-fix")]
    public async Task<ActionResult<TicketResponse>> SubmitFix(Guid id, SubmitFixRequest request, CancellationToken ct) =>
        new TicketResponse(await _tickets.SubmitFixAsync(id, CurrentUserId, request.Url, ct));

    [HttpPost("tickets/{id}/close")]
    public async Task<ActionResult<TicketResponse>> Close(Guid id, CancellationToken ct) =>
        new TicketResponse(await _tickets.VerifyAndCloseAsync(id, CurrentUserId, ct));

    [HttpPost("tickets/{id}/start-review")]
    public async Task<ActionResult<TicketResponse>> StartReview(Guid id, CancellationToken ct) =>
        new TicketResponse(await _tickets.StartReviewAsync(id, CurrentUserId, ct));

    [HttpPost("tickets/{id}/reopen")]
    public async Task<ActionResult<TicketResponse>> Reopen(Guid id, ReasonRequest request, CancellationToken ct) =>
        new TicketResponse(await _tickets.RequestReworkAsync(id, CurrentUserId, request.Reason, ct));

    // «Запросить изменения в MR» (use cases, extend «Открыть тикет на проверке»).
    [HttpPost("tickets/{id}/mr-changes")]
    public async Task<ActionResult<TicketResponse>> RequestMrChanges(Guid id, ReasonRequest request, CancellationToken ct) =>
        new TicketResponse(await _tickets.RequestMrChangesAsync(id, CurrentUserId, request.Reason, ct));

    [HttpPost("tickets/{id}/archive")]
    public async Task<ActionResult<TicketResponse>> Archive(Guid id, CancellationToken ct) =>
        new TicketResponse(await _tickets.ArchiveAsync(id, CurrentUserId, ct));

    [HttpPost("tickets/{id}/restore")]
    public async Task<ActionResult<TicketResponse>> Restore(Guid id, CancellationToken ct) =>
        new TicketResponse(await _tickets.RestoreTicketAsync(id, CurrentUserId, ct));

    [HttpDelete("tickets/{id}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await _tickets.DeleteTicketAsync(id, CurrentUserId, ct);
        return NoContent();
    }

    [HttpPut("tickets/{id}/release")]
    public async Task<ActionResult<TicketResponse>> SetRelease(Guid id, SetReleaseRequest request, CancellationToken ct) =>
        new TicketResponse(await _tickets.SetReleaseAsync(id, CurrentUserId, request.Version, ct));

    [HttpPut("tickets/{id}/priority")]
    public async Task<ActionResult<TicketResponse>> SetPriority(Guid id, SetPriorityRequest request, CancellationToken ct) =>
        new TicketResponse(await _tickets.SetPriorityAsync(id, CurrentUserId, request.Priority!.Value, ct));

    [HttpPut("tickets/{id}/deadline")]
    public async Task<ActionResult<TicketResponse>> SetDeadline(Guid id, SetDeadlineRequest request, CancellationToken ct) =>
        new TicketResponse(await _tickets.SetDeadlineAsync(id, CurrentUserId, request.Deadline!.Value, ct));

    [HttpPost("tickets/{id}/comments")]
    public async Task<ActionResult<CommentResponse>> AddComment(Guid id, AddCommentRequest request, CancellationToken ct)
    {
        var comment = await _tickets.AddCommentAsync(id, CurrentUserId, request.Text, request.ParentId, ct);
        return StatusCode(StatusCodes.Status201Created, new CommentResponse(comment));
    }

    [HttpDelete("tickets/{id}/comments/{commentId}")]
    public async Task<IActionResult> RemoveComment(Guid id, Guid commentId, CancellationToken ct)
    {
        await _tickets.RemoveCommentAsync(id, CurrentUserId, commentId, ct);
        return NoContent();
    }

    [HttpPost("tickets/{id}/merge-request")]
    public async Task<ActionResult<TicketResponse>> AttachMergeRequest(Guid id, SubmitFixRequest request, CancellationToken ct) =>
        new TicketResponse(await _tickets.AttachMergeRequestAsync(id, CurrentUserId, request.Url, ct));

    [HttpPost("tickets/{id}/attachments")]
    public async Task<ActionResult<AttachmentResponse>> AddAttachment(Guid id, AddAttachmentRequest request, CancellationToken ct)
    {
        var attachment = await _tickets.AddAttachmentAsync(id, CurrentUserId, request.Type!.Value, request.Url, ct);
        return StatusCode(StatusCodes.Status201Created, new AttachmentResponse(attachment));
    }

    // Прикрепить ранее загруженный файл (POST /api/files) к тикету.
    [HttpPost("tickets/{id}/attachments/upload")]
    public async Task<ActionResult<AttachmentResponse>> AttachUploaded(Guid id, AttachUploadRequest request, CancellationToken ct)
    {
        var attachment = await _tickets.AttachUploadAsync(id, CurrentUserId, request.AttachmentId!.Value, ct);
        return StatusCode(StatusCodes.Status201Created, new AttachmentResponse(attachment));
    }
}
