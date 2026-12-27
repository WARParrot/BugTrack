
import { api } from "/app.js";

const FILTERS = [
    { label: "Назначенные мне", query: "&assigned=1", count: (t, me) => t.assignee?.id === me.id },
    { label: "Ожидают проверки", query: "&status=READY_FOR_REVIEW", count: (t) => t.status === "READY_FOR_REVIEW" },
    { label: "Все активные", query: "", count: (t) => isActive(t) },
    { label: "Пересмотренные", query: "&status=REOPENED", count: (t) => t.status === "REOPENED" },
    { label: "Исправления", query: "&status=READY_FOR_REVIEW&fixed=1", count: (t) => t.status === "READY_FOR_REVIEW" && Boolean(t.mergeRequestUrl), href: "fixes.html" },
    { label: "Закрытые", query: "&status=CLOSED", count: (t) => t.status === "CLOSED" },
    { label: "Архив", query: "&status=ARCHIVED", count: (t) => t.status === "ARCHIVED" },
];

const STATUS_LABELS = {
    OPEN: "OPEN",
    IN_PROGRESS: "IN PROGRESS",
    READY_FOR_REVIEW: "REVIEW",
    REOPENED: "REOPENED",
    CLOSED: "CLOSED",
    ARCHIVED: "ARCHIVED",
};

export function isActive(ticket) {
    return ticket.status !== "CLOSED" && ticket.status !== "ARCHIVED";
}

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function filterRow(label, count, projectId, query, href = "queue.html") {
    const a = el("a", "side-row");
    a.href = `/${href}?id=${projectId}${query}`;
    a.append(el("span", null, label), el("span", "side-num", String(count)));
    return a;
}

function previewCard(ticket, isActiveItem = false) {
    const card = el("a", isActiveItem ? "queue-item active" : "queue-item");
    card.href = `/ticket.html?id=${ticket.id}`;

    const top = el("p", "queue-top");
    top.append(
        el("span", "t-code", ticket.id.split("-")[0].toUpperCase().slice(0, 7)),
        el("span", `t-status s-${ticket.status}`, STATUS_LABELS[ticket.status] ?? ticket.status),
        el("span", `t-prio p-${ticket.priority}`, ticket.priority),
    );

    const meta = el("p", "t-meta");
    meta.append(
        el("span", "t-assignee", ticket.assignee?.fullName ?? "Не назначен"),
        el("span", null, " · "),
        el("span", null, ticket.deadline ? new Date(ticket.deadline).toLocaleDateString("ru-RU") : "—"),
        el("span", null, " | "),
        el("span", null, `Файлы ${ticket.attachments.length}`),
    );
    card.append(top, el("p", "t-title", ticket.title), meta);
    return card;
}

export function renderQueueSidebar(container, tickets, projectId, me, selectedTicketId = null) {
    container.replaceChildren();

    const heading = el("h2", null, "Очереди");

    const filters = el("div");
    filters.id = "queueFilters";
    for (const f of FILTERS) {
        if (f.count(tickets[0], me) === undefined) continue;
        
        filters.append(filterRow(f.label, tickets.filter((t) => f.count(t, me)).length, projectId, f.query, f.href));
    }

    const active = tickets.filter(isActive);
    const countHeading = el("p", "side-count", `Активные тикеты: ${active.length}`);

    const nav = el("div");
    nav.id = "queueNav";
    for (const ticket of active) nav.append(previewCard(ticket, ticket.id === selectedTicketId));

    container.append(heading, newTicketBtn(projectId), filters, countHeading, nav);
}

function newTicketBtn(projectId) {
    const a = el("a", "side-btn", "+ Тикет");
    a.href = `/new-ticket.html?id=${projectId}`;
    return a;
}

export async function loadTickets(projectId) {
    const { tickets } = await api(`/projects/${projectId}/tickets`);
    return tickets;
}
