import json
import http.cookiejar
import urllib.error
import urllib.request
import uuid

BASE = "http://127.0.0.1:3001"


class Client:
    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def call(self, method, path, body=None):
        data = json.dumps(body).encode("utf-8") if body is not None else None
        req = urllib.request.Request(BASE + path, data=data, method=method)
        if data is not None:
            req.add_header("Content-Type", "application/json")
        try:
            with self.opener.open(req) as res:
                return res.status, json.loads(res.read().decode() or "null")
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read().decode() or "null")


admin = Client()
admin.call("POST", "/api/auth/login", {"email": "admin@example.org", "password": "Admin-Password-123"})

for email, first, last, role in [
    ("irina2@x.test", "Ирина", "Волкова", "PROJECT_MANAGER"),
    ("mikhail2@x.test", "Михаил", "Кузнецов", "DEVELOPER"),
    ("anna2@x.test", "Анна", "Тарасова", "TESTER"),
]:
    s, _ = admin.call("POST", "/api/auth/register", {
        "firstName": first, "lastName": last, "email": email, "password": "Password-123456"})
    print("register", email, s)

# регистрация перевыпускает cookie сессии — возвращаемся под админом
admin.call("POST", "/api/auth/login", {"email": "admin@example.org", "password": "Admin-Password-123"})

s, proj = admin.call("POST", "/api/projects", {
    "name": "Платёжная система",
    "description": "Команда принимает и проверяет платёжные webhook-события.",
    "members": [
        {"email": "irina2@x.test", "role": "PROJECT_MANAGER"},
        {"email": "mikhail2@x.test", "role": "DEVELOPER"},
        {"email": "anna2@x.test", "role": "TESTER"},
    ],
    "repository": {"name": "pay", "url": "ssh://git@git.local/team/pay.git"},
})
pid = proj["project"]["id"]
print("project", s, pid)

s, ticket = admin.call("POST", f"/api/projects/{pid}/tickets", {
    "title": "Не проходят платежи по карте", "description": "Webhook возвращает 500", "priority": "HIGH"})
print("ticket", s)

irina = Client()
irina.call("POST", "/api/auth/login", {"email": "irina2@x.test", "password": "Password-123456"})
s, notifs = irina.call("GET", "/api/notifications")
print("irina unread:", sum(1 for n in notifs["notifications"] if not n["isRead"]))
for n in notifs["notifications"]:
    print("  -", n["message"])
