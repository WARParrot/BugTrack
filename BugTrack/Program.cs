using BugTrack.Data;
using BugTrack.Infrastructure;
using BugTrack.Models;
using BugTrack.DTO.Responses;
using Microsoft.AspNetCore.DataProtection;
using AuthService = BugTrack.Services.Interfaces.IAuthenticationService;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;
var production = builder.Environment.IsProduction();

if (production && (string.IsNullOrWhiteSpace(config["Admin:Email"]) || string.IsNullOrWhiteSpace(config["Admin:Password"])))
    throw new InvalidOperationException("Admin:Email и Admin:Password обязательны в production");

builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = FileRules.MaxSizeBytes + 64 * 1024;
});

builder.Services.AddDataAccess(config);
builder.Services.AddBugTrackServices();
builder.Services.AddApiControllers();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddDataProtection()
    .SetApplicationName("BugTrack")
    .PersistKeysToFileSystem(new DirectoryInfo(config["DataProtection:KeysPath"] ?? ".data/keys"));
builder.Services.AddCookieSession(production);

var allowedOrigins = config.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
if (allowedOrigins.Length > 0)
    builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
        policy.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

var app = builder.Build();

await using (var scope = app.Services.CreateAsyncScope())
{
    await scope.ServiceProvider.GetRequiredService<IDatabaseInitializer>().InitializeAsync();

    var adminEmail = config["Admin:Email"];
    var adminPassword = config["Admin:Password"];
    if (!string.IsNullOrWhiteSpace(adminEmail) && !string.IsNullOrWhiteSpace(adminPassword))
        await scope.ServiceProvider.GetRequiredService<AuthService>()
            .EnsureAdminAsync(config["Admin:Name"] ?? "Администратор", adminEmail, adminPassword);
}

app.UseExceptionHandler(_ => { });
if (allowedOrigins.Length > 0) app.UseCors();

app.Use(async (context, next) =>
{
    if (context.Request.ContentLength > FileRules.MaxSizeBytes + 64 * 1024)
    {
        context.Response.StatusCode = StatusCodes.Status413RequestEntityTooLarge;
        await context.Response.WriteAsJsonAsync(
            new ErrorResponse($"Файл больше {FileRules.MaxSizeBytes / (1024 * 1024)} МБ"));
        return;
    }
    await next();
});

app.UseDefaultFiles();
app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();

public partial class Program;
