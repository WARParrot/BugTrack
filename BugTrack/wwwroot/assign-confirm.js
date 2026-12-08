// Подтверждение назначения участника (макеты 44_r15c2 / 45_r15c3 / 46_r16c1).
// Параметры: ?id=<projectId>&userId=<userId>&role=<ROLE>&name=<имя>.
// «Подтвердить назначение» добавляет участника в проект с выбранной ролью.

import { api, ApiError, ROLE_LABELS, initials, initProjectPage, showError } from "/app.js";

const ROLES = ["PROJECT_MANAGER", "DEVELOPER", "TESTER"];

const params = new URLSearchParams(location.search);
const projectId = params.get("id");
const userId = params.get("userId");
const role = params.get("role");
const name = params.get("name");

const alertEl = document.getElementById("alert");
const memberLine = document.getElementById("memberLine");
const confirmHint = document.getElementById("confirmHint");
const confirmBtn = document.getElementById("confirmBtn");

const ctx = projectId && userId && role && ROLES.includes(role) ? await initProjectPage() : null;
if (ctx) {
    const { me, project } = ctx;

    document.querySelector(".topbar .avatar").textContent = initials(me.fullName);
    document.getElementById("projName").textContent = `«${project.name}»`;
    memberLine.textContent = `${name ?? "Участник"} · ${ROLE_LABELS[role] ?? role}`;

    const back = () => location.assign(`/assign-member.html?id=${project.id}&role=${role}`);
    document.getElementById("cancelBtn").addEventListener("click", back);

    if (!me.isAdmin) {
        showError(alertEl, "Назначать участников может администратор");
        confirmBtn.disabled = true;
    }

    confirmBtn.addEventListener("click", async () => {
        confirmBtn.disabled = true;
        try {
            await api(`/projects/${project.id}/members/by-id`, {
                method: "POST",
                body: { userId, role },
            });
            location.replace(
                `/member-assigned.html?id=${project.id}&userId=${userId}&role=${role}`
                + `&name=${encodeURIComponent(name ?? "")}`,
            );
        } catch (e) {
            showError(alertEl, e instanceof ApiError ? e.message : "Не удалось назначить участника");
            confirmBtn.disabled = false;
        }
    });
} else {
    location.replace("/projects.html");
}
