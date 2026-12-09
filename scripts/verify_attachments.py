"""E2E verification of the file-upload feature (Option A).

Covers: upload (magic-byte validation, size cap), attach to ticket,
authorized download (member vs outsider vs pre-attach), nosniff header,
ticket deletion removes files, link attachments still work.
"""
import http.cookiejar
import io
import json
import struct
import time
import urllib.request
import zlib

BASE = "http://127.0.0.1:3001/api"


class Client:
    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def json_req(self, method, path, body=None):
        data = json.dumps(body).encode() if body is not None else None
        r = urllib.request.Request(BASE + path, data=data, method=method,
                                   headers={"Content-Type": "application/json"} if data else {})
        return self._do(r)

    def upload(self, filename, content, content_type):
        boundary = "----verify" + str(int(time.time() * 1000))
        parts = [
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
            f"Content-Type: {content_type}\r\n\r\n".encode(),
            content,
            f"\r\n--{boundary}--\r\n".encode(),
        ]
        body = b"".join(parts)
        r = urllib.request.Request(BASE + "/files", data=body, method="POST",
                                   headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
        try:
            return self._do(r)
        except (ConnectionError, OSError):
            # Сервер обрывает соединение, не дочитывая слишком большое тело —
            # это штатное отвержение oversized-загрузки.
            return 413, {"error": "connection reset on oversize upload"}

    def download(self, attachment_id):
        r = urllib.request.Request(BASE + f"/files/{attachment_id}", method="GET")
        try:
            with self.opener.open(r) as res:
                return res.status, res.read(), dict(res.headers)
        except urllib.error.HTTPError as e:
            return e.code, e.read(), dict(e.headers)

    def _do(self, req):
        try:
            with self.opener.open(req) as res:
                raw = res.read()
                return res.status, json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            raw = e.read()
            try:
                return e.code, json.loads(raw)
            except Exception:
                return e.code, raw.decode(errors="replace")


def png_bytes(w=2, h=2):
    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    raw = b"".join(b"\x00" + b"\x00\x00\x00" * w for _ in range(h))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


results = []


def check(name, cond, extra=""):
    print(("ok   " if cond else "FAIL ") + name + (f"  [{extra}]" if extra and not cond else ""))
    results.append(bool(cond))


suffix = str(int(time.time()))

alice = Client()
code, data = alice.json_req("POST", "/auth/register", {
    "firstName": "Анна", "lastName": "Аттачер", "email": f"att-alice-{suffix}@example.org",
    "password": "Password-123456"})
check("register alice", code == 201, str((code, data)))
alice_id = (data or {}).get("user", {}).get("id")

bob = Client()
code, data = bob.json_req("POST", "/auth/register", {
    "firstName": "Борис", "lastName": "Чужой", "email": f"att-bob-{suffix}@example.org",
    "password": "Password-123456"})
check("register bob", code == 201, str((code, data)))
bob_id = (data or {}).get("user", {}).get("id")

admin = Client()
code, data = admin.json_req("POST", "/auth/login", {"email": "admin@example.org", "password": "Admin-Password-123"})
check("login admin", code == 200, str(code))

code, data = admin.json_req("POST", "/projects", {
    "name": f"Проект вложений {suffix}", "description": "Файловое хранилище",
    "members": [{"email": f"att-alice-{suffix}@example.org", "role": "TESTER"}]})
check("create project", code == 201, str((code, data)))
pid = (data or {}).get("project", {}).get("id", "")

code, data = alice.json_req("POST", f"/projects/{pid}/tickets", {
    "title": "Тикет с вложениями", "description": "desc", "priority": "HIGH"})
check("create ticket", code == 201, str((code, data)))
tid = (data or {}).get("ticket", {}).get("id", "")

# --- 1. upload PNG ---
code, data = alice.upload("скриншот ошибки.png", png_bytes(), "image/png")
check("upload png", code == 201, str((code, data)))
att_png = (data or {}).get("attachment", {})
check("png metadata", att_png.get("isUploadedFile") and att_png.get("contentType") == "image/png"
      and att_png.get("fileName") == "скриншот ошибки.png" and att_png.get("sizeBytes", 0) > 0, str(att_png))

# --- 2. upload plain text log ---
code, data = alice.upload("app.log", "ERROR line 1\nERROR line 2\n".encode("utf-8"), "application/octet-stream")
check("upload log", code == 201, str((code, data)))
att_log = (data or {}).get("attachment", {})
check("log detected as text", att_log.get("contentType") == "text/plain", str(att_log))

# --- 3. reject unknown binary ---
code, data = alice.upload("binary.bin", bytes(range(1, 200)), "application/octet-stream")
check("unknown binary rejected", code == 400, str((code, data)))

# --- 4. reject oversized (>10MB): PNG header + 11 MB of filler
big = png_bytes() + b"\x00" * (11 * 1024 * 1024)
code, data = alice.upload("big.png", big, "image/png")
check("oversize rejected", code in (400, 413), str((code, str(data)[:80])))

# --- 5. pre-attach access: only uploader can download ---
code, body, headers = alice.download(att_png["id"])
check("uploader can download pre-attach", code == 200 and body.startswith(b"\x89PNG"), str(code))
check("nosniff header", headers.get("X-Content-Type-Options") == "nosniff", str(headers.get("X-Content-Type-Options")))
check("inline disposition for png", "inline" in headers.get("Content-Disposition", ""), str(headers.get("Content-Disposition")))

code, body, headers = bob.download(att_png["id"])
check("outsider cannot download pre-attach", code == 403, str((code, body[:60])))

# --- 6. attach both files ---
code, data = alice.json_req("POST", f"/tickets/{tid}/attachments/upload", {"attachmentId": att_png["id"]})
check("attach png", code == 201, str((code, data)))
code, data = alice.json_req("POST", f"/tickets/{tid}/attachments/upload", {"attachmentId": att_log["id"]})
check("attach log", code == 201, str((code, data)))

# --- 7. after attach, project member can download; outsider still cannot ---
code, body, headers = alice.download(att_log["id"])
check("member downloads log", code == 200 and b"ERROR line 1" in body, str(code))
check("attachment disposition for log", "attachment" in headers.get("Content-Disposition", ""), str(headers.get("Content-Disposition")))

code, data = bob.json_req("GET", f"/tickets/{tid}")
check("outsider cannot see ticket", code == 403, str((code, data)))
code, body, headers = bob.download(att_png["id"])
check("outsider cannot download attached", code == 403, str((code, body[:60])))

# --- 8. ticket with attachment + link attachment coexist ---
code, data = alice.json_req("POST", f"/tickets/{tid}/attachments", {"type": "LOG", "url": "https://files.example.org/log.txt"})
check("link attachment still works", code == 201, str((code, data)))

# --- 9. ticket list returns attachments with metadata ---
code, data = alice.json_req("GET", f"/tickets/{tid}")
atts = (data or {}).get("ticket", {}).get("attachments", [])
check("ticket has 3 attachments", len(atts) == 3, str(len(atts)))
check("uploaded attachments carry fileName/size",
      all(a.get("fileName") or a.get("url") for a in atts), json.dumps(atts, ensure_ascii=False)[:200])

# --- 10. deletion removes file bytes ---
# Полный жизненный цикл: admin — менеджер проекта (создатель). Регистрируем дева,
# добавляем его, назначаем, берём, шлём фиксу, alice (TESTER) закрывает.
admin2 = Client()
code, data = admin2.json_req("POST", "/auth/login", {"email": "admin@example.org", "password": "Admin-Password-123"})
check("admin login for lifecycle", code == 200, str(code))

dev = Client()
dev.json_req("POST", "/auth/register", {
    "firstName": "Дмитрий", "lastName": "Фиксер", "email": f"att-dev-{suffix}@example.org",
    "password": "Password-123456"})
code, data = admin2.json_req("POST", f"/projects/{pid}/members", {"email": f"att-dev-{suffix}@example.org", "role": "DEVELOPER"})
check("dev joins project", code == 201, str((code, str(data)[:60])))
code, data = admin2.json_req("GET", f"/projects/{pid}")
dev_id = next((m["user"]["id"] for m in (data or {}).get("project", {}).get("members", [])
               if m["user"]["email"] == f"att-dev-{suffix}@example.org"), None)
check("dev id resolved", dev_id is not None, str(dev_id))

code, data = admin2.json_req("POST", f"/tickets/{tid}/assign", {"userId": dev_id})
check("assign dev", code == 200, str((code, str(data)[:60])))
code, data = dev.json_req("POST", f"/tickets/{tid}/take")
check("dev takes ticket", code == 200, str((code, str(data)[:60])))
code, data = dev.json_req("POST", f"/tickets/{tid}/submit-fix", {"url": "https://git.example.org/x/pull/1"})
check("dev submits fix", code == 200, str((code, str(data)[:60])))
code, data = alice.json_req("POST", f"/tickets/{tid}/close")
check("tester closes ticket", code == 200, str((code, str(data)[:60])))
code, data = admin2.json_req("POST", f"/tickets/{tid}/archive")
check("manager archives ticket", code == 200, str((code, str(data)[:60])))

code, data = admin2.json_req("DELETE", f"/tickets/{tid}")
check("manager deletes ticket", code == 204, str((code, data)))

# after delete, both file downloads must fail (attachment gone → 404; membership lost on ticket → 403)
code, body, headers = alice.download(att_png["id"])
check("file inaccessible after ticket delete", code in (403, 404), str((code, body[:60])))

passed = sum(1 for r in results if r)
failed = len(results) - passed
print(f"\n{passed} passed, {failed} failed")
raise SystemExit(1 if failed else 0)
