// Страница «Тикет возвращён на доработку» (макет 53_r18c2): подтверждение после
// модального окна возврата. Причина берётся из последнего события REOPENED.
// URL: /ticket-returned.html?id=<проект>&ticket=<тикет>.

import { api, ApiError, initProjectPage, showError } from "/app.js";
import { loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

initProjectPage().then(async (ctx) => {
    if (!ctx) return;
    const { me, project } = ctx;
    const ticketId = new URLSearchParams(location.search).get("ticket");
    const alertEl = document.getElementById("alert");

    const queueUrl = `/queue.html?id=${project.id}`;
    document.getElementById("backLink").href = queueUrl;
    document.getElementById("queueBtn").href = queueUrl;

    try {
        const [{ ticket }, { events }] = await Promise.all([
            api(`/tickets/${ticketId}`),
            api(`/tickets/${ticketId}/events`),
        ]);

        document.getElementById("ticketCode").textContent = ticket.id.slice(0, 8).toUpperCase();
        document.getElementById("ticketTitle").textContent = ticket.title;
        document.getElementById("metaLine").textContent =
            `Проверил: ${ticket.reviewer?.fullName ?? "—"} · Исполнитель: ${ticket.assignee?.fullName ?? "—"}`;

        const reopenEvent = [...events]
            .reverse()
            .find((e) => e.type === "REOPENED");
        document.getElementById("reasonText").textContent =
            reopenEvent?.note ?? "Причина не указана";

        renderQueueSidebar(
            document.getElementById("sidebar"),
            await loadTickets(project.id),
            project.id, me, ticketId,
        );
    } catch (e) {
        showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить тикет");
    }
});
