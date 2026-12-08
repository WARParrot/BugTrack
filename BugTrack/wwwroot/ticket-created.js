// Страница «Тикет создан» (макет 33_r11c3): подтверждение после формы нового
// тикета. URL: /ticket-created.html?id=<проект>&ticket=<тикет>; ?id нужен для
// initProjectPage (проверка доступа и шапка проекта).

import { api, ApiError, initProjectPage, showError } from "/app.js";
import { loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const alertEl = document.getElementById("alert");

const PRIO_CODES = {
    CRITICAL: "P1",
    HIGH: "P2",
    MEDIUM: "P3",
    LOW: "P4",
};

function code(ticket) {
    return ticket.id.split("-")[0].toUpperCase();
}

initProjectPage().then((ctx) => {
    if (!ctx) return;
    const params = new URLSearchParams(location.search);
    const ticketId = params.get("ticket");
    const projectId = ctx.project.id;
    const queueUrl = `/queue.html?id=${projectId}`;

    document.getElementById("backLink").href = queueUrl;
    document.getElementById("queueBtn").href = queueUrl;

    api(`/tickets/${ticketId}`)
        .then(({ ticket }) => {
            document.getElementById("ticketCode").textContent = code(ticket);
            document.getElementById("ticketTitle").textContent = ticket.title;
            document.getElementById("metaLine").textContent =
                `Автор: ${ticket.reporter.fullName} · Приоритет: ${PRIO_CODES[ticket.priority] ?? ticket.priority}`;

            return loadTickets(projectId);
        })
        .then((tickets) => renderQueueSidebar(document.getElementById("sidebar"), tickets, projectId, ctx.me, ticketId))
        .catch((e) => {
            showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить тикет");
        });
});
