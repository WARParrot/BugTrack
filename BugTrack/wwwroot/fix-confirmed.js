// Страница «Исправление подтверждено» (макет 52_r18c1): финал проверки — тикет
// закрыт тестировщиком. URL: /fix-confirmed.html?id=<проект>&ticket=<тикет>.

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
        const { ticket } = await api(`/tickets/${ticketId}`);

        document.getElementById("ticketCode").textContent = ticket.id.slice(0, 8).toUpperCase();
        document.getElementById("ticketTitle").textContent = ticket.title;
        document.getElementById("metaLine").textContent = [
            `Проверил: ${ticket.reviewer?.fullName ?? "—"}`,
            `Исполнитель: ${ticket.assignee?.fullName ?? "—"}`,
            ticket.release ? `Релиз: ${ticket.release.version}` : null,
        ].filter(Boolean).join(" · ");

        renderQueueSidebar(
            document.getElementById("sidebar"),
            await loadTickets(project.id),
            project.id, me, ticketId,
        );
    } catch (e) {
        showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить тикет");
    }
});
