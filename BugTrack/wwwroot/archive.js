// Архив проекта (макет 11_r04c2): закрытые и архивные тикеты со столбцом
// действий. «Восстановить» видят менеджер и администратор; вкладки фильтруют
// список, кнопка возвращает тикет в закрытые (POST /tickets/{id}/restore).

import { api, ApiError, initProjectPage, showError } from "/app.js";
import { loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const STATUS_LABELS = {
    OPEN: "OPEN",
    IN_PROGRESS: "IN PROGRESS",
    READY_FOR_REVIEW: "READY FOR REVIEW",
    REOPENED: "REOPENED",
    CLOSED: "CLOSED",
    ARCHIVED: "ARCHIVED",
};

function code(t) {
    return t.id.split("-")[0].toUpperCase();
}

initProjectPage().then(async (ctx) => {
    if (!ctx) return;
    const { me, project, role } = ctx;
    const alertEl = document.getElementById("alert");
    const statusEl = document.getElementById("status");
    const table = document.querySelector("table");
    const tbody = table.querySelector("tbody");
    const titleEl = document.getElementById("title");

    try {
        renderQueueSidebar(
            document.getElementById("sidebar"),
            await loadTickets(project.id),
            project.id, me,
        );
    } catch {
        // боковая панель второстепенна
    }

    const params = new URLSearchParams(location.search);
    const tab = params.get("tab") === "CLOSED" ? "CLOSED" : "ARCHIVED";
    for (const link of document.querySelectorAll("#archiveTabs [data-tab]")) {
        link.classList.toggle("active", link.dataset.tab === tab);
        link.href = `/archive.html?id=${project.id}&tab=${link.dataset.tab}`;
    }
    titleEl.textContent = tab === "CLOSED"
        ? `Закрытые тикеты · ${project.name}`
        : `Архив · ${project.name}`;

    // Восстановление видят менеджер проекта и администратор.
    const canRestore = role === "PROJECT_MANAGER" || me.isAdmin;

    try {
        const tickets = await loadTickets(project.id);
        const list = tickets
            .filter((t) => t.status === tab)
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

        if (list.length === 0) {
            statusEl.textContent = tab === "CLOSED"
                ? "Закрытых тикетов нет."
                : "Архивных тикетов нет.";
            return;
        }

        tbody.replaceChildren(...list.map((t) => row(t, canRestore, project.id)));
        table.hidden = false;
        statusEl.hidden = true;
    } catch (e) {
        statusEl.hidden = true;
        showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить архив");
    }

    function row(t, withRestore, projectId) {
        const tr = document.createElement("tr");

        const cell = (text, className) => {
            const td = document.createElement("td");
            if (className) td.className = className;
            td.textContent = text;
            return td;
        };

        const ticketCell = document.createElement("td");
        const link = document.createElement("a");
        link.className = "t-code";
        link.href = `/ticket.html?id=${t.id}`;
        link.textContent = code(t);
        ticketCell.append(link);

        tr.append(
            ticketCell,
            cell(t.title),
            cell(t.assignee?.fullName ?? "Не назначен"),
            cell(STATUS_LABELS[t.status] ?? t.status, `t-status s-${t.status}`),
            cell(t.deadline ? new Date(t.deadline).toLocaleDateString("ru-RU") : "—"),
        );

        const actions = document.createElement("td");
        const openBtn = document.createElement("a");
        openBtn.className = "btn";
        openBtn.href = `/ticket.html?id=${t.id}`;
        openBtn.textContent = "Открыть";
        actions.append(openBtn);

        if (withRestore) {
            const restoreBtn = document.createElement("button");
            restoreBtn.type = "button";
            restoreBtn.className = "btn";
            restoreBtn.textContent = "Восстановить";
            restoreBtn.addEventListener("click", async () => {
                restoreBtn.disabled = true;
                try {
                    await api(`/tickets/${t.id}/restore`, { method: "POST" });
                    location.reload();
                } catch (e) {
                    showError(alertEl, e instanceof ApiError ? e.message : "Не удалось восстановить тикет");
                    restoreBtn.disabled = false;
                }
            });
            actions.append(restoreBtn);
        }

        tr.append(actions);
        return tr;
    }
});
