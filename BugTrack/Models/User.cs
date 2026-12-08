namespace BugTrack.Models;

public class User : Entity
{
    private User() { }

    public User(string firstName, string lastName, string? patronymic, Email email, string passwordHash)
    {
        FirstName = Guard.Text(firstName, "Имя", 100);
        LastName = Guard.Text(lastName, "Фамилия", 100);
        Patronymic = string.IsNullOrWhiteSpace(patronymic)
            ? null
            : Guard.Text(patronymic, "Отчество", 100);
        Email = email ?? throw new ArgumentNullException(nameof(email));
        PasswordHash = Guard.Text(passwordHash, "Хеш пароля", 512);
        FullName = string.Join(' ', new[] { FirstName, LastName, Patronymic }.Where(p => !string.IsNullOrEmpty(p)));
        CreatedAt = DateTime.UtcNow;
    }

    public string FirstName { get; private set; } = null!;
    public string LastName { get; private set; } = null!;
    public string? Patronymic { get; private set; }
    public string FullName { get; private set; } = null!;
    public Email Email { get; private set; } = null!;
    public string PasswordHash { get; private set; } = null!;
    public bool IsAdmin { get; private set; }
    public DateTime CreatedAt { get; private set; }

    public int SessionVersion { get; private set; }

    /// <summary>
    /// Создаёт администратора из строки «Имя Фамилия Отчество» (отчество и фамилия необязательны).
    /// </summary>
    public static User CreateAdmin(string fullName, Email email, string passwordHash)
    {
        var parts = (fullName ?? string.Empty).Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var firstName = parts.ElementAtOrDefault(0) ?? string.Empty;
        var user = new User(
            firstName,
            parts.ElementAtOrDefault(1) ?? firstName,
            parts.ElementAtOrDefault(2),
            email,
            passwordHash);
        user.FullName = Guard.Text(fullName, "Имя", 150);
        user.IsAdmin = true;
        return user;
    }

    public void ChangePassword(string newHash) => PasswordHash = Guard.Text(newHash, "Хеш пароля", 512);

    public void InvalidateSessions() => SessionVersion++;
}
