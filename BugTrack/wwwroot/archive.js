
import { api, ApiError, initProjectPage, showError } from "/app.js";
import { loadTicketCounts, loadTicketsPage, renderQueueSidebar } from "/queue-sidebar.js";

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

    const params = new URLSearchParams(location.search);
    const tab = params.get("tab") === "CLOSED" ? "CLOSED" : "ARCHIVED";
    try {
        const [{ tickets }, counts] = await Promise.all([
            loadTicketsPage(project.id, 1, 50, { status: tab }),
            loadTicketCounts(project.id),
        ]);
        renderQueueSidebar(
            document.getElementById("sidebar"),
            tickets,
            project.id, me, null, { counts },
        );
    } catch {
    }
    for (const link of document.querySelectorAll("#archiveTabs [data-tab]")) {
        link.classList.toggle("active", link.dataset.tab === tab);
        link.href = `/archive.html?id=${project.id}&tab=${link.dataset.tab}`;
    }
    titleEl.textContent = tab === "CLOSED"
        ? `Закрытые тикеты · ${project.name}`
        : `Архив · ${project.name}`;

    const canRestore = role === "PROJECT_MANAGER" || me.isAdmin;

    try {
        const { tickets, total } = await loadTicketsPage(project.id, 1, 50, { status: tab });
        const list = tickets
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
        if (total > 50) {
            const next = document.createElement("a");
            next.className = "side-btn";
            next.href = `/archive.html?id=${project.id}&tab=${tab}&page=2`;
            next.textContent = "Следующая страница";
            tbody.after(next);
        }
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

        if (withRestore && t.status === "ARCHIVED") {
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
