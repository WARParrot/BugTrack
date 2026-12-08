// Подтверждение добавления участника (макет 22_r08c1).
// ?id=<projectId>&userId=<userId>&role=<ROLE>&name=<имя>
// «Добавить участника» → POST /members/by-id → участники с баннером успеха (38_r13c2).

import { api, ApiError, ROLE_LABELS, initials, initProjectPage, showError } from "/app.js";
import { isActive, loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const ROLES = ["PROJECT_MANAGER", "DEVELOPER", "TESTER"];

const params = new URLSearchParams(location.search);
const projectId = params.get("id");
const userId = params.get("userId");
const role = params.get("role");
const memberName = params.get("name");

const alertEl = document.getElementById("alert");
const confirmBtn = document.getElementById("confirmBtn");

const ctx = projectId && userId && role && ROLES.includes(role) ? await initProjectPage() : null;
if (ctx) {
    const { me, project } = ctx;

    document.querySelector(".topbar .avatar").textContent = initials(me.fullName);
    document.getElementById("pageTitle").textContent = `Добавление участника в проект ${project.name}`;
    document.getElementById("memberLine").textContent =
        `${memberName ?? "Участник"} · роль: ${ROLE_LABELS[role] ?? role}`;
    document.getElementById("confirmText").textContent =
        `Добавьте выбранного пользователя в проект ${project.name}.`;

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
            await api(`/projects/${project.id}/members/by-id`, {
                method: "POST",
                body: { userId, role },
            });
            location.replace(
                `/participants.html?id=${project.id}&added=${encodeURIComponent(memberName ?? "")}`);
        } catch (e) {
            showError(alertEl, e instanceof ApiError ? e.message : "Не удалось добавить участника");
            confirmBtn.disabled = false;
        }
    });
} else {
    location.replace("/projects.html");
}
