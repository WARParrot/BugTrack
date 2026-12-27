
import { api } from "/app.js";

export const SIDEBAR_PAGE_SIZE = 25;

const FILTERS = [
    { label: "Назначенные мне", query: "&assigned=1", count: (t, me) => t.assignee?.id === me.id, assignedToMe: true },
    { label: "Ожидают проверки", query: "&status=READY_FOR_REVIEW", count: (t) => t.status === "READY_FOR_REVIEW", statuses: ["READY_FOR_REVIEW"] },
    { label: "Все активные", query: "", count: (t) => isActive(t), statuses: ["OPEN", "IN_PROGRESS", "READY_FOR_REVIEW", "REOPENED"] },
    { label: "Пересмотренные", query: "&status=REOPENED", count: (t) => t.status === "REOPENED", statuses: ["REOPENED"] },
    { label: "Исправления", query: "&status=READY_FOR_REVIEW&fixed=1", count: (t) => t.status === "READY_FOR_REVIEW" && Boolean(t.mergeRequestUrl), href: "fixes.html", withMr: true },
    { label: "Закрытые", query: "&status=CLOSED", count: (t) => t.status === "CLOSED", statuses: ["CLOSED"] },
    { label: "Архив", query: "&status=ARCHIVED", count: (t) => t.status === "ARCHIVED", statuses: ["ARCHIVED"] },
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

function filterCount(f, counts, me) {
    if (f.assignedToMe) return counts.assignedToMe ?? 0;
    if (f.withMr) return counts.readyForReviewWithMr ?? 0;
    return f.statuses.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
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

export function renderQueueSidebar(container, tickets, projectId, me, selectedTicketId = null, options = {}) {
    container.replaceChildren();

    const heading = el("h2", null, "Очереди");

    const counts = options.counts;
    const filters = el("div");
    filters.id = "queueFilters";
    for (const f of FILTERS) {
        const count = counts ? filterCount(f, counts, me) : tickets.filter((t) => f.count(t, me)).length;
        filters.append(filterRow(f.label, count, projectId, f.query, f.href));
    }

    const active = tickets.filter(isActive);
    const activeCount = counts
        ? FILTERS[2].statuses.reduce((sum, s) => sum + (counts[s] ?? 0), 0)
        : active.length;
    const countHeading = el("p", "side-count", `Активные тикеты: ${activeCount}`);

    const nav = el("div");
    nav.id = "queueNav";
    for (const ticket of active) nav.append(previewCard(ticket, ticket.id === selectedTicketId));

    const parts = [heading, newTicketBtn(projectId), filters, countHeading, nav];

    if (options.hasMore) {
        const moreBtn = el("button", "side-btn side-more");
        moreBtn.type = "button";
        moreBtn.textContent = "Показать ещё";
        moreBtn.addEventListener("click", () => options.onLoadMore?.(moreBtn));
        parts.push(moreBtn);
    }

    container.append(...parts);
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

export async function loadTicketCounts(projectId) {
    const { counts } = await api(`/projects/${projectId}/tickets/counts`);
    return counts ?? {};
}

export async function loadTicketsPage(projectId, page = 1, pageSize = SIDEBAR_PAGE_SIZE, filters = {}) {
    const params = new URLSearchParams({ pageSize: String(pageSize) });
    if (filters.status) params.set("status", filters.status);
    if (filters.assigned) params.set("assigned", "true");
    if (filters.fixed) params.set("fixedOnly", "true");
    const res = await api(`/projects/${projectId}/tickets/page/${page}?${params}`);
    // Бэкенд оборачивает ответ в { page: { page, pageSize, total, tickets } }.
    // Поддерживаем и плоский формат { tickets, total } на будущее.
    const p = res?.page ?? res ?? {};
    return { tickets: p.tickets ?? [], total: p.total ?? 0 };
}

// Загружает счетчики очередей и активные тикеты постранично; кнопка
// «Показать ещё» догружает следующую страницу вместо полного списка.
export async function initQueueSidebar(container, projectId, me, selectedTicketId = null) {
    let page = 1;
    let tickets = [];
    let total = 0;
    let counts = {};

    function render() {
        renderQueueSidebar(container, tickets, projectId, me, selectedTicketId, {
            counts,
            hasMore: tickets.length < total,
            onLoadMore: async (btn) => {
                btn.disabled = true;
                try {
                    const { tickets: next } = await loadTicketsPage(projectId, page + 1);
                    tickets.push(...next);
                    page += 1;
                    render();
                } catch {
                    btn.disabled = false;
                }
            },
        });
    }

    const [loadedCounts, paged] = await Promise.all([
        loadTicketCounts(projectId),
        loadTicketsPage(projectId, page),
    ]);
    counts = loadedCounts;
    tickets = paged.tickets;
    total = paged.total;
    render();
}
