// Подтверждение смены роли участника (макет 39_r13c3).
// ?id=<projectId>&userId=<userId>&from=<ROLE>&to=<ROLE>&name=<имя>
// «Подтвердить роль» → PATCH /members/{userId} → участники с баннером успеха (40_r14c1).

import { api, ApiError, ROLE_LABELS, initials, initProjectPage, showError } from "/app.js";
import { isActive, loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const ROLES = ["PROJECT_MANAGER", "DEVELOPER", "TESTER"];

const params = new URLSearchParams(location.search);
const projectId = params.get("id");
const userId = params.get("userId");
const fromRole = params.get("from");
const toRole = params.get("to");
const memberName = params.get("name");

const alertEl = document.getElementById("alert");
const confirmBtn = document.getElementById("confirmBtn");

const valid = projectId && userId
    && ROLES.includes(fromRole) && ROLES.includes(toRole)
    && fromRole !== toRole;

const ctx = valid ? await initProjectPage() : null;
if (ctx) {
    const { me, project } = ctx;

    document.querySelector(".topbar .avatar").textContent = initials(me.fullName);

    document.getElementById("memberLine").textContent = memberName ?? "Участник";
    document.getElementById("rolesLine").textContent =
        `Текущая роль: ${ROLE_LABELS[fromRole]} · Новая роль: ${ROLE_LABELS[toRole]}`;

    document.getElementById("cancelBtn").addEventListener("click", () => {
        location.assign(`/participants.html?id=${project.id}`);
    });

    if (ctx.role !== "PROJECT_MANAGER") {
        showError(alertEl, "Управлять составом проекта может менеджер");
        confirmBtn.disabled = true;
    }

    try {
        renderQueueSidebar(document.getElementById("sidebar"), await loadTickets(project.id), project.id, me);
    } catch {
        // боковая панель не критична
    }

    confirmBtn.addEventListener("click", async () => {
        confirmBtn.disabled = true;
        try {
            await api(`/projects/${project.id}/members/${userId}`, {
                method: "PATCH",
                body: { role: toRole },
            });
            location.replace(`/participants.html?id=${project.id}&roleChanged=${encodeURIComponent(memberName ?? "")}`
                + `&to=${encodeURIComponent(ROLE_LABELS[toRole] ?? toRole)}`);
        } catch (e) {
            showError(alertEl, e instanceof ApiError ? e.message : "Не удалось изменить роль");
            confirmBtn.disabled = false;
        }
    });
} else {
    location.replace(`/participants.html?id=${projectId ?? ""}`);
}
