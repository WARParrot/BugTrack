"""Verification of new endpoints: unassign, PUT /tickets/{id}, mr-changes, release registration."""
import json
import urllib.request

BASE = "http://127.0.0.1:3001/api"


class Client:
    def __init__(self):
        import http.cookiejar
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def req(self, method, path, body=None):
        data = json.dumps(body).encode() if body is not None else None
        r = urllib.request.Request(BASE + path, data=data, method=method,
                                   headers={"Content-Type": "application/json"} if data else {})
        try:
            with self.opener.open(r) as res:
                raw = res.read()
                return res.status, json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            raw = e.read()
            try:
                return e.code, json.loads(raw)
            except Exception:
                return e.code, raw.decode(errors="replace")


def check(name, cond, extra=""):
    print(("ok   " if cond else "FAIL ") + name + (f"  [{extra}]" if extra and not cond else ""))
    return cond


results = []

# Login as admin (creates a fresh account with unique email per run)
import time
suffix = str(int(time.time()))
admin = Client()
code, data = admin.req("POST", "/auth/register", {
    "firstName": "Вериф", "lastName": "Админ", "email": f"verify-admin-{suffix}@example.org",
    "password": "Verify-Password-123"})
results.append(check("register admin", code == 201, str((code, data))))
me = (data or {}).get("user", {})
results.append(check("registered user is admin? (bootstrap admin is fixed email)", me.get("isAdmin") in (True, False)))

# Use the known bootstrap admin for isAdmin scenarios
boss = Client()
code, data = boss.req("POST", "/auth/login", {"email": "admin@example.org", "password": "Admin-Password-123"})
results.append(check("login bootstrap admin", code == 200, str((code, data))))
boss_admin = (data or {}).get("user", {}).get("isAdmin") is True

# Create developer + tester accounts
dev = Client()
code, data = dev.req("POST", "/auth/register", {
    "firstName": "Ди", "lastName": "Велопер", "email": f"verify-dev-{suffix}@example.org",
    "password": "Verify-Password-123"})
results.append(check("register dev", code == 201, str(code)))
tester = Client()
code, data = tester.req("POST", "/auth/register", {
    "firstName": "Тес", "lastName": "Тировщик", "email": f"verify-tester-{suffix}@example.org",
    "password": "Verify-Password-123"})
results.append(check("register tester", code == 201, str(code)))

# Create project with team (admin-only)
code, data = boss.req("POST", "/projects", {
    "name": f"Проект верификации {suffix}",
    "description": "Проверка новых эндпоинтов",
    "members": [
        {"email": f"verify-dev-{suffix}@example.org", "role": "DEVELOPER"},
        {"email": f"verify-tester-{suffix}@example.org", "role": "TESTER"},
    ],
})
results.append(check("create project with team", code == 201, str((code, data))))
project = (data or {}).get("project", {})
pid = project.get("id", "")

# Create ticket as tester
code, data = tester.req("POST", f"/projects/{pid}/tickets", {
    "title": "Тикет для снятия исполнителя", "description": "Описание до правки",
    "priority": "HIGH", "stepsToReproduce": "1. Открыть\n2. Сломать"})
results.append(check("create ticket", code == 201, str((code, data))))
ticket = (data or {}).get("ticket", {})
tid = ticket.get("id", "")

# --- Issue 3: unassign ---
dev_id = None
code, data = boss.req("GET", f"/projects/{pid}")
for m in (data or {}).get("project", {}).get("members", []):
    if m["user"]["email"] == f"verify-dev-{suffix}@example.org":
        dev_id = m["user"]["id"]
results.append(check("found dev id", dev_id is not None))

code, data = boss.req("POST", f"/tickets/{tid}/assign", {"userId": dev_id})
results.append(check("assign dev", code == 200 and (data or {}).get("ticket", {}).get("assignee"), str((code, data))))

code, data = tester.req("POST", f"/tickets/{tid}/unassign", {"reason": "попытка не-менеджера"})
results.append(check("unassign forbidden for tester", code == 403, str((code, data))))

code, data = boss.req("POST", f"/tickets/{tid}/unassign", {"reason": "Исполнитель недоступен"})
results.append(check("manager unassigns dev", code == 200 and (data or {}).get("ticket", {}).get("assignee") is None, str((code, data))))

code, data = boss.req("GET", f"/tickets/{tid}/events")
types = [e["type"] for e in (data or {}).get("events", [])]
results.append(check("UNASSIGNED event recorded", "UNASSIGNED" in types, str(types)))

# --- Issue 4: update ticket data ---
code, data = tester.req("PUT", f"/tickets/{tid}", {
    "title": "Обновлено тестировщиком", "description": "Новое описание", "stepsToReproduce": "1. Новые шаги"})
results.append(check("reporter (tester) updates ticket", code == 200
                     and (data or {}).get("ticket", {}).get("title") == "Обновлено тестировщиком", str((code, data))))

code, data = dev.req("PUT", f"/tickets/{tid}", {
    "title": "Взлом", "description": "x", "stepsToReproduce": ""})
results.append(check("random member cannot update", code == 403, str((code, data))))

code, data = boss.req("GET", f"/tickets/{tid}/events")
types = [e["type"] for e in (data or {}).get("events", [])]
results.append(check("UPDATED event recorded", "UPDATED" in types, str(types)))

# --- Issue 7: MR changes request ---
code, data = boss.req("POST", f"/tickets/{tid}/assign", {"userId": dev_id})
results.append(check("re-assign dev", code == 200, str(code)))
code, data = dev.req("POST", f"/tickets/{tid}/take")
results.append(check("dev takes ticket", code == 200, str((code, data))))
code, data = dev.req("POST", f"/tickets/{tid}/merge-request", {"url": "https://git.example.org/repo/pull/42"})
results.append(check("dev attaches MR", code == 200 and (data or {}).get("ticket", {}).get("mergeRequestUrl"), str((code, data))))
code, data = dev.req("POST", f"/tickets/{tid}/submit-fix", {"url": "https://git.example.org/repo/pull/42"})
results.append(check("dev submits fix", code == 200 and (data or {}).get("ticket", {}).get("status") == "READY_FOR_REVIEW", str((code, data))))

code, data = dev.req("POST", f"/tickets/{tid}/mr-changes", {"reason": "не тот"})
results.append(check("mr-changes forbidden for dev", code == 403, str((code, data))))

code, data = tester.req("POST", f"/tickets/{tid}/mr-changes", {"reason": "Не покрыто тестами"})
results.append(check("tester requests MR changes", code == 200 and (data or {}).get("ticket", {}).get("status") == "REOPENED", str((code, data))))

code, data = boss.req("GET", f"/tickets/{tid}/events")
types = [e["type"] for e in (data or {}).get("events", [])]
results.append(check("MR_CHANGES_REQUESTED event recorded", "MR_CHANGES_REQUESTED" in types, str(types)))

# --- Issue 8: fixes list semantics — after reopen the ticket has MR but is REOPENED.
# It must NOT appear in READY_FOR_REVIEW&fixed filter anymore; verify via tickets list.
code, data = tester.req("GET", f"/projects/{pid}/tickets")
tickets = (data or {}).get("tickets", [])
t = next((x for x in tickets if x["id"] == tid), {})
results.append(check("ticket back to REOPENED with MR", t.get("status") == "REOPENED" and t.get("mergeRequestUrl"), str(t.get("status"))))

# --- Issue 6: release registration ---
code, data = tester.req("POST", "/releases", {"version": f"9.9.{suffix}", "releasedAt": "2026-12-09"})
results.append(check("release creation forbidden for non-admin", code == 403, str((code, data))))

code, data = boss.req("POST", "/releases", {"version": f"9.9.{suffix}", "releasedAt": "2026-12-09"})
results.append(check("admin registers release", code == 201, str((code, data))))

code, data = boss.req("POST", "/releases", {"version": f"9.9.{suffix}", "releasedAt": "2026-12-09"})
results.append(check("duplicate version rejected", code == 409, str((code, data))))

code, data = boss.req("PUT", f"/tickets/{tid}/release", {"version": f"9.9.{suffix}"})
results.append(check("pin new release to ticket", code == 200 and (data or {}).get("ticket", {}).get("release", {}).get("version") == f"9.9.{suffix}", str((code, data))))

passed = sum(1 for r in results if r)
failed = len(results) - passed
print(f"\n{passed} passed, {failed} failed")
raise SystemExit(1 if failed else 0)
