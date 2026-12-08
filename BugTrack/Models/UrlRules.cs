namespace BugTrack.Models;

internal static class UrlRules
{
    public const int MaxLength = 2048;

    public static bool IsPlainHttp(string url) =>
        url.Length <= MaxLength
        && Uri.TryCreate(url, UriKind.Absolute, out var uri)
        && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps)
        && uri.Host.Length > 0
        && uri.UserInfo.Length == 0;

    public static bool IsRepositoryUrl(string url)
    {
        // SCP-подобная запись: user@host/path... нет — user@host:path/to/repo.git,
        // где хост стоит перед двоеточием, а путь после него.
        if (Uri.TryCreate(url, UriKind.Absolute, out var uri))
            return uri.Scheme switch
            {
                "https" => uri.UserInfo.Length == 0,
                "ssh" => !uri.UserInfo.Contains(':'),
                _ => false,
            };

        if (url.Length > MaxLength) return false;
        var colon = url.IndexOf(':');
        if (colon <= 0 || colon == url.Length - 1) return false;
        var userHost = url[..colon];        // «git@git.company.ru»
        var path = url[(colon + 1)..];      // «payments/pay.git»
        var atSign = userHost.LastIndexOf('@');
        if (atSign <= 0 || atSign == userHost.Length - 1) return false;
        var host = userHost[(atSign + 1)..];
        return host.Length > 0
            && !userHost.Contains(' ')
            && !host.Contains(' ')
            && !path.StartsWith('/')
            && !path.Contains('\\')
            && !path.Contains(' ')
            && path.Contains('/');
    }
}
