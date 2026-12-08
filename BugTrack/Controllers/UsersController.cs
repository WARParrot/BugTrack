using BugTrack.DTO.Responses;
using BugTrack.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace BugTrack.Controllers;

[Route("api/users")]
public sealed class UsersController : ApiControllerBase
{
    private readonly IAuthenticationService _auth;

    public UsersController(IAuthenticationService auth) => _auth = auth;

    [HttpGet]
    public async Task<ActionResult<UsersResponse>> List(CancellationToken ct) =>
        new UsersResponse(await _auth.ListUsersAsync(ct));
}
