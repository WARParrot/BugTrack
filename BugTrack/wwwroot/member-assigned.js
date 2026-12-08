// Экран успеха после назначения участника (макет 75_r25c3).
// Параметры: ?id=<projectId>&userId=<userId>&role=<ROLE>&name=<имя>.
// Читает актуальные данные проекта и показывает итог назначения.

import { api, ApiError, ROLE_LABELS, initials, initProjectPage, showError } from "/app.js";

const ROLES = ["PROJECT_MANAGER", "DEVELOPER", "TESTER"];

const params = new URLSearchParams(location.search);
const projectId = params.get("id");
const userId = params.get("userId");
const role = params.get("role");

const ctx = projectId && userId && role && ROLES.includes(role) ? await initProjectPage() : null;
if (ctx) {
    const { me, project } = ctx;

    document.querySelector(".topbar .avatar").textContent = initials(me.fullName);

    const member = project.members.find((m) => m.user.id === userId);
    const memberName = member?.user.fullName ?? params.get("name") ?? "Участник";
    const actualRole = member?.role ?? role;

    document.getElementById("memberLine").textContent = `${memberName} · ${ROLE_LABELS[actualRole] ?? actualRole}`;
    document.getElementById("projectLine").textContent = `Проект ${project.name} · роль сохранена`;
    document.getElementById("accessLine").textContent =
        `Участник получит доступ к очереди и управлению тикетами проекта ${project.name}.`;

    document.getElementById("backBtn").addEventListener("click", () => {
        location.assign(`/participants.html?id=${project.id}`);
    });
} else {
    location.replace("/projects.html");
}
