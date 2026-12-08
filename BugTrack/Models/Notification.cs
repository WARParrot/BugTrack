namespace BugTrack.Models;

public class Notification : Entity
{
    private Notification() { }

    public Notification(User recipient, string message, User? actor = null, Ticket? ticket = null)
    {
        Recipient = recipient ?? throw new ArgumentNullException(nameof(recipient));
        Message = Guard.Text(message, "Уведомление", 1000);
        Actor = actor;
        Ticket = ticket;
        CreatedAt = DateTime.UtcNow;
    }

    public User Recipient { get; private set; } = null!;
    public User? Actor { get; private set; }
    public Ticket? Ticket { get; private set; }
    public string Message { get; private set; } = null!;
    public bool IsRead { get; private set; }
    public DateTime CreatedAt { get; private set; }

    public void MarkAsRead() => IsRead = true;
}
