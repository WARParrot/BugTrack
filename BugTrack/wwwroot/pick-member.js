// Выбор участника для добавления в проект (макет 31_r11c1).
// ?id=<projectId> → список всех пользователей, кроме уже состоящих в проекте.
// Выбранный пользователь → страница выбора роли (30_r10c3).

import { api, ApiError, initials, initProjectPage, showError } from "/app.js";
import { isActive, loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const alertEl = document.getElementById("alert");
const statusEl = document.getElementById("status");
const userList = document.getElementById("userList");
const pageTitle = document.getElementById("pageTitle");
const pageHint = document.getElementById("pageHint");

const projectId = new URLSearchParams(location.search).get("id");
const ctx = projectId ? await initProjectPage() : null;

if (ctx) {
    const { me, project } = ctx;

    document.querySelector(".topbar .avatar").textContent = initials(me.fullName);
    pageTitle.textContent = `Выбрать участника проекта ${project.name}`;

    if (ctx.role !== "PROJECT_MANAGER") {
        showError(alertEl, "Управлять составом проекта может менеджер");
        statusEl.hidden = true;
    } else {
        try {
            renderQueueSidebar(document.getElementById("sidebar"), await loadTickets(project.id), project.id, me);
        } catch {
            // боковая панель не критична
        }

        try {
            const [{ users }, { projects }] = await Promise.all([api("/users"), api("/projects")]);
            const memberIds = new Set(
                projects.find((p) => p.id === project.id)?.members.map((m) => m.user.id) ?? [],
            );
            renderList(users.filter((u) => !memberIds.has(u.id)), project);
        } catch (e) {
            statusEl.hidden = true;
            showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить пользователей");
        }
    }
} else {
    location.replace("/projects.html");
}

function renderList(users, project) {
    if (users.length === 0) {
        statusEl.textContent = "Все зарегистрированные пользователи уже участвуют в проекте.";
        return;
    }
    statusEl.hidden = true;
    userList.replaceChildren(...users.map((user) => userRow(user, project)));
    userList.hidden = false;
}

function userRow(user, project) {
    const row = document.createElement("div");
    row.className = "assign-row";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "member";
    radio.value = user.id;
    radio.addEventListener("change", () => {
        for (const other of userList.querySelectorAll(".assign-row")) {
            other.classList.toggle("selected", other.contains(radio) && radio.checked);
        }
    });

    const label = document.createElement("label");
    label.className = "assign-name";
    label.textContent = `${user.fullName} · ${user.email}`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-primary";
    btn.textContent = "Применить выбор";
    btn.addEventListener("click", () => {
        location.assign(`/pick-role.html?id=${project.id}&userId=${user.id}&name=${encodeURIComponent(user.fullName)}`);
    });

    row.append(radio, label, btn);
    return row;
}
