// Выбор приоритета тикета (макет 61_r21c1). URL:
// /pick-priority.html?id=<проект>&ticket=<тикет>. Приоритет меняет менеджер.

import { api, ApiError, initProjectPage, showError } from "/app.js";
import { loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const alertEl = document.getElementById("alert");

const PRIORITIES = [
    { code: "CRITICAL", label: "P1 · Критический", hint: "Блокирует работу пользователей" },
    { code: "HIGH", label: "P2 · Высокий", hint: "Серьёзная проблема, нужен скорый фикс" },
    { code: "MEDIUM", label: "P3 · Средний", hint: "Заметная проблема без простого обхода" },
    { code: "LOW", label: "P4 · Низкий", hint: "Мелкая проблема или улучшение" },
];

initProjectPage().then(async (ctx) => {
    if (!ctx) return;
    const { me, project } = ctx;
    const ticketId = new URLSearchParams(location.search).get("ticket");

    if (ctx.role !== "PROJECT_MANAGER") {
        showError(alertEl, "Изменять приоритет может менеджер проекта");
        return;
    }

    document.getElementById("backLink").href = `/ticket.html?id=${ticketId}`;

    try {
        renderQueueSidebar(document.getElementById("sidebar"), await loadTickets(project.id), project.id, me, ticketId);
    } catch {
        // боковая панель второстепенна
    }

    try {
        const { ticket } = await api(`/tickets/${ticketId}`);
        document.getElementById("pageHint").textContent =
            `Тикет ${ticket.id.slice(0, 8).toUpperCase()} «${ticket.title}» · текущий приоритет ${ticket.priority}`;

        const list = document.getElementById("prioList");
        list.replaceChildren(...PRIORITIES.map((p) => prioRow(p, ticket)));
        list.hidden = false;
    } catch (e) {
        showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить тикет");
    }
});

function prioRow(p, ticket) {
    const row = document.createElement("div");
    row.className = "assign-row";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "priority";
    radio.value = p.code;
    radio.checked = ticket.priority === p.code;
    radio.addEventListener("change", () => {
        for (const other of document.querySelectorAll("#prioList .assign-row")) {
            other.classList.toggle("selected", other.contains(radio) && radio.checked);
        }
    });

    const label = document.createElement("label");
    label.className = "assign-name";
    label.append(
        document.createTextNode(p.label + " "),
    );
    const hint = document.createElement("span");
    hint.className = "muted";
    hint.style.fontWeight = "400";
    hint.textContent = `— ${p.hint}`;
    label.append(hint);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-primary";
    btn.textContent = "Применить";
    btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
            await api(`/tickets/${ticket.id}/priority`, {
                method: "PUT",
                body: { priority: p.code },
            });
            location.assign(`/ticket.html?id=${ticket.id}`);
        } catch (e) {
            showError(alertEl, e instanceof ApiError ? e.message : "Не удалось изменить приоритет");
            btn.disabled = false;
        }
    });

    row.append(radio, label, btn);
    return row;
}
