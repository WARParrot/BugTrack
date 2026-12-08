// Выбор роли для нового участника (макет 30_r10c3).
// ?id=<projectId>&userId=<userId>&name=<имя> → «Применить выбор» → подтверждение (22_r08c1).

import { ApiError, ROLE_LABELS, initials, initProjectPage, showError } from "/app.js";
import { isActive, loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const ROLES = ["PROJECT_MANAGER", "DEVELOPER", "TESTER"];
const alertEl = document.getElementById("alert");
const roleList = document.getElementById("roleList");

const params = new URLSearchParams(location.search);
const projectId = params.get("id");
const userId = params.get("userId");
const memberName = params.get("name");

const ctx = projectId && userId ? await initProjectPage() : null;
if (ctx) {
    const { me, project } = ctx;

    document.querySelector(".topbar .avatar").textContent = initials(me.fullName);
    document.getElementById("pageHint").textContent =
        `Роль определяет доступные действия в проекте ${project.name}.`;

    if (ctx.role !== "PROJECT_MANAGER") {
        showError(alertEl, "Управлять составом проекта может менеджер");
    } else {
        try {
            renderQueueSidebar(document.getElementById("sidebar"), await loadTickets(project.id), project.id, me);
        } catch {
            // боковая панель не критична
        }

    let selectedRole = ROLES[0];
    const rows = [];

    for (const role of ROLES) {
        const row = document.createElement("div");
        row.className = "assign-row role-row";

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "role";
        radio.value = role;
        radio.checked = role === selectedRole;

        const label = document.createElement("label");
        label.className = "assign-name";
        label.textContent = ROLE_LABELS[role] ?? role;

        radio.addEventListener("change", () => {
            if (!radio.checked) return;
            selectedRole = role;
            for (const other of rows) {
                other.classList.toggle("selected", other.querySelector("input").checked);
                other.querySelector(".btn")?.remove();
            }
            row.classList.add("selected");
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn btn-primary";
            btn.textContent = "Применить выбор";
            btn.addEventListener("click", () => confirmRole(selectedRole));
            row.append(btn);
        });

        row.append(radio, label);
        rows.push(row);
        roleList.append(row);
    }

    // Первая строка выбрана сразу — кнопка «Применить выбор» на ней, как в макете.
    rows[0].classList.add("selected");
    const initialBtn = document.createElement("button");
    initialBtn.type = "button";
    initialBtn.className = "btn btn-primary";
    initialBtn.textContent = "Применить выбор";
    initialBtn.addEventListener("click", () => confirmRole(selectedRole));
    rows[0].append(initialBtn);
    }
} else {
    location.replace("/projects.html");
}

function confirmRole(role) {
    location.assign(`/add-member-confirm.html?id=${projectId}&userId=${userId}&role=${role}`
        + `&name=${encodeURIComponent(memberName ?? "")}`);
}
