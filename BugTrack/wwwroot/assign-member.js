// Назначение роли участнику проекта (макеты 34_r12c1 / 35_r12c2 / 36_r12c3 / 74_r25c2).
// Роль передаётся в URL: ?id=<projectId>&role=PROJECT_MANAGER|DEVELOPER|TESTER.
// После выбора участника — переход на страницу подтверждения (44/45/46),
// а после подтверждения — на экран успеха (75_r25c3).

import { api, ApiError, ROLE_LABELS, initials, initProjectPage, showError } from "/app.js";
import { isActive, loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const ROLES = ["PROJECT_MANAGER", "DEVELOPER", "TESTER"];

const ROLE_CASE = {
    PROJECT_MANAGER: { title: "Назначить менеджеров проекта", button: "Назначить менеджером", pick: "Выберите менеджера из списка и подтвердите назначение." },
    DEVELOPER: { title: "Назначить разработчиков проекта", button: "Назначить разработчиком", pick: "Выберите разработчика из списка и подтвердите назначение." },
    TESTER: { title: "Назначить тестировщиков проекта", button: "Назначить тестировщиком", pick: "Выберите тестировщика из списка и подтвердите назначение." },
};

const alertEl = document.getElementById("alert");
const statusEl = document.getElementById("status");
const userList = document.getElementById("userList");
const pageTitle = document.getElementById("pageTitle");

const params = new URLSearchParams(location.search);
const role = params.get("role");

const ctx = role && ROLES.includes(role) ? await initProjectPage() : null;
if (ctx) {
    const { me, project } = ctx;
    const labels = ROLE_CASE[role];
    document.title = `${labels.title} ${project.name} · BugTrack`;
    pageTitle.textContent = `${labels.title} ${project.name}`;
    document.querySelector(".assign-hint").textContent = labels.pick;

    const avatarEl = document.querySelector(".topbar .avatar");
    if (avatarEl) avatarEl.textContent = initials(me.fullName);

    try {
        renderQueueSidebar(document.getElementById("sidebar"), await loadTickets(project.id), project.id, me);
    } catch {
        // боковая панель не критична для страницы
    }

    try {
        if (!me.isAdmin) throw new ApiError(403, "Назначать участников может администратор");
        const { users } = await api("/users");
        renderList(users, project, role, labels);
    } catch (e) {
        statusEl.hidden = true;
        showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить пользователей");
    }
} else if (!role) {
    location.replace("/projects.html");
}

function renderList(users, project, role, labels) {
    statusEl.hidden = true;
    userList.replaceChildren(...users.map((user) => userRow(user, project, role, labels)));
    userList.hidden = false;
}

function userRow(user, project, role, labels) {
    const isMember = project.members.some((m) => m.user.id === user.id);
    const row = document.createElement("div");
    row.className = "assign-row";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "assignee";
    radio.value = user.id;
    radio.disabled = isMember;
    radio.addEventListener("change", () => row.classList.toggle("selected", radio.checked));

    const label = document.createElement("label");
    label.className = "assign-name";
    label.textContent = user.fullName;
    if (isMember) {
        const memberRole = project.members.find((m) => m.user.id === user.id)?.role;
        label.append(` · уже участник (${ROLE_LABELS[memberRole] ?? memberRole})`);
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-primary";
    btn.textContent = labels.button;
    btn.disabled = isMember;
    btn.addEventListener("click", () => {
        location.assign(
            `/assign-confirm.html?id=${project.id}&userId=${user.id}&role=${role}`
            + `&name=${encodeURIComponent(user.fullName)}`,
        );
    });

    row.append(radio, label, btn);
    return row;
}
